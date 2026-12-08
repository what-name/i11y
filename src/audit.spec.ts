/**
 * Accessibility Audit Agent - Playwright Test with VoiceOver
 * 
 * Uses @guidepup/playwright voiceOverTest fixture to solve VoiceOver focus.
 * Full LLM-driven agent with goal-directed behavior and stuck detection.
 */

import "dotenv/config";
import { voiceOverTest as test } from "@guidepup/playwright";
import OpenAI from "openai";
import {
  createEvidencePath,
  ensureEvidenceDir,
  detectElementType,
  updateStats,
  saveResults,
  type AuditState
} from "./lib/evidence.js";
import { TOOLS } from "./lib/tools.js";
import {
  formatStateMessage,
  buildSystemPrompt,
  buildUserMessage,
  detectStuckPattern,
  parseDecision,
  EXECUTOR_SYSTEM_PROMPT,
  type AuditGoal,
  type AuditMode
} from "./lib/prompts.js";
import { PreciseMemory } from "./lib/preciseMemory.js";
import { createScreenRecorder } from "./lib/screenRecorder.js";
import fs from "fs/promises";
import path from "path";

// Configuration from environment
const AUDIT_URL = process.env.AUDIT_URL || "https://example.com";
const AUDIT_MODE = (process.env.AUDIT_MODE || "audit") as AuditMode;
const TASK = process.env.TASK || "";
const SITE_CONTEXT = process.env.SITE_CONTEXT || "";
const MAX_STEPS = parseInt(process.env.MAX_STEPS || "100");
const LLM_BASE_URL = process.env.LLM_BASE_URL || "https://openrouter.ai/api/v1";
const LLM_API_KEY =
  process.env.LLM_API_KEY ||
  process.env.OPENROUTER_API_KEY ||
  "";
