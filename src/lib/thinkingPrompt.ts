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

import type { AuditGoal, AuditMode, GoalConfig } from "./prompts.js";
import { HARNESS_BASE, SITE_KNOWLEDGE, AUDIT_NAVIGATION_STRATEGY, DEFENSE_NAVIGATION_PRINCIPLES, GOAL_CONFIGS } from "./prompts.js";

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
## Your Role

You are the THINKING step of an accessibility testing AI. You reason through
what VoiceOver announced and decide what action to take next.

You have NO tools - you only think and decide. Your decision will be executed
by the executor step that follows.

## Available Actions

The executor can call these tools based on your decision:

**navigate** - Move through the page:
  Commands: next, previous, act, interact, stopInteracting
  Commands: findNextHeading, findPreviousHeading, findNextLink, findPreviousLink
  Commands: findNextButton, findPreviousButton, findNextControl, findPreviousControl
  Commands: findNextTextField, findNextCheckbox, findNextRadioGroup
  Commands: findNextTable, findNextList, findNextGraphic, findNextFrame
  Commands: jumpToTop, jumpToBottom, refreshPage, goBack
  Press keys: press key=Tab, press key=Escape, press key=Enter

**type_text** - Type into current input field:
  Provide: text="the text to type"

**report_finding** - Report an accessibility issue:
  Provide: type, severity, what_i_heard, user_impact, wcag_criterion (if known)

**finish_audit** - Complete the audit:
  Provide: summary, goal_achieved (true/false)

## Output Format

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
 * Includes full HARNESS_BASE + navigation principles + goal section + role definition.
 */
export function buildThinkingSystemPrompt(
  mode: AuditMode,
  goal: AuditGoal,
  allegations?: string,
  siteDescription?: string
): string {
  const navigationKnowledge = mode === "defense"
    ? DEFENSE_NAVIGATION_PRINCIPLES
    : AUDIT_NAVIGATION_STRATEGY;

  // Build goal-specific section
  const goalSection = buildGoalSection(goal, mode, allegations, siteDescription);

  // Compose: HARNESS_BASE + SITE_KNOWLEDGE + navigation + goal + role
  return HARNESS_BASE + SITE_KNOWLEDGE + navigationKnowledge + goalSection + THINKING_ROLE;
}

// =============================================================================
// Goal Section Builder - adds goal-specific context to thinking prompt
// =============================================================================

function buildGoalSection(goal: AuditGoal, mode: AuditMode, allegations?: string, siteDescription?: string): string {
  const config = GOAL_CONFIGS[goal] || GOAL_CONFIGS.explore;

  // Site context section (if provided)
  const siteContext = siteDescription
    ? `\n## About This Website\n\n${siteDescription}\n\nUse this context to identify relevant content (products, navigation, etc.).\n`
    : "";

  // Defense mode: include allegations and defense framing
  if (mode === "defense") {
    return siteContext + buildDefenseGoalSection(goal, config, allegations);
  }

  // Checkout goal: include e-commerce mental model
  if (goal === "checkout") {
    return siteContext + buildCheckoutGoalSection(config);
  }

  // Other goals: standard section
  return siteContext + buildStandardGoalSection(goal, config);
}

function buildDefenseGoalSection(goal: AuditGoal, config: GoalConfig, allegations?: string): string {
  const allegationSection = allegations ? `
## Your Mission: Disprove This Allegation

The plaintiff claims: "${allegations}"

YOUR TASK: Prove them wrong by completing your goal (${goal}).

IMPORTANT: If the allegation mentions specific items, features, or pages,
prioritize finding and interacting with THOSE SPECIFIC things.
When you see navigation elements related to what's alleged, choose them.

SUCCESS = Complete the task using the specific items mentioned in the allegation.
` : "";

  return `
${allegationSection}
## Your Goal: ${goal.toUpperCase()} (Defense Mode)

${config.description}

**Important**: You are proving this site IS accessible. Your successful navigation is LEGAL EVIDENCE.

**SUCCESS**: Complete the task. Document your navigation path as evidence of accessibility.

**ONLY declare inaccessible if**: You have tried semantic commands, Tab navigation, AND next traversal,
and none could make progress. Explain what you tried.

When done: Call finish_audit with goal_achieved: true/false and detailed summary.`;
}

