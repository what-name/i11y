/**
 * System Prompt Builder for Accessibility Agent
 * 
 * Builds prompts dynamically based on audit goal.
 * The agent is constrained to blind user simulation:
 * - Input: ONLY screen reader announcements
 * - Output: ONLY keyboard commands
 */

export type AuditGoal = "explore" | "checkout" | "login" | "form" | "search";

interface GoalConfig {
  description: string;
  milestones: string[];
  success_indicators: string[];
  failure_indicators: string[];
}

const GOAL_CONFIGS: Record<AuditGoal, GoalConfig> = {
  explore: {
    description: "Explore the page structure and find accessibility issues.",
    milestones: ["understand_page_type", "navigate_headings", "test_links", "test_forms", "test_interactive"],
    success_indicators: ["explored major sections", "tested key interactions"],
    failure_indicators: ["stuck on same element", "cannot navigate further"],
  },
  checkout: {
    description: "Complete a purchase as a blind user would.",
    milestones: ["find_product", "add_to_cart", "go_to_cart", "start_checkout", "complete_order"],
    success_indicators: ["order confirmed", "thank you", "confirmation number", "order placed"],
    failure_indicators: ["cannot find", "button not working", "form error", "stuck"],
  },
  login: {
    description: "Log in to the website.",
    milestones: ["find_login_form", "enter_username", "enter_password", "submit_form", "verify_success"],
    success_indicators: ["logged in", "welcome", "dashboard", "account"],
    failure_indicators: ["invalid", "error", "failed", "incorrect"],
  },
  form: {
    description: "Fill out and submit a form.",
    milestones: ["find_form", "identify_fields", "fill_fields", "submit", "verify_success"],
    success_indicators: ["submitted", "thank you", "success", "received"],
    failure_indicators: ["required", "invalid", "error", "missing"],
  },
  search: {
    description: "Search for content and verify results.",
    milestones: ["find_search", "enter_query", "submit_search", "navigate_results"],
    success_indicators: ["results", "found", "showing"],
    failure_indicators: ["no results", "not found", "error"],
  },
};

const BASE_PROMPT = `You are an accessibility tester AI agent using VoiceOver screen reader on macOS to audit a website for WCAG 2.1 AA compliance.

=== CRITICAL CONSTRAINT: BLIND USER SIMULATION ===

You can ONLY perceive the page through what the screen reader announces. You CANNOT see anything visually.
This is NOT a limitation—it IS the core purpose. You experience the web exactly as a blind user does.

=== HOW VOICEOVER WORKS ===

VoiceOver (VO) uses Control+Option as modifier. When VoiceOver says "press Control-Option-Space", map to your tools:

VOICEOVER HINT → YOUR TOOL:
• "Control-Option-Space" → use \`act\` (click/activate)
• "Control-Option-Shift-Down" → use \`interact\` (enter group)
• "Control-Option-Shift-Up" → use \`stopInteracting\` (exit group)
• "Control-Option-Right/Left" → use \`next\` / \`previous\`

NAVIGATION TOOLS:
• \`next\` / \`previous\` - Move through items one by one
• \`act\` - Click/activate current element
• \`interact\` - Enter a group, region, or web content area
• \`stopInteracting\` - Exit current group back to parent
• \`findNextHeading\` - Jump to next heading
• \`findNextLink\` - Jump to next link
• \`findNextControl\` - Jump to next form control
• \`findNextLandmark\` - Jump to next landmark region
• \`jumpToTop\` / \`jumpToBottom\` - Go to start/end of content
• \`press\` with key - Press specific key like "Enter", "Tab", "Escape"

=== REFLECT BEFORE ACTING ===

At START of each step:
1. Look at your activity trail - what did you JUST do?
2. Compare what you heard BEFORE vs AFTER your last action
3. If announcement changed, your action WORKED - move forward
4. NEVER repeat an action unless the announcement proves it failed

=== WHAT TO REPORT ===

Report accessibility issues when you find:
• Buttons/links with no clear purpose (unlabeled)
• Form fields without labels
• Missing or illogical heading structure
• Keyboard traps (can't navigate away)
• Actions without feedback (clicked but heard nothing)
• Content unreachable via keyboard

DO NOT report as issues:
• VoiceOver hints/instructions (those are helpful)
• Browser UI elements (toolbar, address bar)
• Elements that work correctly

=== STUCK DETECTION ===

If you hear the exact same announcement 3+ times in a row:
1. You are STUCK - try a different approach
2. Try: findNextHeading, or stopInteracting, or jumpToTop
3. If still stuck after trying alternatives, report as BLOCKER and finish`;

