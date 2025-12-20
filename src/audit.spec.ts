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
import { buildSystemPrompt, formatStateMessage, type AuditGoal } from "./lib/prompts.js";
import fs from "fs/promises";
import path from "path";

// Configuration from environment
const AUDIT_URL = process.env.AUDIT_URL || "https://example.com";
const AUDIT_GOAL = (process.env.AUDIT_GOAL || "explore") as AuditGoal;
const MAX_STEPS = parseInt(process.env.MAX_STEPS || "30");
const MODEL_ID = process.env.MODEL_ID || "gpt-oss-120b";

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

test.describe("Accessibility Audit", () => {
  test("AI agent accessibility audit", async ({ page, voiceOver }) => {
    const evidencePath = createEvidencePath(AUDIT_URL);
    await ensureEvidenceDir(evidencePath);
    
    console.log(`\n${"=".repeat(60)}`);
    console.log(`🚀 i11y Accessibility Audit`);
    console.log(`${"=".repeat(60)}`);
    console.log(`🌐 URL: ${AUDIT_URL}`);
    console.log(`🎯 Goal: ${AUDIT_GOAL}`);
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
      currentMilestone: 0,
      stuckCounter: 0,
      previousAnnouncement: "",
    };

    // Initialize interaction log
    const logPath = path.join(evidencePath, "interaction_log.md");
    await fs.writeFile(logPath, `# i11y Accessibility Audit Log

**Target:** ${AUDIT_URL}
**Goal:** ${AUDIT_GOAL}
**Screen Reader:** VoiceOver (macOS)
**Date:** ${new Date().toISOString()}

---

`);

    // Navigate to target URL
    console.log("🌐 Navigating to page...");
    await page.goto(AUDIT_URL, { waitUntil: "load" });

    // Manual focus setup (navigateToWebContent() hangs on macOS Sequoia/Tahoe)
    console.log("⏳ Waiting for page content...");
    await page.locator("body").waitFor();
    await page.bringToFront();

    // Wait for VoiceOver's accessibility tree to build
    // This is NOT the Playwright anti-pattern: we're waiting for an OS-level screen reader
    // process that has no external signal we can poll. VoiceOver's accessibility tree
    // building after page focus is outside Playwright's domain - no events to listen to.
    console.log("🔊 Waiting for VoiceOver accessibility tree...");
    await new Promise(resolve => setTimeout(resolve, 1500));

    // IMPORTANT: We start at the browser/web content level, NOT deep inside the page
    // This gives the agent a clean, predictable starting point.
    // The agent will hear something like "web content" and then choose to interact.
    //
    // Why this matters: On sites with cookie banners (like otto.de), focus correctly
    // moves to the dialog. That's GOOD accessibility, not a problem. The agent
    // should experience and handle this naturally, just like a real blind user.
    console.log("🎯 Entering web content area...");

    // Clear any stale logs from page load
    await voiceOver.clearSpokenPhraseLog();

    // Enter web content - this is what a user would do first
    // After this, we're at the first element in web content (could be cookie banner, main content, etc.)
    await voiceOver.interact();

    // Small delay to let VO announce the current element
    await new Promise(resolve => setTimeout(resolve, 300));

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

    // Initialize LLM conversation
    const messages: LLMMessage[] = [
      { role: "system", content: buildSystemPrompt(AUDIT_GOAL) },
      { role: "user", content: `Target URL: ${AUDIT_URL}

VoiceOver has just entered the web content area. Your first announcement will tell you where you are.

Remember:
1. ORIENT FIRST - Determine where you are (cookie banner? navigation? main content?)
2. HANDLE WHAT'S IN FRONT OF YOU - If it's a cookie banner/dialog, handle it naturally (accept/dismiss)
3. THEN EXPLORE - Navigate to main content and begin your accessibility assessment

Listen to the first announcement and decide your first action.` }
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
      const allPhrases = await voiceOver.spokenPhraseLog();
      const itemText = await voiceOver.itemText();
      
      // Give LLM ALL phrases from the announcement, not just the last one
      // VoiceOver often announces context in multiple phrases (e.g., "In [area]..." then "[element]...")
      let heard: string;
      if (allPhrases.length > 0) {
        // Join all phrases with " | " separator so LLM sees full context
        heard = allPhrases.join(" | ");
      } else {
        heard = itemText || "[silence]";
      }

      console.log(`👂 Heard: "${heard.slice(0, 100)}${heard.length > 100 ? "..." : ""}"`);
      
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
      if (heard === auditState.previousAnnouncement && heard !== "[silence]") {
        auditState.stuckCounter++;
        console.log(`   ⚠️ Stuck counter: ${auditState.stuckCounter}`);
        
        if (auditState.stuckCounter >= 5) {
          console.log(`   🔄 Attempting recovery...`);
          const recovered = await attemptRecovery(voiceOver, auditState.stuckCounter);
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
        auditState.currentMilestone,
        auditState.stuckCounter
      );
      messages.push({ role: "user", content: userMessage });

      // E. ASK LLM TO DECIDE ACTION
      console.log(`🤖 Thinking...`);
      
      let response: LLMMessage;
      try {
        const completion: any = await client.chat.completions.create({
          model: MODEL_ID,
          messages: messages as any,
          tools: TOOLS as any,
          tool_choice: "auto",
        });
        response = completion.choices[0].message as LLMMessage;
      } catch (error: any) {
        console.error(`   ❌ LLM error: ${error.message}`);
        // Try to continue with a default action
        response = { role: "assistant", content: "Error occurred, trying next element" };
      }

      // Log reasoning if available
      if (response.reasoning) {
        console.log(`   💭 ${response.reasoning}`);
      }

      // F. EXECUTE TOOL CALLS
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
            actionLog = `navigate(${args.command}${args.key ? `, key="${args.key}"` : ""})`;
            console.log(`   🎹 Action: ${actionLog}`);
            
            await voiceOver.clearSpokenPhraseLog();
            await executeNavigateCommand(voiceOver, args.command, args.key);

            messages.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: "Navigation executed. Listen for the next announcement.",
            });

          } else if (fn.name === "type_text") {
            actionLog = `type_text("${args.text}")`;
            console.log(`   ⌨️ Action: ${actionLog}`);
            
            await voiceOver.clearSpokenPhraseLog();
            await voiceOver.type(args.text);

            messages.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: `Typed: "${args.text}"`,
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
            console.log(`   ✅ Finished: ${args.summary?.slice(0, 80)}...`);
            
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

      // G. UPDATE ACTIVITY TRAIL
      auditState.activityTrail.push({
        step,
        action: actionLog,
        heard,
        elementType: elementType || undefined,
        thinking: response.reasoning || undefined,
      });

      // H. LOG TO FILE
      await appendLogStep(logPath, step, heard, response.reasoning, actionLog);

      // I. UPDATE PREVIOUS ANNOUNCEMENT
      auditState.previousAnnouncement = heard;

      // Small delay for stability
      await page.waitForTimeout(200);
    }

    // If we hit MAX_STEPS without finishing
    if (!finished) {
      finishSummary = `Audit reached maximum steps (${MAX_STEPS})`;
      console.log(`\n⏱️ ${finishSummary}`);
    }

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
    console.log(`\n📁 Evidence saved to: ${evidencePath}`);
  });
});

