/**
 * Accessibility Audit Agent - Playwright Test with VoiceOver
 * 
 * Uses @guidepup/playwright voiceOverTest fixture to solve VoiceOver focus.
 * Full LLM-driven agent with goal-directed behavior and stuck detection.
 */

import "dotenv/config";
import { voiceOverTest as test } from "@guidepup/playwright";
import Cerebras from "@cerebras/cerebras_cloud_sdk";
import { 
  createEvidencePath, 
  ensureEvidenceDir, 
  detectElementType, 
  updateStats,
  saveResults,
  type AuditState 
} from "./lib/evidence.js";
import { TOOLS } from "./lib/tools.js";
import { formatStateMessage, type AuditGoal, type AuditMode } from "./lib/prompts.js";
import { buildThinkingSystemPrompt, buildThinkingPrompt, EXECUTOR_SYSTEM_PROMPT, detectStuckPattern, parseThinkingOutput, type ThinkingResult } from "./lib/thinkingPrompt.js";
import { PreciseMemory } from "./lib/preciseMemory.js";
import { createScreenRecorder } from "./lib/screenRecorder.js";
import fs from "fs/promises";
import path from "path";

// Configuration from environment
const AUDIT_URL = process.env.AUDIT_URL || "https://example.com";
const AUDIT_GOAL = (process.env.AUDIT_GOAL || "explore") as AuditGoal;
const AUDIT_MODE = (process.env.AUDIT_MODE || "audit") as AuditMode;
const ALLEGATIONS = process.env.ALLEGATIONS || "";
const SITE_CONTEXT = process.env.SITE_CONTEXT || "";  // Optional: "Women's fashion e-commerce site selling dresses and clothing"
const MAX_STEPS = parseInt(process.env.MAX_STEPS || "100");
const MODEL_ID = process.env.MODEL_ID || "qwen-3-235b-a22b-instruct-2507";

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

    console.log(`\n${"=".repeat(60)}`);
    console.log(`🚀 i11y Accessibility ${AUDIT_MODE === "defense" ? "Defense" : "Audit"}`);
    console.log(`${"=".repeat(60)}`);
    console.log(`🌐 URL: ${AUDIT_URL}`);
    console.log(`🎯 Goal: ${AUDIT_GOAL}`);
    console.log(`🛡️ Mode: ${AUDIT_MODE}`);
    if (AUDIT_MODE === "defense" && ALLEGATIONS) {
      console.log(`📋 Allegations to test:`);
      ALLEGATIONS.split(/\d+\./).filter(a => a.trim()).forEach((a, i) => {
        console.log(`   ${i + 1}. ${a.trim()}`);
      });
    }
    console.log(`📊 Max steps: ${MAX_STEPS}`);
    console.log(`🤖 Model: ${MODEL_ID}`);
    console.log(`📁 Evidence: ${evidencePath}`);
    console.log(`${"=".repeat(60)}\n`);

    // Initialize Cerebras LLM client
    const client = new Cerebras({ apiKey: process.env.CEREBRAS_API_KEY });

    // Initialize audit state
    const auditState: AuditState = {
      activityTrail: [],
      issuesReported: [],
      stats: { headingsFound: 0, linksVisited: 0, formsFound: 0, buttonsFound: 0 },
      goal: AUDIT_GOAL,
      stuckCounter: 0,
      previousAnnouncement: "",
    };

    // Initialize precise memory for pattern-based thinking (10 steps for better pattern recognition)
    const preciseMemory = new PreciseMemory(10);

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
${AUDIT_MODE === "defense" && ALLEGATIONS ? `\n## Allegations Being Tested\n${ALLEGATIONS}\n` : ""}
---