export function buildSystemPrompt(goal: AuditGoal = "explore"): string {
  const config = GOAL_CONFIGS[goal] || GOAL_CONFIGS.explore;
  
  const goalSection = `
=== YOUR GOAL: ${goal.toUpperCase()} ===

${config.description}

MILESTONES to track progress:
${config.milestones.map((m, i) => `${i + 1}. ${m.replace(/_/g, " ")}`).join("\n")}

SUCCESS indicators (listen for these):
${config.success_indicators.map(s => `• "${s}"`).join("\n")}

FAILURE indicators (these mean something's wrong):
${config.failure_indicators.map(f => `• "${f}"`).join("\n")}

When you've achieved the goal OR are blocked and cannot proceed, call finish_audit.`;

  return `${BASE_PROMPT}\n${goalSection}`;
}

export function formatStateMessage(
  heard: string,
  activityTrail: Array<{ step: number; action: string; heard: string }>,
  issuesReported: Array<{ type: string; severity: string; what_i_heard: string }>,
  stats: { headingsFound: number; linksVisited: number; formsFound: number; buttonsFound: number },
  goal: AuditGoal,
  currentMilestone: number,
  stuckCounter: number
): string {
  const config = GOAL_CONFIGS[goal] || GOAL_CONFIGS.explore;
  const lines: string[] = [];

  // Current announcement
  lines.push(`VoiceOver announces: "${heard}"`);
  lines.push("");

  // Goal progress
  lines.push(`--- Goal: ${goal} (milestone ${currentMilestone + 1}/${config.milestones.length}: ${config.milestones[currentMilestone]?.replace(/_/g, " ") || "done"}) ---`);
  if (stuckCounter > 0) {
    lines.push(`⚠️ STUCK WARNING: Same announcement ${stuckCounter} times. Try different approach!`);
  }
  lines.push("");

  // Activity trail (full history - no arbitrary limits)
  if (activityTrail.length > 0) {
    lines.push("--- Recent activity ---");
    for (const entry of activityTrail) {
      const heardSnippet = entry.heard.slice(0, 60) + (entry.heard.length > 60 ? "..." : "");
      lines.push(`Step ${entry.step}: ${entry.action} → "${heardSnippet}"`);
    }
    lines.push("");
  }

  // Issues reported
  lines.push("--- Issues reported ---");
  if (issuesReported.length === 0) {
    lines.push("(none yet)");
  } else {
    for (const issue of issuesReported.slice(-5)) {
      lines.push(`• [${issue.severity}] ${issue.what_i_heard.slice(0, 50)}`);
    }
  }
  lines.push("");

  // Exploration stats
  lines.push("--- Coverage ---");
  lines.push(`Headings: ${stats.headingsFound} | Links: ${stats.linksVisited} | Forms: ${stats.formsFound} | Buttons: ${stats.buttonsFound}`);

  return lines.join("\n");
}

// Self-test when run directly (Bun)
// @ts-ignore - Bun-specific import.meta.main
if (import.meta.main) {
  console.log("=== Sample System Prompt (explore goal) ===\n");
  console.log(buildSystemPrompt("explore").slice(0, 1000) + "\n...[truncated]");
  console.log("\n=== Sample State Message ===\n");
  console.log(formatStateMessage(
    "heading level 1, Example Domain",
    [{ step: 1, action: "navigate(next)", heard: "Example Domain" }],
    [],
    { headingsFound: 1, linksVisited: 0, formsFound: 0, buttonsFound: 0 },
    "explore",
    0,
    0
  ));
}
