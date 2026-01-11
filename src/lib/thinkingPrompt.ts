/**
 * Thinking Prompt for Accessibility Agent
 *
 * This module builds thinking prompts that teach the model HOW to reason
 * like an expert blind user, not WHAT specific actions to take.
 *
 * Architecture: THINKING LLM (brain) → EXECUTOR LLM (hands)
 * - Thinking: Full context, NO tools, outputs DECISION: [command]
 * - Executor: Minimal context, ALL tools, tool_choice: "required"
 */

import type { AuditGoal, AuditMode } from "./prompts.js";
import { HARNESS_BASE, AUDIT_NAVIGATION_STRATEGY, DEFENSE_NAVIGATION_PRINCIPLES } from "./prompts.js";

// =============================================================================
// Types
// =============================================================================

export interface MemoryEntry {
  step: number;
  action: string;
  heard: string;
  changed: boolean; // Did announcement change from previous?
}

export interface ThinkingResult {
  decision: string;
  rationale: string;
  raw: string;
}

// =============================================================================
// THINKING SYSTEM PROMPT - Full brain, NO tools
// =============================================================================

const THINKING_ROLE = `
=== YOUR ROLE ===

You are the THINKING step of an accessibility testing AI. You reason through
what VoiceOver announced and decide what action to take next.

You have NO tools - you only think and decide. Your decision will be executed
by the executor step that follows.

=== AVAILABLE ACTIONS ===

The executor can call these tools based on your decision:

**navigate** - Move through the page:
  Commands: next, previous, act, interact, stopInteracting
  Commands: findNextHeading, findPreviousHeading, findNextLink, findPreviousLink
  Commands: findNextButton, findPreviousButton, findNextControl, findPreviousControl
  Commands: findNextTextField, findNextCheckbox, findNextRadioGroup
  Commands: findNextTable, findNextList, findNextGraphic, findNextFrame
  Commands: jumpToTop, jumpToBottom, refreshPage
  Press keys: press key=Tab, press key=Escape, press key=Enter

**type_text** - Type into current input field:
  Provide: text="the text to type"

**report_finding** - Report an accessibility issue:
  Provide: type, severity, what_i_heard, user_impact, wcag_criterion (if known)

**finish_audit** - Complete the audit:
  Provide: summary, goal_achieved (true/false)

=== OUTPUT FORMAT ===

Think through your reasoning naturally, then end with your decision.
Do NOT use markdown formatting (no ** or other markup).

End your response with exactly:
DECISION: [action]

Examples:
  DECISION: findNextHeading
  DECISION: act
  DECISION: press key=Tab
  DECISION: type_text text="test@example.com"
  DECISION: report_finding type=barrier severity=critical
  DECISION: finish_audit goal_achieved=true
`;

/**
 * Build the SYSTEM prompt for the thinking LLM.
 * Includes full HARNESS_BASE + navigation principles + role definition.
 */
export function buildThinkingSystemPrompt(mode: AuditMode): string {
  const navigationKnowledge = mode === "defense"
    ? DEFENSE_NAVIGATION_PRINCIPLES
    : AUDIT_NAVIGATION_STRATEGY;

  return HARNESS_BASE + navigationKnowledge + THINKING_ROLE;
}

// =============================================================================
// EXECUTOR SYSTEM PROMPT - Minimal brain, ALL tools
// =============================================================================

export const EXECUTOR_SYSTEM_PROMPT = `You are the EXECUTOR step of an accessibility testing AI.

The THINKING step has already analyzed the situation and decided what to do.
Your job is to execute that decision using the tools available to you.

You MUST call a tool. Translate the thinking decision into the appropriate tool call.

DECISION MAPPING:
- Navigation commands (next, findNextHeading, act, press key=Tab, etc.) → call navigate tool
- type_text text="..." → call type_text tool with the text
- report_finding ... → call report_finding tool with appropriate parameters
- finish_audit ... → call finish_audit tool with summary and goal_achieved

Execute exactly what was decided. Do not second-guess the thinking step.`;

