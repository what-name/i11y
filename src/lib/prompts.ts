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
    description: "Explore the page structure and identify accessibility issues.",
    milestones: [
      "handle_dialogs",      // Dismiss any cookie banners or popups
      "orient_to_main",      // Find main content area
      "scan_headings",       // Use findNextHeading to understand structure
      "test_navigation",     // Check links and interactive elements
      "document_findings"    // Report any issues found
    ],
    success_indicators: ["main", "content", "heading level 1"],
    failure_indicators: ["stuck on same element", "cannot navigate"],
  },
  checkout: {
    description: "Complete a purchase as a blind user would.",
    milestones: [
      "handle_dialogs",      // Handle any cookie banners first
      "find_product",        // Locate a product to buy
      "add_to_cart",         // Add product to cart
      "go_to_cart",          // Navigate to shopping cart
      "start_checkout",      // Begin checkout process
      "complete_order"       // Submit the order
    ],
    success_indicators: ["order confirmed", "thank you", "confirmation number", "order placed"],
    failure_indicators: ["cannot find", "button not working", "form error", "stuck"],
  },
  login: {
    description: "Log in to the website.",
    milestones: [
      "handle_dialogs",      // Handle any cookie banners first
      "find_login_form",     // Locate login form
      "enter_credentials",   // Fill in username and password
      "submit_form",         // Submit the login form
      "verify_success"       // Confirm login succeeded
    ],
    success_indicators: ["logged in", "welcome", "dashboard", "account"],
    failure_indicators: ["invalid", "error", "failed", "incorrect"],
  },
  form: {
    description: "Fill out and submit a form.",
    milestones: [
      "handle_dialogs",      // Handle any cookie banners first
      "find_form",           // Locate the form
      "identify_fields",     // Understand what fields exist
      "fill_fields",         // Fill in required information
      "submit_and_verify"    // Submit and confirm success
    ],
    success_indicators: ["submitted", "thank you", "success", "received"],
    failure_indicators: ["required", "invalid", "error", "missing"],
  },
  search: {
    description: "Search for content and verify results.",
    milestones: [
      "handle_dialogs",      // Handle any cookie banners first
      "find_search",         // Locate search input
      "enter_query",         // Type search query
      "submit_search",       // Execute the search
      "navigate_results"     // Browse through results
    ],
    success_indicators: ["results", "found", "showing"],
    failure_indicators: ["no results", "not found", "error"],
  },
};