`);

    // Navigate to target URL
    // Use domcontentloaded + manual wait instead of networkidle (which hangs on analytics-heavy sites)
    console.log("🌐 Navigating to page...");
    await page.goto(AUDIT_URL, { waitUntil: "domcontentloaded", timeout: 30000 });
    // Give JS frameworks time to render (React, Vue, etc.) but don't wait for all network
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Trigger Guidepup logging with VO-Z command (repeat last spoken phrase)
    // On German QWERTZ keyboards, use 'y' because VoiceOver commands use US QWERTY physical positions
    // The physical key where 'z' sits on US keyboards has 'y' printed on German keyboards
    await voiceOver.press("Control+Option+y");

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

    // Initialize conversation history for logging (no longer sent to LLM directly)
    const messages: LLMMessage[] = [
      { role: "system", content: `[Thinking/Executor architecture - see thinkingPrompt.ts]` },
      { role: "user", content: `Target: ${AUDIT_URL} | Goal: ${AUDIT_GOAL} | Mode: ${AUDIT_MODE}` }
    ];

    // Agent loop state
    let finished = false;
    let finishSummary = "";
    let goalAchieved = false;
    let blockedAt: string | undefined;

    console.log(`\n🔄 Starting agent loop...\n`);

    for (let step = 1; step <= MAX_STEPS && !finished; step++) {
      console.log(`\n${"─".repeat(50)}`);
      console.log(`📍 STEP ${step}/${MAX_STEPS}`);
      console.log(`${"─".repeat(50)}`);

      // A. GET WHAT SCREEN READER SAYS
      let allPhrases: string[] = [];
      let itemText = "";
      try {
        allPhrases = await voiceOver.spokenPhraseLog();
        itemText = await voiceOver.itemText() || "";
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
      
      // Helper for focus info used in actionable messages
      const getFocusInfo = () => itemText 
        ? `Focus is currently on: "${itemText}".`
        : `Focus position could not be determined.`;
      
      if (currentPhrases.length > 0) {
        // We have actual speech content
        if (currentPhrases === auditState.previousAnnouncement) {
          // Same as before - action didn't produce new output
          noChangeDetected = true;
          heard = `[No change] Your last action did not produce new VoiceOver output. VoiceOver repeated: "${currentPhrases.slice(0, 100)}${currentPhrases.length > 100 ? '...' : ''}". ${getFocusInfo()} This typically means: (1) the action succeeded silently (e.g., sound effect only), (2) nothing happened (wrong element type or already at boundary), or (3) you pressed a key that had no effect. Continue based on your intent.`;
        } else {
          // New content - normal case
          heard = currentPhrases;
        }
      } else {
        // No speech content at all (empty array or all empty strings)
        noChangeDetected = true;
        heard = `[No speech detected] Your last action executed but VoiceOver did not announce anything. This typically means: (1) the action succeeded silently (e.g., button activated, dialog dismissed), (2) nothing happened (wrong element type), or (3) you're on an element with no spoken label. If you just activated a button or pressed a key, the element may have been successfully dismissed - try navigating forward to discover your new location.`;
      }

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

      // E. THINKING STEP - Full context, NO tools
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

      // Build thinking messages - FULL context, NO tools
      const thinkingUserPrompt = buildThinkingPrompt(
        heard,
        AUDIT_GOAL,
        AUDIT_MODE,
        preciseMemory.getAll(),
        stuckWarning
      );

      const thinkingSystemPrompt = buildThinkingSystemPrompt(AUDIT_MODE, AUDIT_GOAL, ALLEGATIONS, SITE_CONTEXT);
      const thinkingMessages = [
        { role: "system", content: thinkingSystemPrompt },
        { role: "user", content: thinkingUserPrompt }
      ];

      // Log raw message object on first step
      if (step === 1) {
        console.log("RAW THINKING MESSAGES:", JSON.stringify(thinkingMessages, null, 2));
      }

      let thinkingResult: ThinkingResult | null = null;
      let thinkingRaw = "";

      // Thinking context logged to evidence file, not console (too large)

      try {
        const thinkingCompletion: any = await client.chat.completions.create({
          model: MODEL_ID,
          messages: thinkingMessages as any,
          temperature: 0.7,
          top_p: 0.95,
          max_tokens: 800,
          // NO tools - pure reasoning
        });
        thinkingRaw = thinkingCompletion.choices[0].message.content || "";

        // Log full thinking output
        console.log(`   💭 Thinking:`);
        console.log(thinkingRaw);

        // Parse decision from thinking output
        thinkingResult = parseThinkingOutput(thinkingRaw);
        if (thinkingResult) {
          console.log(`   🎯 Decision: ${thinkingResult.decision}`);
        } else {
          console.log(`   ⚠️ Could not parse decision from thinking output`);
        }
      } catch (error: any) {
        console.error(`   ⚠️ Thinking error: ${error.message}`);
        thinkingRaw = "Thinking step failed - will use fallback";
      }

      // F. EXECUTOR STEP - Minimal context, ALL tools, MUST use one
      console.log(`🤖 Executing...`);

      // Build executor messages - full thinking for context, clear decision for task
      const decision = thinkingResult?.decision || "findNextHeading";
      const executorMessages = [
        { role: "system", content: EXECUTOR_SYSTEM_PROMPT },
        { role: "user", content: `=== THINKING (context only - do NOT pick actions from here) ===

${thinkingRaw}

=== YOUR TASK (execute exactly this) ===
Execute: ${decision}

Call the appropriate tool for this action. For report_finding/finish_audit, use the thinking context above to fill in details like user_impact and summary.` }
      ];

      // Executor context is minimal, not logged (see EXECUTOR_SYSTEM_PROMPT)

      let response: LLMMessage;
      try {
        const completion: any = await client.chat.completions.create({
          model: MODEL_ID,
          messages: executorMessages as any,
          tools: TOOLS as any,
          tool_choice: "required",  // MUST call a tool
          temperature: 0.1,  // Very low - just execute, don't be creative
        });
        response = completion.choices[0].message as LLMMessage;
      } catch (error: any) {
        console.error(`   ❌ Executor error: ${error.message}`);
        // Fallback: construct a simple navigate(next) response
        response = {
          role: "assistant",
          tool_calls: [{
            id: "fallback",
            function: { name: "navigate", arguments: JSON.stringify({ command: "next" }) }
          }]
        };
      }

      // G. EXECUTE TOOL CALLS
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

      // Update precise memory for next thinking step
      preciseMemory.add(
        { step, action: actionLog, heard },
        auditState.previousAnnouncement
      );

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

      // Small delay for stability
      await page.waitForTimeout(200);
    }

    // If we hit MAX_STEPS without finishing
    if (!finished) {
      finishSummary = `Audit reached maximum steps (${MAX_STEPS})`;
      console.log(`\n⏱️ ${finishSummary}`);
    }

    // Stop screen recording
    const screenRecordingPath = await screenRecorder.stop();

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
      blockedAt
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
  });
});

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
    "findNextTextField": "E",  // Quick Nav single-key (E = edit field/text input)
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
      // Wait for DOM to update after button click (dialogs closing, forms submitting, etc.)
      await new Promise(resolve => setTimeout(resolve, 1000));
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
      // Quick Nav: E = edit field (text inputs)
      await voiceOver.press("e");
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