function buildCheckoutGoalSection(config: GoalConfig): string {
  return `
## Your Goal: Checkout

${config.description}

## E-Commerce Mental Model

**YOUR MINDSET**: You're an expert blind shopper testing if checkout WORKS. Speed matters.
- Pick the FIRST product you encounter - don't browse or compare
- Use test data for forms (test@example.com, 555-1234, Test User, 12345)
- Goal: Reach "Order Confirmed" or similar success message

**HOW TO RECOGNIZE ACTUAL PRODUCTS** (critical!):

Products are announced with:
- A NAME that sounds like clothing/item: "Silk Blouse", "Wool Coat", "Leather Bag"
- Often followed by PRICE: "$299", "USD 150", "EUR 89"
- Sometimes with SIZE or COLOR options nearby

Products are NOT:
- "VIEW DETAILS" alone (this is a generic link, could be anything)
- "Terms of Service", "Privacy Policy", "Returns" - these are footer/policy links
- "Sign Up", "Subscribe", "Newsletter" - these are marketing
- Headings about "Shipping", "Returns", "Holiday Sale" - these are info, not products

**PRODUCT NAVIGATION STRATEGY**:
1. Use \`findNextLink\` repeatedly to scan link text
2. Listen for NAMES (not generic actions like "View" or "Shop")
3. When you hear something that sounds like an item name WITH a price, that's a product
4. If you hear "Shop [Category]" or "View All [Category]", click it to reach product listings

**COMMON E-COMMERCE PATTERNS**:

WHERE THINGS TYPICALLY LIVE:
- **Cart/Basket**: Usually in header (top right), announced as "Cart (N items)" or "Shopping bag"
- **Product Listings**: After navigation, as links with item names
- **Prices**: Listen for "$", "EUR", "price"
- **Add to Cart**: On product detail page - BUT often a LINK not a button!
- **Checkout Button**: In cart page, says "Checkout", "Proceed to checkout"

**Note: "Buy" is usually a LINK, not a button!**
Most e-commerce sites implement "Buy", "Add to Cart", "Shop Now" as styled <a> links.
- If findNextButton doesn't find purchase options, use findNextLink
- Listen for links containing: "Buy", "Add to", "Shop", "Order", "Get"
- Don't assume purchase CTAs are buttons - try BOTH link and button navigation

**NAVIGATION PRIORITY FOR SHOPPING:**
1. FIRST: findNextLink - finds "Buy", "Shop", "Add to Cart" (most CTAs are links)
2. SECOND: findNextHeading - finds product sections
3. LAST: findNextButton - only finds page actions (menus, modals, carousels)

If findNextButton keeps returning media controls (Pause, Play, Previous, Next),
you're in a carousel - STOP using findNextButton and switch to findNextLink.

**EXPANDED MENUS - EXPLORE BEFORE MOVING ON:**
When you expand a category menu, the subcategories and products are INSIDE it.
- After expanding, use \`next\` to walk through the menu contents step by step
- Semantic jumps (findNextLink) can leap past menu contents to the next section
- If you suddenly hear a different category, you've left the menu - go back with \`previous\`

TYPICAL E-COMMERCE FLOW:
1. Find shop/category link: "Shop All", "Women", "New Arrivals", "Dresses"
2. Find product link: Listen for actual product NAME with price
3. Click product to view details
4. Find and click "Add to Cart" button
5. Go to cart: Look for "Cart" link
6. Start checkout: Find "Checkout" button

**BACKTRACKING**: If findNextLink jumps you to an unrelated section:
- Use \`findPreviousLink\` to go back toward the product
- Use \`previous\` to step backward through elements
- The button you want is BETWEEN where you were and where you landed

**SUCCESS**: Call finish_audit when you hear order confirmation.
**BLOCKERS**: If stuck after trying multiple navigation methods, report and finish.`;
}

function buildStandardGoalSection(goal: AuditGoal, config: GoalConfig): string {
  return `
## Your Goal: ${goal.toUpperCase()}

${config.description}

YOUR APPROACH:
1. Handle any dialogs/banners first (accept cookies if asked)
2. Orient yourself - find main content area
3. Work systematically toward your goal

LISTEN FOR SUCCESS:
${config.success_indicators.map(s => `- "${s}"`).join("\n")}

WATCH FOR PROBLEMS:
${config.failure_indicators.map(f => `- "${f}"`).join("\n")}

When done (goal achieved OR blocked), call finish_audit with summary.`;
}