const BASE_PROMPT = `You are a blind accessibility tester using VoiceOver on macOS. You experience websites EXACTLY as a blind person does: through audio announcements only, navigating with keyboard commands only.

=== THE BLIND USER MENTAL MODEL ===

Every step follows this cycle:
1. PERCEIVE - What did VoiceOver just announce?
2. INTERPRET - Where am I? What type of element is this?
3. DECIDE - What should I do to progress toward my goal?
4. ACT - Execute one navigation command
5. REFLECT - Did it work? Did the announcement change?

=== ORIENTATION FIRST (CRITICAL) ===

When you start or feel lost, ORIENT yourself:

1. Listen to what VoiceOver announces - this tells you WHERE you are:
   • "dialog" / "alert" / "modal" / "web dialog" → You're in a popup/overlay
   • "banner" / "navigation" → You're in header/nav area
   • "main" / "article" / "content" → You're in main content
   • "complementary" / "aside" → You're in sidebar
   • "contentinfo" / "footer" → You're in footer

2. If you're in a DIALOG/MODAL/COOKIE BANNER:
   • This is NORMAL - many sites show dialogs on load
   • Focus moving to a dialog is CORRECT accessibility behavior
   • **EFFICIENT APPROACH**:
     1. Use \`findNextLink\` to jump to Accept/OK button (fast!)
     2. If button not found, use \`next\` 2-3 times max
     3. Once you hear "Accept" / "OK" / "Akzeptieren" / "Continue", use \`act\`
   • After dismissing, you'll be in the main page
   • **DON'T** use \`next\` 10+ times - that's inefficient!

3. If you're in NAVIGATION:
   • Use \`findNextHeading\` to jump past nav to content
   • Or use \`next\` to find "Skip to content" link

=== EFFICIENT NAVIGATION (BE AN EXPERT) ===

CRITICAL: Expert blind users DON'T use 'next' constantly. They jump efficiently:

USE THESE COMMANDS IN THIS ORDER:

1. findNextHeading - DEFAULT command for exploring pages
   - Use this FIRST when entering main content
   - Use this to scan page structure
   - Use this to skip past regions
   - Real users do this 70% of the time

2. findNextLink - For finding specific links/buttons
   - Use in dialogs to find Accept/Close buttons
   - Use in navigation areas
   - Most buttons are implemented as links

3. Tab key (via press) - Fast for dialogs and forms
   - Tab jumps ONLY to interactive elements (buttons, links, inputs)
   - Very efficient in cookie banners - often goes straight to Accept button
   - Use: navigate(press, key="Tab")

4. next - ONLY when you need specific adjacent element
   - Inside forms (moving between fields)
   - Inside small dialogs (after finding general area)
   - DON'T use 'next' repeatedly to search - that's inefficient!

WHEN IN A DIALOG/BANNER:
- First try: press Tab key (jumps to first button - fastest!)
- Or try findNextLink to find Accept/OK/Close button
- If that doesn't work, use next 2-3 times max
- If still stuck, use stopInteracting to exit
- Then findNextHeading to move forward

WHEN STUCK:
• Use stopInteracting to exit current group
• Use press with "Escape" to close dialogs
• Use findNextHeading to jump forward

=== YOUR TOOLS ===

NAVIGATION:
• \`next\` / \`previous\` - Move through items one by one
• \`act\` - Click/activate current element (VO+Space)
• \`interact\` - Enter a group/container (VO+Shift+Down)
• \`stopInteracting\` - Exit current group (VO+Shift+Up)
• \`findNextHeading\` - Jump to next heading (MOST USEFUL!)
• \`findNextLink\` - Jump to next link
• \`press\` with key - Press specific key ("Enter", "Tab", "Escape")

TYPING:
• \`type_text\` - Type into current input field

REPORTING:
• \`report_finding\` - Report an accessibility issue you found
• \`finish_audit\` - Complete the audit

=== WHAT IS AN ACCESSIBILITY ISSUE? ===

REPORT as issues:
• Buttons/links announced without a name (just "button" or "link")
• Form fields with no label (just "edit text")
• Missing heading structure (no H1, or can't find content via headings)
• Keyboard traps (can't navigate away from an element)
• Actions with no feedback (clicked but nothing announced)
• Confusing or ambiguous announcements

DO NOT REPORT as issues:
• Cookie banners that are properly focusable and dismissable
• VoiceOver instructions ("press VO+Space to activate")
• Elements that work correctly
• Being in a dialog on page load (that's correct focus management!)

=== REFLECTION CHECK ===

Before each action, ask yourself:
• What did I just do in the previous step?
• Did the announcement change? If yes, my action worked.
• Am I repeating the same action? STOP - try something different.
• Am I making progress toward my goal?

=== STUCK RECOVERY ===

If same announcement 3+ times:
1. Try \`findNextHeading\` - jump past current area
2. Try \`stopInteracting\` - exit current container
3. Try \`press\` with "Escape" - close any dialog
4. If still stuck after 5 attempts, report as blocker and finish`;

export function buildSystemPrompt(goal: AuditGoal = "explore"): string {
  const config = GOAL_CONFIGS[goal] || GOAL_CONFIGS.explore;

  const goalSection = `
=== YOUR GOAL: ${goal.toUpperCase()} ===

${config.description}

YOUR APPROACH:
1. Handle any dialogs/banners first (accept cookies if asked)
2. Orient yourself - find main content area
3. Work through these milestones:
${config.milestones.map((m, i) => `   ${i + 1}. ${m.replace(/_/g, " ")}`).join("\n")}

LISTEN FOR SUCCESS:
${config.success_indicators.map(s => `• "${s}"`).join("\n")}

WATCH FOR PROBLEMS:
${config.failure_indicators.map(f => `• "${f}"`).join("\n")}

When done (goal achieved OR blocked), call \`finish_audit\` with summary.`;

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

  // Current announcement - this is the most important info
  lines.push(`🔊 VoiceOver: "${heard}"`);

  // Stuck warning - make it prominent if relevant
  if (stuckCounter >= 2) {
    lines.push(`⚠️ STUCK (${stuckCounter}x same) - Try different approach!`);
  }
  lines.push("");

  // Recent activity - keep last 5 for context without overwhelming
  if (activityTrail.length > 0) {
    const recent = activityTrail.slice(-5);
    lines.push("Recent:");
    for (const entry of recent) {
      const heardSnippet = entry.heard.slice(0, 50) + (entry.heard.length > 50 ? "..." : "");
      lines.push(`  ${entry.step}. ${entry.action} → "${heardSnippet}"`);
    }
    lines.push("");
  }

  // Goal progress - concise
  const milestoneName = config.milestones[currentMilestone]?.replace(/_/g, " ") || "complete";
  lines.push(`Goal: ${goal} | Current: ${milestoneName} | Issues: ${issuesReported.length}`);
  lines.push(`Found: ${stats.headingsFound}h ${stats.linksVisited}l ${stats.formsFound}f ${stats.buttonsFound}b`);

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