/**
 * Execute a VoiceOver navigation command
 */
async function executeNavigateCommand(voiceOver: any, command: string, key?: string): Promise<void> {
  switch (command) {
    case "next":
      await voiceOver.next();
      break;
    case "previous":
      await voiceOver.previous();
      break;
    case "act":
      await voiceOver.act();
      break;
    case "interact":
      await voiceOver.interact();
      break;
    case "stopInteracting":
      await voiceOver.stopInteracting();
      break;
    case "press":
      if (key) {
        await voiceOver.press(key);
      }
      break;
    case "findNextHeading":
      await voiceOver.perform(voiceOver.keyboardCommands.findNextHeading);
      break;
    case "findNextLink":
      await voiceOver.perform(voiceOver.keyboardCommands.findNextLink);
      break;
    // NOTE: The following commands don't work on latest macOS (Sequoia/Tahoe)
    // Keeping for older macOS versions that will be used in production
    // case "findNextControl":
    //   await voiceOver.perform(voiceOver.keyboardCommands.findNextControl);
    //   break;
    // case "findNextLandmark":
    //   await voiceOver.perform(voiceOver.keyboardCommands.findNextLandmark);
    //   break;
    // case "jumpToTop":
    //   await voiceOver.perform(voiceOver.keyboardCommands.jumpToLeftEdge);
    //   break;
    // case "jumpToBottom":
    //   await voiceOver.perform(voiceOver.keyboardCommands.jumpToRightEdge);
    //   break;
    default:
      console.log(`   ⚠️ Unknown command: ${command}`);
  }
}

/**
 * Attempt recovery when stuck
 */
async function attemptRecovery(voiceOver: any, stuckCount: number): Promise<boolean> {
  const strategyIndex = Math.floor((stuckCount - 5) / 3);
  
  const strategies = [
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