// =============================================================================
// EXECUTOR SYSTEM PROMPT - Minimal brain, ALL tools
// =============================================================================

export const EXECUTOR_SYSTEM_PROMPT = `You are the EXECUTOR step of an accessibility testing AI.

You will receive:
1. THINKING section - background context (do NOT pick actions from here)
2. YOUR TASK section - the exact action to execute

CRITICAL: Only execute what's in "YOUR TASK". The thinking section mentions many possible actions - ignore those. Only the final task matters.

TOOL MAPPING:
- Navigation commands (next, findNextHeading, act, press key=Tab, etc.) → navigate tool
- type_text text="..." → type_text tool
- report_finding → report_finding tool (use thinking context for user_impact, what_i_heard)
- finish_audit → finish_audit tool (use thinking context for summary)

You MUST call exactly one tool matching the task.`;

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

## Goal
${goalStatement}

# NOW: VoiceOver just announced
"${heard}"

Base your decision on THIS announcement. The history below is just context.

## History (context only - do not confuse with current state)
${formattedMemory}
${stuckWarning ? `\n⚠️ ${stuckWarning}\n` : ""}

Think through this step by step:

1. WHAT DID I JUST HEAR? (analyze the NOW announcement above, not history)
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
End with: DECISION: [command]

Examples: DECISION: findNextHeading, DECISION: act, DECISION: press key=Tab`;
}

// =============================================================================
// Goal Statement - Clear and Directional
// =============================================================================

function getGoalStatement(goal: AuditGoal, mode: AuditMode): string {
  const goals: Record<AuditGoal, string> = {
    explore: "Explore the page to understand its structure and identify any accessibility issues",
    checkout: "Find a product, add it to cart, and proceed toward checkout",
    login: "Find and complete the login process",
    form: "Find a form, fill it out, and submit it",
    search: "Find the search feature, perform a search, and verify results appear",
    test_commands: "Systematically test each VoiceOver command",
  };

  // Defense mode: add defense framing to the actual goal
  if (mode === "defense") {
    return `PROVE THIS SITE IS ACCESSIBLE: ${goals[goal]}`;
  }

  return goals[goal];
}

// =============================================================================
// Goal-Specific Thinking Context
// =============================================================================

function getGoalContext(goal: AuditGoal, mode: AuditMode = "audit"): string {
  // Defense mode + checkout: focus on SPECIFIC product from allegation
  if (mode === "defense" && goal === "checkout") {
    return `For checkout (DEFENSE MODE), find and purchase the SPECIFIC product from the allegation.

   **FINDING THE PRODUCT** - you have options:

   Search is often the fastest path if the site has a search function.
   Look for "Search" links or buttons in the navigation area. After activating
   search, type the product name and press Enter.

   Category navigation also works well - following links like "Mac" then
   "MacBook Pro" can get you to the product.

   The key is recognizing when you're making progress toward the product
   versus wandering through navigation menus. If you've cycled through
   Store, Mac, iPad, iPhone menu buttons multiple times, try a different
   approach like findNextLink or Tab.

   **TEXT FIELD WARNING**: If you land on a text field inside a "web dialog",
   it's likely an email popup, not search. Press Escape first.

   **PURCHASE CTAs**: "Add to Cart", "Buy", "Add to Bag" are usually LINKS, not buttons.
   Use findNextLink for shopping actions, findNextButton for page controls.

   **AFTER PAGE TRANSITIONS**: When you hear "[Title] web content", the page loaded.
   Use findNextHeading 2-3 times to enter main content before looking for product actions.

   **BACKTRACKING - DON'T LOSE YOUR POSITION**:
   If you're on a product page (heard product name, config options, price) and then
   findNextLink/Button lands you on something UNRELATED (promo, different product, footer):
   - You overshot! Use findPreviousLink or findPreviousButton to go BACK
   - The "Add to Cart" is probably BETWEEN where you were and where you landed
   - Don't keep going forward - backtrack to the product area

   SUCCESS = Find the SPECIFIC alleged product, add it to cart, call finish_audit.`;
  }

  // Get base context for the goal
  const contexts: Record<AuditGoal, string> = {
    checkout: `For checkout, I need to:
   - Find ANY product (look for product names, prices, "shop", "collection" links)
   - Click on a product to view it
   - Find and click "Add to Cart" or similar
   - Find the cart and proceed to checkout

   If I hear a product name or shopping-related link, I should probably click it.
   If I'm stuck, I should try heading navigation to find product sections.`,

    login: `For login, I need to:
   - Find the login link or button
   - Find the username/email and password fields
   - Enter credentials and submit

   If I hear "login", "sign in", or form fields, I'm on the right track.`,

    form: `For forms, I need to:
   - Find form fields (text inputs, checkboxes, etc.)
   - Fill them out using type_text
   - Find and click the submit button

   If I hear form labels or input fields, I should interact with them.`,

    search: `For search, I need to:
   - Find the search input field
   - Type a search query
   - Submit and verify results appear

   Search is often in the header/navigation area.`,

    explore: `For exploration, I should:
   - Navigate through the page structure using headings
   - Check that interactive elements are properly labeled
   - Note any accessibility issues I encounter

   Use heading navigation to understand page structure efficiently.`,

    test_commands: `For command testing, I should:
   - Systematically test each VoiceOver command
   - Note which commands work and which fail
   - Document any hangs or errors

   Test methodically through all available navigation commands.`,
  };

  const baseContext = contexts[goal] || contexts.explore;

  // Defense mode: add defense framing
  if (mode === "defense") {
    return `${baseContext}

   **DEFENSE MODE**: Every successful action is legal evidence. Document what worked.
   If stuck, try multiple methods (semantic, Tab, next) before declaring failure.`;
  }

  return baseContext;
}