const MODEL_ID = process.env.MODEL_ID || "deepseek/deepseek-v4.1-flash";
const LLM_PROVIDER = (process.env.LLM_PROVIDER || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const MAX_TOKENS = parseInt(process.env.MAX_TOKENS || "1500");
const VO_REPEAT_KEY = process.env.VO_REPEAT_KEY || "Control+Option+z";

// OpenRouter provider pinning (only sent when LLM_PROVIDER is explicitly set)
const PROVIDER_OPTIONS =
  LLM_PROVIDER.length > 0
    ? { provider: { order: LLM_PROVIDER, allow_fallbacks: false } }
    : {};

if (!LLM_API_KEY) {
  throw new Error(
    "Missing LLM API key. Set LLM_API_KEY (or OPENROUTER_API_KEY) in .env or your environment.\n" +
    "See .env.example for LLM_BASE_URL and MODEL_ID configuration."
  );
}

// Validation and goal resolution for defense mode
// Defense mode REQUIRES a task and always uses "checkout" goal (task completion, not exploration)
if (AUDIT_MODE === "defense") {
  if (!TASK) {
    throw new Error(
      "Defense mode requires TASK environment variable.\n" +
      "Example: TASK='Add MacBook Pro M4 to bag' AUDIT_MODE='defense' AUDIT_URL='...' bun run audit"
    );
  }
}

// For defense mode, always use checkout goal (task-focused)
// For audit mode, respect AUDIT_GOAL env var (defaults to explore)
const AUDIT_GOAL: AuditGoal = AUDIT_MODE === "defense"
  ? "checkout"
  : (process.env.AUDIT_GOAL || "explore") as AuditGoal;

// Types for LLM interaction
interface ToolCall {
  id: string;
  function: {
    name: string;
    arguments: string;
  };
}

interface LLMMessage {
  role: "system" | "user" | "assistant" | "tool";
  content?: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
  reasoning?: string;
}

/**
 * Accumulated context - tracks what the agent has learned about the site
 * This helps the agent build a mental model like a real blind user would
 */
interface AccumulatedContext {
  siteType: string;           // "e-commerce", "informational", "login form", "unknown"
  encounteredPopups: string[];  // ["email signup", "cookie banner"] - things we've SEEN (not necessarily dismissed)
  foundFeatures: string[];    // ["search button", "main navigation", "product grid"]
  searchActivated: boolean;   // True if search was activated (for silent dialog handling)
}

/**
 * Update accumulated context based on VoiceOver announcement
 */
function updateAccumulatedContext(context: AccumulatedContext, heard: string, action: string): void {
  const heardLower = heard.toLowerCase();

  // Detect site type from announcements
  if (context.siteType === "unknown") {
    if (heardLower.includes("shop") || heardLower.includes("cart") || heardLower.includes("product") ||
        heardLower.includes("price") || heardLower.includes("$") || heardLower.includes("add to")) {
      context.siteType = "e-commerce";
    } else if (heardLower.includes("login") || heardLower.includes("sign in") || heardLower.includes("password")) {
      context.siteType = "login form";
    }
  }

  // Track encountered popups (when we HEAR about them, not when dismissed)
  if (heardLower.includes("cookie") || heardLower.includes("consent")) {
    if (!context.encounteredPopups.includes("cookie banner")) {
      context.encounteredPopups.push("cookie banner");
    }
  }
  if (heardLower.includes("email") && (heardLower.includes("field") || heardLower.includes("address") || heardLower.includes("subscribe"))) {
    if (!context.encounteredPopups.includes("email popup")) {
      context.encounteredPopups.push("email popup");
    }
  }

  // Track discovered features
  if (heardLower.includes("search")) {
    if (!context.foundFeatures.includes("search")) {
      context.foundFeatures.push("search");
    }
    // Track if search was activated
    if (action.includes("act")) {
      context.searchActivated = true;
    }
  }
  if (heardLower.includes("navigation") || heardLower.includes("menu")) {
    if (!context.foundFeatures.includes("navigation")) {
      context.foundFeatures.push("navigation");
    }
  }
  if (heardLower.includes("cart") || heardLower.includes("bag") || heardLower.includes("basket")) {
    if (!context.foundFeatures.includes("cart")) {
      context.foundFeatures.push("cart");
    }
  }
}

/**
 * Format accumulated context for inclusion in thinking prompt
 */
function formatAccumulatedContext(context: AccumulatedContext): string {
  const parts: string[] = [];

  if (context.siteType !== "unknown") {
    parts.push(`Site type: ${context.siteType}`);
  }

  if (context.encounteredPopups.length > 0) {
    parts.push(`Saw: ${context.encounteredPopups.join(", ")}`);
  }

  if (context.foundFeatures.length > 0) {
    parts.push(`Found: ${context.foundFeatures.join(", ")}`);
  }

  if (context.searchActivated) {
    parts.push(`⚠️ Search was just activated - try typing even if VoiceOver was silent!`);
  }

  return parts.length > 0 ? parts.join(" | ") : "";
}

test.describe("Accessibility Audit", () => {
  test("AI agent accessibility audit", async ({ page, voiceOver }) => {
    const evidencePath = createEvidencePath(AUDIT_URL);
    await ensureEvidenceDir(evidencePath);

    // Initialize screen recorder (captures full screen with VoiceOver cursor + KeyShow)
    const screenRecorder = createScreenRecorder(evidencePath);
    await screenRecorder.start();
    const recordingStartMs = Date.now();
    const elapsedSec = () => Number(((Date.now() - recordingStartMs) / 1000).toFixed(2));
    const videoTimestamps: Array<{
      step: number;
      stepStartSec: number;
      actionStartSec: number;
      actionEndSec: number;
      heard: string;
      decision: string;
      action: string;
    }> = [];
    let recorderStopped = false;
    const stopRecorderOnce = async (): Promise<string | null> => {
      if (recorderStopped) return null;
      recorderStopped = true;
      return screenRecorder.stop();
    };

    try {

    console.log(`\n${"=".repeat(60)}`);
    console.log(`🚀 i11y Accessibility ${AUDIT_MODE === "defense" ? "Defense" : "Audit"}`);
    console.log(`${"=".repeat(60)}`);
    console.log(`🌐 URL: ${AUDIT_URL}`);
    console.log(`🎯 Goal: ${AUDIT_GOAL}`);
    console.log(`🛡️ Mode: ${AUDIT_MODE}`);
    if (AUDIT_MODE === "defense" && TASK) {
      console.log(`📋 Task: ${TASK}`);
    }
    console.log(`📊 Max steps: ${MAX_STEPS}`);
    console.log(`🤖 Model: ${MODEL_ID} (${LLM_BASE_URL}${LLM_PROVIDER.length ? `, provider: ${LLM_PROVIDER.join(",")}` : ""})`);
    console.log(`📁 Evidence: ${evidencePath}`);
    console.log(`${"=".repeat(60)}\n`);

    // Initialize OpenAI-compatible LLM client (defaults to OpenRouter)
    const client = new OpenAI({
      apiKey: LLM_API_KEY,
      baseURL: LLM_BASE_URL,
      ...(LLM_BASE_URL.includes("openrouter.ai")
        ? { defaultHeaders: { "X-Title": "i11y" } }
        : {}),
    });

    // Initialize audit state
    const auditState: AuditState = {
      activityTrail: [],
      issuesReported: [],
      stats: { headingsFound: 0, linksVisited: 0, formsFound: 0, buttonsFound: 0 },
      goal: AUDIT_GOAL,
      stuckCounter: 0,
      previousAnnouncement: "",
    };

    // Initialize precise memory - NO LIMIT, agent sees full history
    // Using 10000 as "effectively unlimited" for a 200-step max audit
    const preciseMemory = new PreciseMemory(10000);

    // Initialize accumulated context for mental model building
    const accumulatedContext: AccumulatedContext = {
      siteType: "unknown",
      encounteredPopups: [],
      foundFeatures: [],
      searchActivated: false,
    };

    // Initialize interaction log
    const logPath = path.join(evidencePath, "interaction_log.md");
    await fs.writeFile(logPath, `# i11y Accessibility ${AUDIT_MODE === "defense" ? "Defense" : "Audit"} Log

**Target:** ${AUDIT_URL}
**Goal:** ${AUDIT_GOAL}
**Mode:** ${AUDIT_MODE}
**Screen Reader:** VoiceOver (macOS)
**Date:** ${new Date().toISOString()}
${AUDIT_MODE === "defense" && TASK ? `\n## Task\n${TASK}\n` : ""}
---

`);

    // Navigate to target URL
    // Use domcontentloaded + manual wait instead of networkidle (which hangs on analytics-heavy sites)
    console.log("🌐 Navigating to page...");
    await page.goto(AUDIT_URL, { waitUntil: "domcontentloaded", timeout: 30000 });
    // Give JS frameworks time to render (React, Vue, etc.) but don't wait for all network
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Trigger Guidepup logging with VO+Z (repeat last spoken phrase).
    // Override VO_REPEAT_KEY="Control+Option+y" on QWERTZ keyboards where 'y' is at the US 'z' physical position.
    await voiceOver.press(VO_REPEAT_KEY);

    // Manual focus setup (navigateToWebContent() hangs on macOS Sequoia/Tahoe)
    console.log("⏳ Waiting for page content...");
    await page.locator("body").waitFor();
    await page.bringToFront();

    // Wait for VoiceOver's accessibility tree to build
    // This is NOT the Playwright anti-pattern: we're waiting for an OS-level screen reader
    // process that has no external signal we can poll. VoiceOver's accessibility tree
    // building after page focus is outside Playwright's domain - no events to listen to.
    // 3s is needed for JS-heavy sites with overlays (accessiBe, etc) to fully initialize
    console.log("🔊 Waiting for VoiceOver accessibility tree...");
    await new Promise(resolve => setTimeout(resolve, 3000));

    // Get initial position for logging
    const initPhrases = await voiceOver.spokenPhraseLog();
    const initItemText = await voiceOver.itemText();
    console.log(`📍 Initial position:`);
    if (initPhrases.length > 0) {
      initPhrases.forEach((phrase, i) => {
        console.log(`   [${i}] "${phrase.slice(0, 100)}${phrase.length > 100 ? '...' : ''}"`);
      });
    } else {
      console.log(`   itemText: "${initItemText?.slice(0, 80) || "(empty)"}"`);
    }

    console.log("✅ Agent starting - will handle whatever comes first (cookie banner, main content, etc.)");

    // Initialize conversation history for logging (system prompt will be set on first step)
    const messages: LLMMessage[] = [
      { role: "system", content: "" },  // Will be populated with actual prompt on step 1
      { role: "user", content: `Target: ${AUDIT_URL} | Goal: ${AUDIT_GOAL} | Mode: ${AUDIT_MODE}` }
    ];

    // Agent loop state
    let finished = false;
    let finishSummary = "";
    let goalAchieved = false;
    let blockedAt: string | undefined;

    // LLM API error handling with retry budget
    let consecutiveLLMErrors = 0;
    const MAX_LLM_ERRORS = 5;
    const LLM_RETRY_DELAY_MS = 2000;

    // Pending action for deferred memory creation (fixes off-by-one bug)
    // We store the action at step N, then create the memory entry at step N+1
    // when we know the RESULT of the action (the VoiceOver announcement after it)
    let pendingAction: { step: number; action: string } | null = null;

    console.log(`\n🔄 Starting agent loop...\n`);

    for (let step = 1; step <= MAX_STEPS && !finished; step++) {
      const stepStartTime = Date.now();
      const stepStartSec = elapsedSec();

      console.log(`\n${"─".repeat(50)}`);
      console.log(`📍 STEP ${step}/${MAX_STEPS}`);
      console.log(`${"─".repeat(50)}`);

      // A. GET WHAT SCREEN READER SAYS
      const voReadStart = Date.now();
      let allPhrases: string[] = [];
      try {
        allPhrases = await voiceOver.spokenPhraseLog();
      } catch (e) {
        console.log(`   ⚠️ Could not get VoiceOver state, continuing with empty`);
      }
      
      // Give LLM ALL phrases from the announcement, not just the last one
      // VoiceOver often announces context in multiple phrases (e.g., "In [area]..." then "[element]...")
      let heard: string;
      let noChangeDetected = false;
      
      // Filter out empty strings and system noise from phrases
      const filteredPhrases = allPhrases.filter(p => {
        if (!p || p.trim() === "") return false;
        // Filter out macOS system messages that VoiceOver reads
        const noise = [
          "Playwright is not responding",
          "Application is not responding",
          "Force Quit",
          "is not responding"
        ];
        return !noise.some(n => p.includes(n));
      });
      const currentPhrases = filteredPhrases.join(" | ");

      // Process pending action from previous step - NOW we know its result
      // This fixes the off-by-one bug where memory stored INPUT instead of OUTPUT
      if (pendingAction) {
        preciseMemory.add(
          { step: pendingAction.step, action: pendingAction.action, heard: currentPhrases },
          auditState.previousAnnouncement
        );
      }

      // Context-dependent hint for silence events based on what action was just performed
      const getSilenceContextHint = (action?: string): string => {
        if (!action) return "";
        if (action.includes("(act)")) return "Button activations and dialog dismissals are often silent.";
        if (action.includes("type_text")) return "Text input is typically silent.";
        if (action.includes("(goBack)") || action.includes("(refreshPage)")) return "The page may still be loading.";
        if (action.includes("(next)") || action.includes("(previous)") || action.includes("Tab") || action.includes("findNext") || action.includes("findPrevious")) return "You may be on an unlabeled element or at a boundary.";
        return "";
      };

      if (currentPhrases.length > 0) {
        // We have actual speech content
        if (currentPhrases === auditState.previousAnnouncement) {
          // Same as before - action didn't produce new output
          noChangeDetected = true;
          heard = `[No change] VoiceOver repeated: "${currentPhrases.slice(0, 100)}${currentPhrases.length > 100 ? '...' : ''}". Focus didn't move — you may be at a boundary or in a focus trap.`;
        } else {
          // New content - normal case
          heard = currentPhrases;
        }
      } else {
        // No speech content at all (empty array or all empty strings)
        noChangeDetected = true;
        const contextHint = getSilenceContextHint(pendingAction?.action);
        heard = `[Silence] No announcement after your action.${contextHint ? " " + contextHint : ""}`;
      }

      const voReadTime = Date.now() - voReadStart;
      console.log(`👂 Heard: "${heard}"`);

      // Debug: Show individual phrases if multiple
      if (allPhrases.length > 1) {
        console.log(`   📋 [DEBUG] ${allPhrases.length} phrases combined:`);
        allPhrases.forEach((phrase, i) => {
          console.log(`      [${i}] "${phrase.slice(0, 80)}${phrase.length > 80 ? '...' : ''}"`);
        });
      }

      // B. DETECT ELEMENT TYPE AND UPDATE STATS
      const elementType = detectElementType(heard);
      if (elementType) {
        updateStats(auditState.stats, elementType);
        console.log(`   📦 Type: ${elementType}`);
      }

      // C. DETECT STUCK STATE
      // Use noChangeDetected which already compares raw phrases to previous
      if (noChangeDetected) {
        auditState.stuckCounter++;
        console.log(`   ⚠️ Stuck counter: ${auditState.stuckCounter}`);
        
        if (auditState.stuckCounter >= 5) {
          console.log(`   🔄 Attempting recovery...`);
          const recovered = await attemptRecovery(voiceOver, page, auditState.stuckCounter);
          if (!recovered) {
            console.log(`   ❌ Recovery failed, reporting blocker`);
            auditState.issuesReported.push({
              type: "blocker",
              severity: "critical",
              what_i_heard: heard,
              user_impact: `Agent stuck after ${auditState.stuckCounter} attempts on same element`,
              task_blocked: true,
            });
            blockedAt = heard;
            finished = true;
            finishSummary = `Audit terminated: stuck on "${heard.slice(0, 50)}..."`;
            break;
          }
        }
      } else {
        auditState.stuckCounter = 0;
      }

      // D. BUILD USER MESSAGE WITH STATE CONTEXT
      const userMessage = formatStateMessage(
        heard,
        auditState.activityTrail,
        auditState.issuesReported,
        auditState.stats,
        AUDIT_GOAL,
        auditState.stuckCounter
      );
      messages.push({ role: "user", content: userMessage });

      // E. THINKING STEP - Main LLM call, no tools, outputs DECISION
      console.log(`🧠 Thinking...`);

      // Detect stuck patterns from precise memory
      const rawStuckWarning = detectStuckPattern(preciseMemory.getAll());
      if (rawStuckWarning) {
        console.log(`   ⚠️ ${rawStuckWarning}`);
      }

      // Format accumulated context for mental model
      const contextSummary = formatAccumulatedContext(accumulatedContext);
      if (contextSummary) {
        console.log(`   🧠 Context: ${contextSummary}`);
      }

      // Combine stuck warning with accumulated context
      const stuckWarning = [contextSummary, rawStuckWarning].filter(Boolean).join("\n\n") || null;

      // Build system prompt (unchanged)
      const systemPrompt = buildSystemPrompt(AUDIT_MODE, AUDIT_GOAL, TASK, SITE_CONTEXT);

      // Save actual system prompt to conversation log on first step
      if (step === 1) {
        messages[0].content = systemPrompt;
      }

      // Build user prompt and modify ending to ask for DECISION instead of tool call
      const userPrompt = buildUserMessage(
        heard,
        TASK,
        AUDIT_GOAL,
        AUDIT_MODE,
        preciseMemory.getAll(),
        stuckWarning
      );

      // Replace the tool-calling instruction with DECISION instruction
      const thinkingUserPrompt = userPrompt.replace(
        "After reasoning through these questions, call exactly ONE tool to execute your decision.",
        `After reasoning through these questions, state your decision.

End with exactly:
DECISION: [action]

Examples:
  DECISION: findNextHeading
  DECISION: act
  DECISION: press key=Tab
  DECISION: type_text text="search term"
  DECISION: report_finding type=issue severity=serious what_i_heard="button" user_impact="Unlabeled button"
  DECISION: finish_audit goal_achieved=true`
      );

      const thinkingMessages = [
        { role: "system" as const, content: systemPrompt },
        { role: "user" as const, content: thinkingUserPrompt }
      ];

      // Write full context to file for debugging (overwrites on each step)
      const fullContextPath = path.join(evidencePath, "full_llm_context.json");
      await fs.writeFile(fullContextPath, JSON.stringify({
        step,
        timestamp: new Date().toISOString(),
        messages: thinkingMessages
      }, null, 2));

      // Log raw message object on first step
      if (step === 1) {
        console.log("RAW THINKING MESSAGES:", JSON.stringify(thinkingMessages, null, 2));
      }

      let thinkingRaw = "";
      let decision = "next"; // Safe default
      const llmStartTime = Date.now();

      try {
        // THINKING CALL - no tools, model outputs text with DECISION
        const thinkingCompletion: any = await client.chat.completions.create({
          model: MODEL_ID,
          messages: thinkingMessages as any,
          temperature: 0.3,
          max_tokens: MAX_TOKENS,
          ...PROVIDER_OPTIONS,
          // NO tools - model outputs text with DECISION: X
        } as any);

        if (thinkingCompletion?.error?.message) {
          throw new Error(thinkingCompletion.error.message);
        }
        const thinkingMsg = thinkingCompletion?.choices?.[0]?.message;
        if (!thinkingMsg) {
          throw new Error("Empty response from LLM provider (no choices returned)");
        }
        thinkingRaw = thinkingMsg.content || thinkingMsg.reasoning || thinkingMsg.reasoning_content || "";

        // Log full thinking output
        console.log(`   💭 Thinking:`);
        console.log(thinkingRaw);

        // Parse decision from thinking output
        decision = parseDecision(thinkingRaw);
        console.log(`   🎯 Decision: ${decision}`);

        // Reset error counter on success
        consecutiveLLMErrors = 0;
      } catch (error: any) {
        consecutiveLLMErrors++;
        console.error(`   ⚠️ Thinking error (${consecutiveLLMErrors}/${MAX_LLM_ERRORS}): ${error.message}`);

        // Check if we should give up
        if (consecutiveLLMErrors >= MAX_LLM_ERRORS) {
          console.error(`\n🛑 Too many consecutive LLM errors. Stopping audit.`);
          auditState.issuesReported.push({
            type: "system_error",
            severity: "critical",
            what_i_heard: heard,
            user_impact: `Audit terminated after ${MAX_LLM_ERRORS} consecutive LLM API failures`,
            task_blocked: true,
          });
          finished = true;
          finishSummary = `Audit terminated: LLM API unstable (${error.message})`;
          break;
        }

        // Retry with delay
        console.log(`   ⏳ Waiting ${LLM_RETRY_DELAY_MS}ms before retry...`);
        await new Promise(r => setTimeout(r, LLM_RETRY_DELAY_MS));
        thinkingRaw = "Thinking step failed - using fallback";
        decision = "next";
      }

      // F. EXECUTOR STEP - Minimal context, has tools, executes the decision
      console.log(`🤖 Executing: ${decision}`);

      const executorMessages = [
        { role: "system" as const, content: EXECUTOR_SYSTEM_PROMPT },
        { role: "user" as const, content: `Execute: ${decision}\n\nContext from thinking:\n${thinkingRaw}` }
      ];

      let response: LLMMessage;
      try {
        let executorCompletion: any;
        try {
          executorCompletion = await client.chat.completions.create({
            model: MODEL_ID,
            messages: executorMessages as any,
            tools: TOOLS as any,
            tool_choice: "required",  // MUST call a tool
            temperature: 0.1,  // Low - just execute, don't be creative
            ...PROVIDER_OPTIONS,
          } as any);
        } catch (firstErr: any) {
          // Some OpenAI-compatible providers reject tool_choice: "required" with HTTP 400
          if (firstErr?.status === 400) {
            executorCompletion = await client.chat.completions.create({
              model: MODEL_ID,
              messages: executorMessages as any,
              tools: TOOLS as any,
              tool_choice: "auto",
              temperature: 0.1,
              ...PROVIDER_OPTIONS,
            } as any);
          } else {
            throw firstErr;
          }
        }

        if (executorCompletion?.error?.message) {
          throw new Error(executorCompletion.error.message);
        }
        const execMsg = executorCompletion?.choices?.[0]?.message;
        if (!execMsg) {
          throw new Error("Empty executor response from LLM provider");
        }
        response = execMsg as LLMMessage;

        // Log the tool call
        if (response.tool_calls && response.tool_calls.length > 0) {
          const toolCall = response.tool_calls[0];
          console.log(`   🎯 Tool: ${toolCall.function.name}(${toolCall.function.arguments})`);
        }
      } catch (error: any) {
        consecutiveLLMErrors++;
        console.error(`   ❌ Executor error (${consecutiveLLMErrors}/${MAX_LLM_ERRORS}): ${error.message}`);
        if (consecutiveLLMErrors >= MAX_LLM_ERRORS) {
          console.error(`\n🛑 Too many consecutive LLM errors. Stopping audit.`);
          finished = true;
          finishSummary = `Audit terminated: LLM executor failures (${error.message})`;
          break;
        }
        // Fallback: parse common decisions directly instead of blindly calling navigate
        response = buildFallbackToolCall(decision);
      }

      const llmTime = Date.now() - llmStartTime;

      // G. EXECUTE TOOL CALLS
      const actionStartTime = Date.now();
      const actionStartSec = elapsedSec();
      let actionLog = "None";

      if (response.tool_calls && response.tool_calls.length > 0) {
        messages.push(response);

        for (const toolCall of response.tool_calls) {
          const fn = toolCall.function;
          let args: any;
          try {
            args = JSON.parse(fn.arguments);
          } catch {
            args = {};
          }

          if (fn.name === "navigate") {
            const voKey = getVoiceOverKeyCombo(args.command, args.key);
            actionLog = `navigate(${args.command}${args.key ? `, key="${args.key}"` : ""}) [${voKey}]`;
            console.log(`   🎹 Action: ${actionLog}`);

            // Clear phrase log before action so we capture fresh announcements
            try {
              await voiceOver.clearSpokenPhraseLog();
            } catch (e) {
              console.log(`   ⚠️ clearSpokenPhraseLog failed, continuing`);
            }

            // Special handling for refreshPage - needs page object
            if (args.command === "refreshPage") {
              console.log(`   🔄 Refreshing page...`);
              // Write to keyshow file for visual overlay (doesn't go through osascript shim)
              await fs.appendFile("/tmp/keyshow_commands.txt", "Cmd+R (Refresh)\n").catch(() => {});
              await page.reload({ waitUntil: "load" });
              // Wait for page to stabilize and VoiceOver to catch up
              await new Promise(resolve => setTimeout(resolve, 2000));
              messages.push({
                role: "tool",
                tool_call_id: toolCall.id,
                content: "Page refreshed. VoiceOver should re-announce the page. Listen for new announcements.",
              });
            } else if (args.command === "goBack") {
              // Special handling for goBack - uses browser navigation
              console.log(`   ⬅️ Going back to previous page...`);
              await fs.appendFile("/tmp/keyshow_commands.txt", "Cmd+[ (Back)\n").catch(() => {});
              try {
                await page.goBack({ waitUntil: "load" });
                // Wait for page to stabilize and VoiceOver to catch up
                await new Promise(resolve => setTimeout(resolve, 2000));
                messages.push({
                  role: "tool",
                  tool_call_id: toolCall.id,
                  content: "Navigated back to previous page. VoiceOver should announce the new page. Listen for announcements.",
                });
              } catch (e) {
                console.log(`   ⚠️ goBack failed - may already be at first page in history`);
                messages.push({
                  role: "tool",
                  tool_call_id: toolCall.id,
                  content: "Could not go back - you may be at the first page in browser history. Try a different navigation approach.",
                });
              }
            } else {
              // Execute the navigation command
              await executeNavigateCommand(voiceOver, args.command, args.key);

              // Small delay to let VoiceOver settle and complete its announcement
              await new Promise(resolve => setTimeout(resolve, 150));

              messages.push({
                role: "tool",
                tool_call_id: toolCall.id,
                content: "Command executed. Listen for the next announcement.",
              });
            }

          } else if (fn.name === "type_text") {
            actionLog = `type_text("${args.text}")`;
            console.log(`   ⌨️ Action: ${actionLog}`);

            try {
              await voiceOver.clearSpokenPhraseLog();
            } catch (e) { /* ignore */ }

            // Use Playwright keyboard directly - more reliable than voiceOver.type()
            // voiceOver.type() has known issues in WebKit
            try {
              await fs.appendFile("/tmp/keyshow_commands.txt", `Type "${args.text}"\n`).catch(() => {});
              await page.keyboard.type(args.text, { delay: 50 });
              console.log(`   ✅ Text entered via Playwright keyboard`);
            } catch (e) {
              console.log(`   ⚠️ type_text failed: ${e}`);
            }

            messages.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: `Typed: "${args.text}". IMPORTANT: Now press Enter to submit the search/form.`,
            });

          } else if (fn.name === "report_finding") {
            actionLog = `report_finding(${args.type}, ${args.severity})`;
            console.log(`   🚨 Finding: [${args.severity}] ${args.what_i_heard?.slice(0, 50) || args.user_impact?.slice(0, 50)}...`);
            
            auditState.issuesReported.push({
              type: args.type || "issue",
              severity: args.severity,
              wcag_criterion: args.wcag_criterion,
              what_i_heard: args.what_i_heard || "",
              what_i_expected: args.what_i_expected,
              user_impact: args.user_impact,
              task_blocked: args.task_blocked,
            });

            messages.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: "Finding recorded. Continue exploring.",
            });

          } else if (fn.name === "finish_audit") {
            actionLog = "finish_audit()";
            console.log(`   ✅ Finished: ${args.summary || "Audit completed"}`);
            
            finished = true;
            finishSummary = args.summary || "Audit completed";
            goalAchieved = args.goal_achieved ?? false;
            blockedAt = args.blocked_at;

            messages.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: "Audit complete.",
            });
          }
        }
      } else {
        // No tool call, just add the response
        messages.push(response);
        if (response.content) {
          console.log(`   💬 ${response.content.slice(0, 80)}...`);
        }
      }

      // H. UPDATE ACTIVITY TRAIL AND PRECISE MEMORY
      auditState.activityTrail.push({
        step,
        action: actionLog,
        heard,
        elementType: elementType || undefined,
        thinking: thinkingRaw || response.reasoning || undefined,
      });

      // Store action for deferred memory creation - we'll record the result next step
      pendingAction = { step, action: actionLog };

      // Update accumulated context (mental model building)
      updateAccumulatedContext(accumulatedContext, heard, actionLog);

      // Reset searchActivated if agent typed something (search was used successfully)
      if (actionLog.includes("type_text")) {
        accumulatedContext.searchActivated = false;
      }

      // I. LOG TO FILE
      await appendLogStep(logPath, step, heard, thinkingRaw || response.reasoning, actionLog);

      // J. UPDATE PREVIOUS ANNOUNCEMENT (use currentPhrases which is already filtered)
      auditState.previousAnnouncement = currentPhrases;

      // K. LOG STEP TIMING & EXACT VIDEO TIMESTAMPS
      const actionEndSec = elapsedSec();
      videoTimestamps.push({
        step,
        stepStartSec,
        actionStartSec,
        actionEndSec,
        heard,
        decision,
        action: actionLog,
      });
      await fs.writeFile(
        path.join(evidencePath, "video_timestamps.json"),
        JSON.stringify({ recordingStartIso: new Date(recordingStartMs).toISOString(), url: AUDIT_URL, task: TASK, steps: videoTimestamps }, null, 2)
      );

      const actionTime = Date.now() - actionStartTime;
      const totalStepTime = Date.now() - stepStartTime;
      console.log(`   ⏱️ Timing [T+${actionStartSec}s..${actionEndSec}s]: VO=${voReadTime}ms | LLM=${llmTime}ms | Action=${actionTime}ms | Total=${totalStepTime}ms`);

      // Small delay for stability
      await page.waitForTimeout(200);
    }

    // If we hit MAX_STEPS without finishing
    if (!finished) {
      finishSummary = `Audit reached maximum steps (${MAX_STEPS})`;
      console.log(`\n⏱️ ${finishSummary}`);
    }

    // Stop screen recording and save video file
    const screenRecordingPath = await stopRecorderOnce();

    // SAVE ALL RESULTS
    console.log(`\n${"=".repeat(60)}`);
    console.log(`📊 AUDIT COMPLETE`);
    console.log(`${"=".repeat(60)}`);

    await saveResults(
      evidencePath,
      AUDIT_URL,
      auditState,
      finishSummary,
      goalAchieved,
      blockedAt,
      AUDIT_MODE,
      TASK
    );

    // Save conversation for debugging
    await fs.writeFile(
      path.join(evidencePath, "conversation.json"),
      JSON.stringify(messages, null, 2)
    );

    console.log(`\n📈 Summary:`);
    console.log(`   Steps taken: ${auditState.activityTrail.length}`);
    console.log(`   Issues found: ${auditState.issuesReported.length}`);
    console.log(`   Goal achieved: ${goalAchieved}`);
    console.log(`   Headings: ${auditState.stats.headingsFound}`);
    console.log(`   Links: ${auditState.stats.linksVisited}`);
    console.log(`   Buttons: ${auditState.stats.buttonsFound}`);
    console.log(`   Forms: ${auditState.stats.formsFound}`);
    if (screenRecordingPath) {
      console.log(`   🎬 Screen recording: ${path.basename(screenRecordingPath)}`);
    }
    console.log(`\n📁 Evidence saved to: ${evidencePath}`);
    } finally {
      await stopRecorderOnce();
    }
  });
});