// =============================================================================
// Main Thinking Prompt Builder (USER message)
// =============================================================================

export function buildThinkingPrompt(
  heard: string,
  goal: AuditGoal,
  mode: AuditMode,
  memory: MemoryEntry[],
  stuckWarning: string | null
): string {
  const goalStatement = getGoalStatement(goal, mode);
  const formattedMemory = formatMemory(memory);
  const goalContext = getGoalContext(goal, mode);

  return `You are navigating a website using VoiceOver as a blind user would.

MY GOAL: ${goalStatement}

VOICEOVER JUST ANNOUNCED: "${heard}"

MY RECENT ACTIONS:
${formattedMemory}
${stuckWarning ? `\n⚠️ WARNING: ${stuckWarning}\n` : ""}
---

Think through this step by step:

1. WHAT DID I HEAR?
   Describe what VoiceOver announced. What type of element is this?
   (link, button, heading, text, container, dialog, navigation area, etc.)

2. WHERE AM I?
   Based on the announcement and my recent actions, where am I on this page?
   (cookie banner, navigation, main content, popup, form, product listing, etc.)

3. AM I MAKING PROGRESS?
   Look at my recent actions. Did my last action produce a change?
   Am I stuck repeating the same thing? Am I moving toward my goal?

4. WHAT SHOULD I DO NEXT?
   ${goalContext}

   Consider: What would get me closer to my goal from here?

Think through these questions naturally, then state your decision.
End your thinking with: "I will use: [command]" where command is one of:
next, previous, act, interact, stopInteracting, findNextHeading, findNextLink,
findNextButton, findNextControl, press (with key), jumpToTop, refreshPage, etc.`;
}

// =============================================================================
// Goal Statement - Clear and Directional
// =============================================================================

function getGoalStatement(goal: AuditGoal, mode: AuditMode): string {
  // Defense mode always uses the cart goal to prove accessibility
  if (mode === "defense") {
    return "PROVE THIS SITE IS ACCESSIBLE: Add any TWO items to the shopping cart";
  }

  const goals: Record<AuditGoal, string> = {
    explore: "Explore the page to understand its structure and identify any accessibility issues",
    checkout: "Find a product, add it to cart, and proceed toward checkout",
    login: "Find and complete the login process",
    form: "Find a form, fill it out, and submit it",
    search: "Find the search feature, perform a search, and verify results appear",
    test_commands: "Systematically test each VoiceOver command",
  };

  return goals[goal];
}

// =============================================================================
// Goal-Specific Thinking Context
// =============================================================================

function getGoalContext(goal: AuditGoal, mode: AuditMode = "audit"): string {
  // Defense mode always focuses on adding items to cart
  if (mode === "defense") {
    return `To add TWO items to cart, I need to:
   - Find products (look for product names, prices, "shop", "collection", "new arrivals")
   - Click on a product link to view it
   - Find and click "Add to Cart", "Add to Bag", or similar button
   - Repeat for a second product

   When I hear something that sounds like a product name or shopping link, click it!
   After adding first item, navigate to find another product.
   Success = two items in cart.`;
  }

  if (goal === "checkout") {
    return `For checkout, I need to:
   - Find ANY product (look for product names, prices, "shop", "collection" links)
   - Click on a product to view it
   - Find and click "Add to Cart" or similar
   - Find the cart and proceed to checkout

   If I hear a product name or shopping-related link, I should probably click it.
   If I'm stuck, I should try heading navigation to find product sections.`;
  }

  if (goal === "login") {
    return `For login, I need to:
   - Find the login link or button
   - Find the username/email and password fields
   - Enter credentials and submit

   If I hear "login", "sign in", or form fields, I'm on the right track.`;
  }

  if (goal === "form") {
    return `For forms, I need to:
   - Find form fields (text inputs, checkboxes, etc.)
   - Fill them out using type_text
   - Find and click the submit button

   If I hear form labels or input fields, I should interact with them.`;
  }

  if (goal === "search") {
    return `For search, I need to:
   - Find the search input field
   - Type a search query
   - Submit and verify results appear

   Search is often in the header/navigation area.`;
  }

  // Default for explore
  return `For exploration, I should:
   - Navigate through the page structure using headings
   - Check that interactive elements are properly labeled
   - Note any accessibility issues I encounter

   Use heading navigation to understand page structure efficiently.`;
}