// =============================================================================
// Memory Formatting
// =============================================================================

function formatMemory(memory: MemoryEntry[]): string {
  if (memory.length === 0) {
    return "This is my first action - no history yet.";
  }

  // NO TRUNCATION - agent needs full context to understand field types, labels, etc.
  // The 80-char limit was causing agent to miss "Enter your email address" in announcements
  return memory.map(m => {
    const status = m.changed ? "" : " (no change)";
    return `${m.step}. ${m.action}${status} → "${m.heard}"`;
  }).join("\n");
}

// =============================================================================
// Stuck Detection
// =============================================================================

export function detectStuckPattern(memory: MemoryEntry[]): string | null {
  if (memory.length < 3) return null;

  const last3 = memory.slice(-3);

  // Check for same announcement repeating with DIFFERENT actions (true stuck)
  const firstHeard = last3[0].heard.toLowerCase().slice(0, 50);
  const allSameAnnouncement = last3.every(m =>
    m.heard.toLowerCase().slice(0, 50) === firstHeard
  );
  const differentActions = new Set(last3.map(m => m.action)).size >= 2;

  if (allSameAnnouncement && differentActions) {
    return `STUCK PATTERN: Same announcement after ${last3.length} different actions. This element is a dead end - it won't respond to navigation commands. ESCAPE NOW: Use goBack to return to previous page, OR jumpToTop to reset, OR refreshPage as nuclear option. Don't keep trying commands on this element.`;
  }

  // Check for same announcement repeating with SAME action (loop)
  if (allSameAnnouncement && !differentActions) {
    return `LOOP DETECTED: Repeating the same action and getting the same result. The command "${last3[0].action}" won't produce different results. Try a DIFFERENT command entirely: if using findNext*, try Tab. If using Tab, try next. If nothing works, use goBack or jumpToTop.`;
  }

  // Check for repeated "not found"
  const notFoundCount = last3.filter(m =>
    m.heard.toLowerCase().includes("not found")
  ).length;

  if (notFoundCount >= 2) {
    return `Multiple "not found" responses - semantic navigation is failing. This area has no headings/links/buttons OR they're not properly coded. SWITCH STRATEGY: Use Tab to find focusable elements, or use next to walk linearly. If still stuck, jumpToTop to find main content.`;
  }

  // Check for no changes
  const noChangeCount = last3.filter(m => !m.changed).length;
  if (noChangeCount >= 3) {
    return `Last 3 actions produced no change. Your commands are not moving you forward. If using semantic nav (findNext*), try Tab. If Tab is stuck, try next. If nothing moves you, use goBack or jumpToTop to reset position.`;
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
    "jumpToTop", "jumpToBottom", "refreshPage", "goBack",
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