/**
 * Parse a DECISION string into a fallback tool call when the executor LLM fails
 */
function buildFallbackToolCall(decision: string): LLMMessage {
  const trimmed = decision.trim();
  const pressMatch = trimmed.match(/^press\s+(?:key=)?["']?(\w+)["']?/i);
  if (pressMatch) {
    return {
      role: "assistant",
      tool_calls: [{
        id: "fallback",
        type: "function",
        function: { name: "navigate", arguments: JSON.stringify({ command: "press", key: pressMatch[1] }) }
      } as any]
    };
  }
  const typeMatch = trimmed.match(/^type_text\s+(?:text=)?["'](.+?)["']$/i);
  if (typeMatch) {
    return {
      role: "assistant",
      tool_calls: [{
        id: "fallback",
        type: "function",
        function: { name: "type_text", arguments: JSON.stringify({ text: typeMatch[1] }) }
      } as any]
    };
  }
  if (/^finish_audit\b/i.test(trimmed)) {
    const achieved = /goal_achieved\s*=\s*true/i.test(trimmed);
    return {
      role: "assistant",
      tool_calls: [{
        id: "fallback",
        type: "function",
        function: { name: "finish_audit", arguments: JSON.stringify({ summary: trimmed, goal_achieved: achieved }) }
      } as any]
    };
  }
  return {
    role: "assistant",
    tool_calls: [{
      id: "fallback",
      type: "function",
      function: { name: "navigate", arguments: JSON.stringify({ command: trimmed.split(/\s+/)[0] || "next" }) }
    } as any]
  };
}

/**
 * Map command names to VoiceOver key combinations for legal/audit proof
 */
function getVoiceOverKeyCombo(command: string, key?: string): string {
  const combos: Record<string, string> = {
    // Basic navigation
    "next": "VO+Right Arrow",
    "previous": "VO+Left Arrow",
    "act": "VO+Space",
    "interact": "VO+Shift+Down Arrow",
    "stopInteracting": "VO+Shift+Up Arrow",
    // Keyboard commands - jump by element type
    "findNextHeading": "VO+Command+H",
    "findPreviousHeading": "VO+Command+Shift+H",
    "findNextLink": "VO+Command+L",
    "findPreviousLink": "VO+Command+Shift+L",
    "findNextVisitedLink": "VO+Command+V",
    "findNextControl": "VO+Command+J",
    "findPreviousControl": "VO+Command+Shift+J",
    "findNextTable": "VO+Command+T",
    "findNextList": "VO+Command+X",
    "findNextGraphic": "VO+Command+G",
    // Element-specific navigation
    "findNextButton": "B",  // Quick Nav single-key
    "findPreviousButton": "Shift+B",  // Quick Nav reverse
    "findNextTextField": "VO+Command+J",  // Form control jump (avoids typing literal 'e' into focused inputs)
    "findNextCheckbox": "VO+Command+J",  // No Quick Nav for checkbox, use form control
    "findNextRadioGroup": "VO+Command+J",  // No Quick Nav for radio, use form control
    // "findNextLandmark": "DISABLED",  // No reliable command without Rotor
    // "findPreviousLandmark": "DISABLED",  // No reliable command without Rotor
    "findNextFrame": "VO+Command+F",  // Keyboard command
    // Page navigation
    "jumpToTop": "VO+Home",
    "jumpToBottom": "VO+End",
    // Recovery
    "refreshPage": "Cmd+R",
    "goBack": "Cmd+[",
    // Rotor (commented out - not useful for agent, requires interactive navigation)
    // "openRotor": "VO+U",
  };
  
  if (command === "press" && key) {
    return key; // Just the key itself (Tab, Escape, Enter, etc.)
  }
  
  return combos[command] || command;
}

/**
 * Execute a VoiceOver navigation command (core implementation)
 * Supports both keyboard commands and commander commands
 * Throws error if command doesn't exist on this macOS version
 */
async function executeNavigateCommand(voiceOver: any, command: string, key?: string): Promise<void> {
  try {
    await executeNavigateCommandInner(voiceOver, command, key);
  } catch (e: any) {
    // Check if it's a "command doesn't exist" error from VoiceOver
    if (e?.message?.includes("Command does not exist")) {
      console.log(`   ⚠️ Command "${command}" does not exist on this macOS version. Error: ${e.message || "unknown error"}`);
      return;
    }
    if (e?.message?.includes("Command failed")) {
      console.log(`   ⚠️ Command "${command}" failed to execute. Error: ${e.message || "unknown error"}`);
      return;
    }
    throw e; // Rethrow other errors
  }
}

async function executeNavigateCommandInner(voiceOver: any, command: string, key?: string): Promise<void> {
  switch (command) {
    // === BASIC NAVIGATION (built-in methods) ===
    case "next":
      await voiceOver.next();
      break;
    case "previous":
      await voiceOver.previous();
      break;
    case "act":
      // Testing without capture: "initial" - timeout safety valve should prevent hangs
      await voiceOver.act();
      // Wait for DOM/page transition to settle after activation
      await new Promise(resolve => setTimeout(resolve, 1500));
      break;
    case "interact":
      // Testing without capture: "initial" - timeout safety valve should prevent hangs
      await voiceOver.interact();
      break;
    case "stopInteracting":
      // Testing without capture: "initial" - timeout safety valve should prevent hangs
      await voiceOver.stopInteracting();
      break;
    case "press":
      if (key) {
        // Testing without capture: "initial" - timeout safety valve should prevent hangs
        await voiceOver.press(key);
        // Wait for DOM updates after key press (Enter submits forms, Escape dismisses dialogs)
        if (key === "Enter" || key === "Escape") {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
      break;

    // === KEYBOARD COMMANDS - Jump by element type ===
    case "findNextHeading":
      await voiceOver.perform(voiceOver.keyboardCommands.findNextHeading);
      break;
    case "findPreviousHeading":
      await voiceOver.perform(voiceOver.keyboardCommands.findPreviousHeading);
      break;
    case "findNextLink":
      await voiceOver.perform(voiceOver.keyboardCommands.findNextLink);
      break;
    case "findPreviousLink":
      await voiceOver.perform(voiceOver.keyboardCommands.findPreviousLink);
      break;
    case "findNextVisitedLink":
      await voiceOver.perform(voiceOver.keyboardCommands.findNextVisitedLink);
      break;
    case "findNextControl":
      await voiceOver.perform(voiceOver.keyboardCommands.findNextControl);
      break;
    case "findPreviousControl":
      await voiceOver.perform(voiceOver.keyboardCommands.findPreviousControl);
      break;
    case "findNextTable":
      await voiceOver.perform(voiceOver.keyboardCommands.findNextTable);
      break;
    case "findNextList":
      await voiceOver.perform(voiceOver.keyboardCommands.findNextList);
      break;
    case "findNextGraphic":
      await voiceOver.perform(voiceOver.keyboardCommands.findNextGraphic);
      break;

    // === ELEMENT-SPECIFIC NAVIGATION ===
    // Quick Nav single-keys where available (requires Quick Nav enabled: VO+Q)
    case "findNextButton":
      await voiceOver.press("b");
      break;
    case "findPreviousButton":
      await voiceOver.press("Shift+b");
      break;
    case "findNextTextField":
      // Use VO+Cmd+J (form control) instead of Quick Nav 'e' so we never type literal 'e' into already-focused inputs
      await voiceOver.perform(voiceOver.keyboardCommands.findNextControl);
      break;
    case "findNextCheckbox":
      // No Quick Nav for checkbox specifically - use form control (VO+Cmd+J)
      await voiceOver.perform(voiceOver.keyboardCommands.findNextControl);
      break;
    case "findNextRadioGroup":
      // No Quick Nav for radio specifically - use form control (VO+Cmd+J)
      await voiceOver.perform(voiceOver.keyboardCommands.findNextControl);
      break;
    // case "findNextLandmark":
    //   // DISABLED - no reliable VoiceOver command for landmarks without Rotor
    //   break;
    // case "findPreviousLandmark":
    //   // DISABLED - no reliable VoiceOver command for landmarks without Rotor
    //   break;
    case "findNextFrame":
      // VO+Cmd+F
      await voiceOver.perform(voiceOver.keyboardCommands.findNextFrame);
      break;

    // === PAGE NAVIGATION ===
    case "jumpToTop":
      await voiceOver.perform(voiceOver.keyboardCommands.moveToAreaTop);
      break;
    case "jumpToBottom":
      await voiceOver.perform(voiceOver.keyboardCommands.moveToAreaBottom);
      break;

    // === ROTOR (commented out - not useful for agent, requires interactive navigation) ===
    // case "openRotor":
    //   await voiceOver.perform(voiceOver.keyboardCommands.openWebItemRotor);
    //   break;

    default:
      console.log(`   ⚠️ Unknown command: ${command}`);
  }
}

/**
 * Attempt recovery when stuck
 */
async function attemptRecovery(voiceOver: any, page: any, stuckCount: number): Promise<boolean> {
  const strategyIndex = Math.floor((stuckCount - 5) / 3);

  const strategies = [
    async () => {
      // goBack first - cleanly exits overlay/popup context
      console.log(`   🔄 Recovery: trying goBack (browser back)`);
      await page.goBack({ waitUntil: "load" });
      await new Promise(resolve => setTimeout(resolve, 2000)); // Let page settle
    },
    async () => {
      console.log(`   🔄 Recovery: trying findNextHeading`);
      await voiceOver.perform(voiceOver.keyboardCommands.findNextHeading);
    },
    async () => {
      console.log(`   🔄 Recovery: trying stopInteracting`);
      await voiceOver.stopInteracting();
    },
    async () => {
      console.log(`   🔄 Recovery: trying next`);
      await voiceOver.next();
    },
  ];

  if (strategyIndex < strategies.length) {
    try {
      await strategies[strategyIndex]();
      return true;
    } catch (e) {
      return false;
    }
  }
  
  return false; // No more strategies
}

/**
 * Append a step to the interaction log
 */
async function appendLogStep(
  logPath: string,
  step: number,
  heard: string,
  thinking: string | undefined,
  action: string
): Promise<void> {
  const content = `## Step ${step}

### 👂 Heard (VoiceOver)
> ${heard}

### 🧠 Thinking
${thinking || "_No explicit reasoning_"}

### 🎹 Action
\`${action}\`

---

`;
  await fs.appendFile(logPath, content);
}