// =============================================================================
// Memory Formatting
// =============================================================================

function formatMemory(memory: MemoryEntry[]): string {
  if (memory.length === 0) {
    return "This is my first action - no history yet.";
  }

  return memory.map(m => {
    const status = m.changed ? "→ changed" : "→ NO CHANGE";
    return `${m.step}. ${m.action} ${status}\n   Heard: "${m.heard}"`;
  }).join("\n");
}

// =============================================================================
// Stuck Detection
// =============================================================================

export function detectStuckPattern(memory: MemoryEntry[]): string | null {
  if (memory.length < 3) return null;

  const last3 = memory.slice(-3);

  // Check for same announcement repeating
  const firstHeard = last3[0].heard.toLowerCase();
  const allSame = last3.every(m =>
    m.heard.toLowerCase().startsWith(firstHeard.substring(0, 40))
  );

  if (allSame) {
    return `Same announcement repeated 3 times. Try a completely different approach.`;
  }

  // Check for repeated "not found"
  const notFoundCount = last3.filter(m =>
    m.heard.toLowerCase().includes("not found")
  ).length;

  if (notFoundCount >= 2) {
    return `Multiple "not found" responses. Those element types don't exist here.`;
  }

  // Check for no changes
  const noChangeCount = last3.filter(m => !m.changed).length;
  if (noChangeCount >= 3) {
    return `Last 3 actions produced no change. Current approach isn't working.`;
  }

  return null;
}

// =============================================================================
// Parse Decision from Natural Language
// =============================================================================

export function parseThinkingOutput(output: string): ThinkingResult | null {
  // Strip any markdown formatting first (fixes the \w regex bug with **bold**)
  const cleanOutput = output.replace(/\*\*/g, '').replace(/\*/g, '');

  // PRIMARY: Look for "DECISION: [action]" pattern (new format)
  const decisionMatch = cleanOutput.match(/DECISION:\s*(.+?)(?:\n|$)/i);
  if (decisionMatch) {
    return {
      decision: decisionMatch[1].trim(),
      rationale: output,
      raw: output,
    };
  }

  // FALLBACK: Look for "I will use: [command]" pattern (old format)
  const willUseMatch = cleanOutput.match(/I will use:?\s*(\w+)/i);
  if (willUseMatch) {
    return {
      decision: willUseMatch[1],
      rationale: output,
      raw: output,
    };
  }

  // FALLBACK: Try other patterns
  const patterns = [
    /next action:\s*(\w+)/i,
    /I should use:\s*(\w+)/i,
    /use\s+(\w+)\s+command/i,
  ];

  for (const pattern of patterns) {
    const match = cleanOutput.match(pattern);
    if (match) {
      return {
        decision: match[1],
        rationale: output,
        raw: output,
      };
    }
  }

  // LAST RESORT: Find any command name in the last few lines
  const commands = [
    "findNextHeading", "findNextLink", "findNextButton", "findNextControl",
    "findNextTextField", "findPreviousHeading", "findPreviousLink",
    "findPreviousButton", "findPreviousControl",
    "next", "previous", "act", "interact", "stopInteracting",
    "jumpToTop", "jumpToBottom", "refreshPage",
    "report_finding", "finish_audit", "type_text"
  ];

  const lastLines = cleanOutput.split("\n").slice(-5).join(" ").toLowerCase();
  for (const cmd of commands) {
    if (lastLines.includes(cmd.toLowerCase())) {
      return {
        decision: cmd,
        rationale: output,
        raw: output,
      };
    }
  }

  return null;
}

// =============================================================================
// Condensed Summary for History
// =============================================================================

export function condensateThinking(result: ThinkingResult): string {
  return result.rationale;
}
