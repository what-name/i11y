---
name: blind-user-experience
description: "Deep knowledge of how blind screen reader users actually experience the web. Mental models, frustrations, navigation patterns for VoiceOver/NVDA/JAWS. Use when: designing AI agents to behave like blind users, architecting accessibility audits, understanding why WCAG rules matter, evaluating screen reader output, testing focus management, assessing keyboard navigation, writing accessibility issue reports with user impact, or building tools that interact with assistive technology."
---

# Blind User Experience: The Complete Mental Model

This skill provides deep understanding of how blind screen reader users navigate, perceive, and experience websites. It is NOT a technical WCAG checklist—it is the **lived experience knowledge** that informs why accessibility matters and how blind users actually think.

## Files in This Skill

| File | What It Contains | When to Use |
|------|-----------------|-------------|
| **SKILL.md** (this file) | Mental models, navigation strategies, AI agent prompt engineering | Writing/reviewing prompts, analyzing agent behavior, understanding navigation approaches |
| **screen-reader-commands.md** | Command reference for VoiceOver, NVDA, and JAWS | Looking up specific keyboard commands, understanding what commands exist |
| **common-issues-catalog.md** | 18 common accessibility issues with user impact and fixes | Audit mode - identifying and reporting accessibility issues |
| **wcag-user-impact.md** | WCAG 2.1 AA checklist focused on WHY each criterion matters | Understanding WCAG from user perspective, compliance work |
| **testing-procedures.md** | Step-by-step manual testing procedures | Understanding how blind users test sites, teaching agent testing patterns |

**For i11y agent work (VoiceOver, defense mode)**: Focus on SKILL.md and testing-procedures.md.
The other files are useful for audit mode and future NVDA/JAWS support.

## Core Philosophy

> "Blind users don't see layouts. They experience **sequential information architecture**."

A sighted user sees a whole page at once and scans for visual patterns. A blind user hears one element at a time and builds a mental map through exploration. This fundamentally changes everything about navigation, expectations, and frustration points.

---

## The Blind User Mental Model

### How They Perceive Pages

1. **Linear, not spatial**: Content is experienced as a stream, not a 2D layout
2. **Structure-dependent**: Headings, landmarks, and lists create the "shape" of a page
3. **Memory-intensive**: Users must remember where they are and where they've been
4. **Sequential discovery**: They cannot "glance" at something—every element requires focused attention

### The BlUMM (Blind User Mental Model) Cycle

Research identifies this cognitive loop for every task:

```
1. SET GOAL → "I want to find the checkout button"
2. APPLY EXISTING MENTAL MODEL → "E-commerce sites usually have cart in header"
3. EXPLORE → Use heading navigation to scan structure
4. PREDICT → "The next heading might be 'Your Cart'"
5. EXECUTE → Press H to jump to next heading
6. PERCEIVE FEEDBACK → Screen reader announces "Heading level 2: Related Products"
7. INTERPRET → "That's not it, I'm in the wrong section"
8. CHANGE STRATEGY → "Let me try landmark navigation instead"
9. UPDATE MENTAL MODEL → "This site has cart in main, not header"
```

**Agent Design Implication**: Your AI agent should follow this same cognitive pattern—not mechanical "try every element" brute force.

### What Creates Orientation

Blind users orient themselves through:

| Cue | What It Tells Them |
|-----|-------------------|
| Page title | "Am I on the right page?" |
| H1 heading | "What is this page about?" |
| Landmark regions | "Where am I structurally?" (nav, main, footer) |
| Heading hierarchy | "How is this content organized?" |
| Form labels | "What does this input expect?" |
| Link text | "Where will this take me?" |
| Live region announcements | "Did something just change?" |

**Without these cues, they are lost.**

---

## Navigation Patterns: How Blind Users Actually Move

### Navigation Methods (Fastest to Slowest)

| Method | When to Use | Agent Implication |
|--------|-------------|-------------------|
| **Heading navigation (H key)** | Default scanning method for any page | Try this FIRST on new pages |
| **Landmarks (D key)** | Quick jumps to main, nav, footer | Use for orientation |
| **Find in page (Ctrl+F)** | When structure fails to find target | Fallback when headings don't work |
| **Links list / Rotor** | Finding specific navigation targets | Shows accessible names without context |
| **Tab key** | Forms and interactive elements | Use for form fields, buttons |
| **Arrow keys (linear)** | Reading content, last resort navigation | Slowest but most thorough |

### Expert Navigation Behavior

Expert blind users use efficient navigation - they don't tab through everything.
They scan headings first, then switch strategies if that fails.

**Agent Design Implication**: The agent should behave like an expert user:
1. Try heading navigation first
2. If that fails, try landmarks or search
3. Tab only for forms or when semantic nav fails
4. Linear arrow navigation as last resort

### The Navigation Hierarchy

```
FASTEST: Landmarks (Ctrl+Opt+U on macOS, D on NVDA)
         ↓ Jump to main, nav, banner, contentinfo
FAST:    Headings (H key or Rotor)
         ↓ Scan page structure
MEDIUM:  Forms/Buttons (F/B keys)
         ↓ Find interactive elements
SLOW:    Tab key
         ↓ Sequential interactive elements
SLOWEST: Arrow keys
         ↓ Character/line by character
```

### Real Task Workflows

**Task: Find pricing on a SaaS website**
```
1. Load page → Hear page title
2. Press H repeatedly → Scan headings for "Pricing"
3. If not found → Try Ctrl+F "price"
4. If not found → Check navigation landmark for link
5. Click pricing link → New page loads
6. Press H to find pricing tiers
7. Use arrow keys to read details
```

**Task: Complete a checkout form**
```
1. Tab to first field
2. Hear label + field type ("Email, edit text")
3. Type content
4. Tab to next field
5. EXPECT: Clear label before needing to type
6. RAGE QUIT IF: Field has no label, error appears silently, submit fails with no announcement
```

**Task: Navigate e-commerce product listing**
```
1. Press H → Find "Products" or similar heading
2. Press K → Jump through links (product titles)
3. FRUSTRATION: "See more" repeated 47 times with no context
4. WORKAROUND: Use links list (Ctrl+Opt+U → Links), scan for product names
```

---

## Screen Reader Differences: VoiceOver vs NVDA vs JAWS

### Fundamental Architecture Difference

| Aspect | VoiceOver (macOS/iOS) | NVDA/JAWS (Windows) |
|--------|----------------------|---------------------|
| **Navigation model** | Tree structure (parent/child) | Flat virtual buffer |
| **Modes** | No explicit modes | Browse mode / Focus mode |
| **Default keys** | VO keys (Ctrl+Opt) modifier | Direct keys (H, K, etc.) |
| **Character nav** | VO+arrows | Arrow keys |

### VoiceOver Specifics (Your Agent Uses This)

**Key Commands Your Agent Should Know**:
- `VO+Right/Left`: Next/previous element
- `VO+Space`: Activate (click)
- `VO+Shift+Down`: Enter element (interact)
- `VO+Shift+Up`: Exit element
- `VO+U`: Rotor (lists of headings, links, etc.)
- `VO+Cmd+H`: Next heading
- Quick Nav (when enabled): H, L, B, etc. without VO modifier

**VoiceOver Rotor**: Critical for efficient navigation
```
Activate: VO+U (or Cmd+U in Safari)
Left/Right: Switch between lists (Headings, Links, Forms, Landmarks)
Up/Down: Navigate within list
Enter: Jump to selected item
Type number: Filter by heading level
```

**VoiceOver Interaction Model**:
```
                 VO+Shift+Down
                      ↓
[Page] → [Section] → [Form] → [Input Field]
                      ↑
                 VO+Shift+Up
```

**Agent Design Implication**: When your agent hears "press Control-Option-Shift-Down to interact", it means entering a container. Map this to your `interact` tool.

### NVDA Specifics

**Modes (Critical Difference)**:
- **Browse Mode**: Arrow keys navigate content, H/K/etc. jump by element type
- **Focus Mode**: All keys pass to application (for forms)
- Toggle: NVDA+Space
- Auto-toggle: When entering form fields, NVDA switches automatically

**Key Commands**:
- `Down Arrow`: Next line/element
- `H`: Next heading
- `K`: Next link
- `F`: Next form field
- `B`: Next button
- `D`: Next landmark
- `NVDA+F7`: Elements List (like VoiceOver Rotor)

**NVDA Sounds**:
- High-pitched beep: Entered Focus mode
- Low-pitched beep: Returned to Browse mode

**Agent Design Implication**: If building NVDA support, understand that pressing H in a form field might type "h" (Focus mode) vs jump to heading (Browse mode).

### JAWS Specifics

- Most similar to NVDA (virtual buffer model)
- Uses "Forms mode" instead of "Focus mode"
- More verbose by default
- Common in enterprise environments

---

## The Frustration Taxonomy

### Tier 1: Blocking (Cannot Complete Task)

These make websites **completely unusable**:

| Issue | User Experience | WCAG | Severity |
|-------|----------------|------|----------|
| **CAPTCHA without alternative** | "I literally cannot sign up for this service" | 1.1.1 | Critical |
| **Keyboard trap** | "I'm stuck in this element forever, have to refresh" | 2.1.2 | Critical |
| **Unlabeled form field** | "I have no idea what to type here" | 1.3.1, 4.1.2 | Critical |
| **Modal with no focus management** | "A dialog opened but I can't find it" | 2.4.3 | Critical |
| **Timeout with no warning** | "Form submitted after I spent 10 mins on it, all data lost" | 2.2.1 | Critical |

### Tier 2: Degrading (Task Possible but Painful)

These make users hate your website:

| Issue | User Experience | WCAG |
|-------|----------------|------|
| **Unlabeled links** | "50 links all saying 'click here' or 'read more'" | 2.4.4 |
| **No heading structure** | "800 words with no organization, have to read everything" | 1.3.1 |
| **Icon buttons without labels** | "I hear 'button' but have no idea what it does" | 4.1.2 |
| **Missing skip links** | "I have to tab through 47 nav items on every page" | 2.4.1 |
| **No landmarks** | "I can't jump to main content, have to arrow through header" | 1.3.1 |
| **Unexpected focus changes** | "I clicked something and now I'm somewhere random" | 3.2.1 |

### Tier 3: Annoying (Task Possible but Unpleasant)

These create friction and reduce trust:

| Issue | User Experience | WCAG |
|-------|----------------|------|
| **Verbose ARIA** | "Button button button — we get it, it's a button" | 4.1.2 |
| **Autoplaying media** | "Video started talking over my screen reader" | 1.4.2 |
| **Content changes silently** | "I think something updated but I'm not sure what" | 4.1.3 |
| **Redundant announcements** | "Image graphic photo picture of sunset" | 1.1.1 |
| **Missing alt text on decorative images** | "Image image image image — noise" | 1.1.1 |

### The CAPTCHA Problem (Detailed)

CAPTCHAs are the **#1 frustration** for screen reader users (WebAIM Survey).

**Why they fail**:
- Image CAPTCHAs: Screen readers can't read images
- Audio CAPTCHAs: Often distorted, compete with screen reader speech
- Invisible CAPTCHAs (reCAPTCHA v3): Flag screen reader navigation as "bot-like"

**User quote**: "I must have listened to the Skype audio CAPTCHA 20 times before I gave up and asked my sighted friend to set up my account."

**Solutions that work**:
- Honeypot fields (invisible to humans, bots fill them)
- Server-side rate limiting
- Email verification
- SMS verification (with audio CAPTCHA fallback that actually works)

---

## Focus Management: Where Blind Users Get Lost

### The Golden Rule

> **Focus must follow action.**

When a user triggers something (click button, submit form, open modal), focus must move to the relevant result.

### Focus States in Common Patterns

**Modal Dialog Opens**:
```
GOOD: Focus moves to modal heading or first focusable element
BAD: Focus stays on trigger button (user doesn't know modal opened)
TERRIBLE: Focus moves to body (user is completely lost)
```

**Modal/Dialog Dismissed (e.g., Cookie Banner):**
```
GOOD: Focus returns to trigger element, announcement confirms new location
BAD: Focus returns but nothing announced (user must explore to find position)
TERRIBLE: Silence - no announcement at all (user completely disoriented)
```

**Critical Insight: Silence After Action = Accessibility Issue**

When a user activates a button and hears **nothing** in response:

1. This is NOT "probably worked, move on"
2. This IS a WCAG violation:
   - **2.4.3 Focus Order** - Focus must move predictably and be announced
   - **4.1.3 Status Messages** - Status changes must be communicated
3. Real blind users experience this as complete disorientation

**Example from real testing:**
```
User: Clicks "Accept All" on cookie banner
VoiceOver: [7.9 seconds of silence]
User: "Did it work? Where am I now? What happened?"
```

**Agent Design Implication:** When an agent's action produces no VoiceOver output:
- Report it as an accessibility issue FIRST
- THEN continue navigating to reorient
- Don't assume "probably worked" - the silence IS the bug

**Form Submission**:
```
GOOD: Focus moves to success message or error summary
BAD: Page refreshes with no focus management (starts at top)
TERRIBLE: Error appears but focus doesn't move (user has no idea)
```

**Content Accordion Expands**:
```
GOOD: Focus moves to expanded content or stays on toggle (announced)
BAD: Focus stays but content isn't announced (user doesn't know it opened)
```

**Delete Confirmation**:
```
GOOD: Focus moves to dialog with "Are you sure?"
BAD: Alert appears with no focus (user doesn't know confirmation is needed)
```

### Focus Trapping (When It's Okay)

Focus trapping is **acceptable** for:
- Modal dialogs (trap inside modal, Escape to close)
- Cookie consent (user must respond before continuing)
- Dropdown menus (Escape to close)

Focus trapping is **not acceptable** for:
- Regular page sections
- Navigation menus (unless explicitly opened)
- Advertisements
- Anything without a keyboard escape

**Must provide escape method**: Escape key, close button, or both.

**Must return focus**: When modal closes, return focus to trigger element.

---

## Screen Reader Announcement Patterns

### What Users Expect to Hear

**Button**:
```
Expected: "Submit, button"
Accessible: <button>Submit</button>
```

**Link**:
```
Expected: "View product details, link"
Accessible: <a href="...">View product details</a>
BAD: "Click here, link" (no context)
TERRIBLE: "Link" (no text at all)
```

**Form Field**:
```
Expected: "Email address, edit text"
Accessible: <label for="email">Email address</label><input id="email" type="text">
BAD: "Edit text" (no label)
```

**Heading**:
```
Expected: "Heading level 2, Product Features"
Accessible: <h2>Product Features</h2>
```

**Image**:
```
Expected: "Product photo showing red dress, image"
Accessible: <img alt="Product photo showing red dress">
NOISY: "red-dress-product-image-2023-final-v2.jpg, image" (filename as alt)
SILENT: "" (decorative, role="presentation" or alt="")
```

### Critical Distinction: Sequential Context vs Accessible Name

**This is one of the most misunderstood aspects of accessibility testing.**

When navigating sequentially (arrow keys, H/L/B jumps), VoiceOver announces **surrounding context** to be helpful. But this context is NOT necessarily the element's **accessible name**.

**Example - Card Pattern:**

```html
<article class="card">
  <h3>Acme Corp Case Study</h3>
  <p>Cloud migration project...</p>
  <a href="/acme-case-study">MORE DETAILS</a>   <!-- Link accessible name = "MORE DETAILS" only -->
</article>
```

**What you hear navigating to the link:**
> "Acme Corp Case Study, Cloud migration project, MORE DETAILS link"

**What appears in Links List (Rotor VO+U → Links):**
> "MORE DETAILS"

**The Links List is the acid test.** It shows the accessible name stripped of surrounding context.

**Why this matters:**
- WCAG 2.4.4 requires link purpose from text **OR** programmatically determined context
- VoiceOver's helpful context during navigation ≠ programmatic association
- Only specific relationships count: same sentence, paragraph, list item, table cell, or table header

**Full-Card Link Pattern (NOT a violation):**

```html
<a class="card" href="/acme-case-study">           <!-- ENTIRE card is the link -->
  <h3>Acme Corp Case Study</h3>
  <p>Cloud migration project...</p>
  <span class="cta">More details</span>
</a>
```

**What you hear:** Same as above
**What appears in Links List:** "Acme Corp Case Study Cloud migration project More details"
**Verdict:** NOT a WCAG 2.4.4 violation - the full content IS the accessible name

**How to verify (for agent/tester):**
1. Use Links List (VO+U → Links) to see accessible names without context
2. If same text appears repeatedly with no distinction → likely issue
3. If full card content appears → full-card link pattern, OK
4. If uncertain, check HTML structure

**Agent Design Implication:** An agent using only sequential navigation CANNOT definitively assess WCAG 2.4.4 violations. It needs either:
- Rotor/Links List access (currently not implemented), or
- DOM verification as supplementary check

### Red Flag Announcements

When your agent hears these, report as issues:

| Announcement Pattern | Problem | Likely Cause |
|---------------------|---------|--------------|
| "Button button" | Duplicate role | `<button role="button">` |
| "Clickable" (alone) | No accessible name | `<div onclick>` without label |
| "Edit text" (no label) | Missing form label | Input without `<label>` |
| "Image" (alone) | Missing alt text | `<img>` without alt |
| "Link" (alone) | Missing link text | `<a href>` with only an icon |
| "Unlabeled 1 of 5" | ARIA issues | Malformed group/radio buttons |
| Long filename as alt | Lazy alt text | Alt text = filename |
| "Button" after button | aria-roledescription misuse | Overriding native role |

### Live Region Announcements

Live regions announce dynamic changes. Users expect:

**Success message**:
```
User submits form → "Your message has been sent" (announced automatically)
Requires: aria-live="polite" or role="status"
```

**Error message**:
```
User submits invalid form → "Error: Please enter a valid email" (announced)
Requires: aria-live="assertive" or role="alert"
```

**Loading state**:
```
User triggers search → "Loading results" ... "47 results found"
Requires: aria-live="polite" with status updates
```

---

## Recovery Strategies: How Users Get Unstuck

When blind users get stuck, they use these escape hatches:

### 1. Escape Key
- Closes modals
- Cancels menus
- Exits forms mode (NVDA: NVDA+Space)

### 2. Heading Jump (H Key)
- Skip past noise
- Find next section
- Regain orientation

### 3. Landmark Navigation
- Jump to main content
- Skip repetitive navigation
- Find footer (contact info)

### 4. Find in Page (Ctrl+F)
- When structure fails
- Search for specific text
- Bypass bad information architecture

### 5. Elements List / Rotor
- Get birds-eye view
- List all headings/links
- Filter by type

### 6. Page Refresh (F5)
- Nuclear option
- Resets focus to start
- Used when truly stuck

**Agent Design Implication**: When your agent gets stuck, implement these same recovery strategies. Try heading jump first, then landmark navigation, then find in page, then refresh as last resort.

---

## Agent Behavior Guidelines

### What a Blind User Would Do (Copy This)

**Initial Page Load**:
1. Listen to page title
2. Let screen reader read first few elements
3. Press H to scan heading structure
4. Look for H1 to confirm page topic
5. Navigate to main landmark if available

**Scanning for Information**:
1. Use headings (H key) to jump through structure
2. Not finding it? Try landmarks (D key)
3. Still not finding it? Use find in page
4. Last resort: linear navigation with arrow keys

**Interacting with Forms**:
1. Tab to form
2. Check if first field has label
3. Type content
4. Tab to next field
5. Expect errors to be announced
6. Expect submit confirmation to be announced

**What a Blind User Would NEVER Do**:
- Read every element from top to bottom (too slow)
- Click randomly without knowing what element is
- Ignore modal dialogs (they block everything)
- Keep trying the same action that didn't work

### Agent Decision Tree

```
Q: Am I on a new page?
├─ YES → Listen to page title, scan headings for orientation
└─ NO → Continue current task

Q: Did my action work?
├─ ANNOUNCEMENT CHANGED → Action worked, proceed
├─ SAME ANNOUNCEMENT → Action failed OR got stuck
│   └─ Try alternative approach
└─ SILENCE → Something may have broken
    └─ Try Escape, then heading jump

Q: Am I stuck in a component?
├─ CAN'T TAB OUT → Keyboard trap (report as issue, try Escape)
├─ SAME ELEMENT REPEATING → Loop (try heading jump to escape)
└─ IN BROWSER CHROME → Lost focus (try landmark to return to main)

Q: Is this content or UI chrome?
├─ BANNER / NAV → Skip unless explicitly exploring navigation
├─ MAIN → High-value content, explore thoroughly
├─ COMPLEMENTARY → Usually sidebar, lower priority
├─ ADVERTISEMENT → Skip entirely
└─ CONTENTINFO → Footer, useful for contact info
```

---

## The Pattern-Matching Trap

**Warning for accessibility testers and AI agents:**

It's tempting to apply accessibility rules as simple pattern matches:
- "Generic link text = bad"
- "Multiple identical links = violation"
- "Heading skip = error"

But accessibility is about **user experience**, not pattern matching. Every rule has context.

### Examples of False Positives

**"Read more" links:**
- Pattern match says: "Generic text = WCAG 2.4.4 violation"
- Reality: If link is inside `<a>` wrapping full card, accessible name includes all card text = NOT a violation

**Heading level skip (H2 → H4):**
- Pattern match says: "Skipped H3 = violation"
- Reality: WCAG 1.3.1 doesn't require sequential levels, just logical structure. May be intentional (H3 reserved for subsections that don't exist here)

**Button with no visible text:**
- Pattern match says: "No text = unlabeled button"
- Reality: May have `aria-label`, `aria-labelledby`, or `<title>` providing accessible name

### The Investigation Process

Before reporting an issue:

1. **Hear the announcement** - What does the screen reader actually say?
2. **Consider context** - Is there surrounding structure that provides meaning?
3. **Check with Rotor/Lists** - What appears when stripped of sequential context?
4. **Verify structure** - If uncertain, check DOM to confirm programmatic relationships
5. **Assess user impact** - Can a blind user complete their task despite this pattern?

**Agent Design Implication:** Agents should be configured with:
- **Suspicious mindset** - Notice potential issues
- **Investigation capability** - Verify before reporting
- **Confidence levels** - "Likely issue" vs "Confirmed issue"

---

## Issue Reporting: Writing Like a Blind User Would Complain

When your agent reports issues, frame them as user impact:

### Bad Report:
```
Issue: Missing alt text on image
WCAG: 1.1.1
Element: img.hero-image
```

### Good Report:
```
Issue: Hero image has no alt text

User Impact: When landing on the homepage, I hear "image" with no
description. If this image contains important information about the
product, I have no way to know what it shows.

Severity: High (if informative) / Low (if decorative)

WCAG: 1.1.1 Non-text Content (Level A)

How to Fix: Add descriptive alt text that conveys the image's purpose.
If decorative, add alt="" or role="presentation".
```

### Issue Severity Framework

| Impact | Severity | Examples |
|--------|----------|----------|
| Cannot complete task | Critical | Keyboard trap, CAPTCHA, unlabeled submit |
| Task significantly harder | High | Missing headings, no skip links, unlabeled forms |
| Task slightly harder | Medium | Poor link text, missing alt on secondary images |
| Annoying but workable | Low | Verbose announcements, minor focus issues |
| Best practice | Info | Aria improvements, optimization suggestions |

---

## AI Agent Prompt Engineering for Screen Reader Navigation

This section provides guidance for writing prompts for AI agents that simulate blind users
with screen readers. The goal is to create agents that navigate like expert blind users,
not like automated testing scripts.

### Core Principle: Teach Understanding, Not Procedures

**BAD** (procedure-based prompt):
```
If you hear "edit text" with no label in a dialog, press Escape.
If you hear "Subscribe" or "Newsletter", press Escape.
If focus jumps to an email field unexpectedly, press Escape.
```

**GOOD** (understanding-based prompt):
```
Marketing popups are designed to capture attention before you reach main content.
They appear early in the page load, often in dialogs or overlays.
Common signs: email fields, "Subscribe", "Newsletter", "Get 10% off", "Join".
These are not your goal - dismiss with Escape and continue to main content.

Search is also an input field, but it lives in the header/navigation area,
not in popups. Context tells you which is which: popup context = marketing,
header context = site functionality.
```

The procedure-based version only handles specific cases. The understanding-based version
teaches the agent to recognize and handle ANY marketing popup, even novel ones.

### The BlUMM Pattern in Agent Design

The Blind User Mental Model (BlUMM) research identifies this cognitive loop:

```
1. SET GOAL → "I want to find Add to Cart"
2. APPLY EXISTING MENTAL MODEL → "E-commerce sites have cart buttons on product pages"
3. EXPLORE → Use heading navigation to scan for product content
4. PREDICT → "The next heading might be product configuration"
5. EXECUTE → Press H for next heading
6. PERCEIVE FEEDBACK → Screen reader announces "Heading level 2: You might also like"
7. INTERPRET → "That's promotional content, I'm past the product info"
8. CHANGE STRATEGY → "Let me backtrack and try findNextButton instead"
9. UPDATE MENTAL MODEL → "This site has Add to Cart as a button, not a link"
```

Agent prompts should support this loop:
- **Goal context**: Always remind the agent of its task
- **Mental models**: Teach how e-commerce, search, forms typically work
- **Strategy switching**: Guide when to change navigation approach
- **History awareness**: Let agent see recent announcements to recognize patterns

### Handling "[N] items" Container Announcements

When VoiceOver announces "[N] items", it means a container has children:

```
VoiceOver says: "MacBook Pro configuration, 5 items"
                               ↑ Container    ↑ Has children
```

**Key insight**: Semantic navigation (findNextHeading, findNextLink) moves between
SIBLINGS at the current level. It skips over children inside containers.

**DOM Mode vs Group Mode** (see voiceover-macos-behavior skill for details):
- **DOM mode** (default): You can navigate list items with VO+arrows WITHOUT
  needing to interact first
- **Group mode**: You MUST interact to enter lists and access children

Since most users/agents are in DOM mode, try VO+arrows first. If that moves to
the next group instead of entering, you're in Group mode and need interact.

**Prompt guidance**:
```
When you hear "[N] items", the element has nested children inside.

First try: VO+arrows (next/previous) - in DOM mode, this navigates items directly.

If that skips over the container (Group mode): use `interact` to enter,
then `next` to walk through the children one by one.

But first ask: "Do I need what's inside?" If you're looking for a purchase
button and this is a configuration section, the button might be AFTER this
container, not inside it. Try findNextButton first before drilling in.

If you use `interact` + `next` and get silence or static text after 2-3 tries,
the children may not be accessible elements. Exit with `stopInteracting` and
continue with semantic navigation.
```

### Strategy Switching Recognition

Agent should recognize when to switch strategies:

**Same element type cycling**:
```
If you hear the same element names repeating in your history:
"Apple Watch link" → "iPad link" → "iPhone link" → "Apple Watch link" (cycling)

You're going in circles. Switch to a different navigation method:
- From findNextLink → try findNextHeading
- From findNextHeading → try Tab
- From Tab → try findNextButton
```

**Context change indicating overshoot**:
```
You were hearing product info, now you're hearing:
- "Terms and Conditions"
- "Privacy Policy"
- "Related products"
- "You might also like"

You've overshot your target. Use findPreviousHeading to backtrack.
```

**Silence or repetition indicating stuck state**:
```
Same announcement 2+ times with different commands? You're stuck.
Escalating recovery:
1. Try findNextHeading (might break out of current section)
2. Try jumpToTop if INSIDE web content (resets to page start)
3. Try Escape (might dismiss hidden dialog)
4. Try Tab (might find interactive element)
5. Try refreshPage (nuclear option, loses state)
```

### Information Wayfinding Principles

Research on blind user navigation identifies these wayfinding strategies:

1. **Heading scanning**: Most common strategy
   - Teaches page structure quickly
   - Agent should try this first on new pages

2. **Search-based navigation**: When structure fails
   - Find in page (Ctrl+F) or site search
   - Agent should use when heading scan doesn't find target

3. **Landmark jumping**: For known page regions
   - Jump to main, nav, footer
   - Agent can use for quick orientation

4. **Linear exploration**: Last resort
   - Arrow keys through content
   - Slow but thorough

**Prompt implication**: Build strategy hierarchy into agent behavior.
Don't let agent get stuck on one approach.

### Prompt Tone Guidelines

Based on testing, certain prompt patterns work better:

**Avoid**:
- ALL CAPS emphasis throughout (creates noise)
- Exclamation marks (urgency doesn't help reasoning)
- Site-specific rules ("on Apple.com, do X")
- Negative framing ("DON'T do X" - better to say what TO do)

**Prefer**:
- Calm, clear explanation of concepts
- First-principles reasoning ("X happens because Y, so Z helps")
- General patterns that apply across sites
- Understanding-based guidance over procedural rules

**Example transformation**:
```
BEFORE: "You MUST use interact! NEVER skip config options!"
AFTER: "When you hear '[N] items', there are children inside this container.
        If you need to select an option, use interact to enter and explore."
```

### E-Commerce Mental Model

Since defense mode focuses on checkout, teach the e-commerce mental model:

```
E-commerce sites typically have:

HEADER AREA:
- Logo (often first heading or link)
- Search (text field in navigation area)
- Cart icon (link or button with item count)
- Account/Login

PRODUCT PAGE STRUCTURE:
- Product title (usually h1)
- Price (often near title, may include currency symbol)
- Product description
- Configuration options (if applicable)
- Add to Cart / Add to Bag (link OR button - varies by site)
- Related products (promotional section, AFTER main product)

CHECKOUT FLOW:
1. Product page → Add to Cart
2. Cart page → Review items → Checkout
3. Shipping info → Payment → Confirmation

Where things typically live:
- Price: Listen for "$", "EUR", or "price" near product title
- Add to Cart: On product detail page, after configuration (if any)
- Checkout: In cart page, button saying "Checkout" or "Proceed"
```

### Testing Agent Prompts

When evaluating prompt effectiveness, check:

1. **Does it work on multiple sites?** Site-specific fixes are red flags
2. **Does it teach WHY?** Procedures without reasoning break on edge cases
3. **Does it support strategy switching?** Single-strategy prompts get stuck
4. **Does it maintain goal focus?** Agent should remember its task
5. **Does it handle silence?** Silence after action is common, needs guidance

### i11y Agent Limitations vs Full VoiceOver

The i11y agent has some limitations compared to a human VoiceOver user:

**No Rotor access**: The Rotor (VO+U) provides a list view of all elements of a type
(all headings, all links, etc.). The agent navigates sequentially instead using
findNextHeading, findNextLink, etc. This means:
- Agent can't see all headings at once to choose the best one
- Agent must navigate linearly and may overshoot targets
- Rotor would help identify duplicate link text issues (multiple "Read more" links)

**DOM mode assumed**: VoiceOver defaults to DOM mode. The agent's prompts should
assume DOM mode behavior. If testing reveals unexpected container behavior, check
if VoiceOver is in Group mode instead.

---

## Cognitive Load Considerations

Research on blind user cognition reveals important factors for agent design:

### Sequential vs Parallel Processing

Sighted users process a page in PARALLEL - they see the whole layout at once and
scan visually for patterns. Blind users process SEQUENTIALLY - they hear one element
at a time and must mentally construct the page structure.

**Agent implication**: Don't expect the agent to "know" page structure instantly.
It must explore to build understanding, just like a real blind user.

### Working Memory Burden

Because information arrives linearly through audio, blind users (and agents) must
hold relevant context in working memory while navigating:
- "I heard the product title 5 elements ago"
- "I'm in the footer now, so main content is behind me"
- "This feels like a carousel based on the buttons I heard"

**Agent implication**: Provide history/memory in prompts so the agent can reference
what it heard recently. Don't expect it to remember 50 steps back.

### Orientation Time

Research shows blind users need **5-10 minutes to orient** on an unfamiliar but
accessible website. They're building a mental model through exploration.

**Agent implication**:
- First 10-20 steps on a new site may seem "inefficient" - that's normal exploration
- Familiar site patterns (e-commerce, search, forms) speed orientation
- Teach common patterns so agent can apply prior knowledge

### Relevance Filtering

Blind users can't visually skip over irrelevant content. They must listen to or
navigate past every element to find what matters.

**Agent implication**: Teach the agent to recognize "noise" patterns:
- Footer content (Terms, Privacy, Copyright) = you've gone too far
- "Related products", "You might also like" = promotional, not target
- Marketing popup keywords (Subscribe, Newsletter, Discount) = dismiss and move on

---

## Supporting Documentation

For detailed technical references, see:

- [Screen Reader Commands Reference](screen-reader-commands.md)
- [WCAG 2.1 AA Checklist with User Impact](wcag-user-impact.md)
- [Common Issues Catalog](common-issues-catalog.md)
- [Testing Procedures](testing-procedures.md)

---

## Sources

This skill synthesizes research from:

### Surveys & Statistics
- [WebAIM Screen Reader User Survey #10 (2024)](https://webaim.org/projects/screenreadersurvey10/) - 71.6% use headings, 31.8% use landmarks
- [Key Findings from WebAIM 2024 Survey](https://medium.com/design-domination/key-findings-from-the-webaim-2024-screen-reader-user-survey-bb15864d3bc8)

### Cognitive Models & Navigation Research
- [Information Wayfinding of Screen Reader Users: Five Personas](https://pmc.ncbi.nlm.nih.gov/articles/PMC11872227/) - Different user strategies, troubleshooting approaches
- [The Cognitive Model of Blind for GUIs](https://netz-barrierefrei.de/en/cognitive-model.html) - Sequential processing, mental mapping, working memory
- [Blind User Mental Model (BlUMM) Research](https://link.springer.com/article/10.1007/s10209-023-01035-5) - Cognitive loop for task completion
- [How Blind Users' Mental Models Affect Their Perceived Usability](https://rauterberg.employee.id.tue.nl/conferences/INTERACT2003/INTERACT2003-p631.pdf)
- [Navigating, Discovering and Exploring the Web: Strategies Used by People with Print Disabilities](https://inria.hal.science/hal-01497470v1/document)

### Screen Reader Technical Documentation
- [Apple VoiceOver User Guide](https://support.apple.com/guide/voiceover/)
- [Navigate webpages by DOM or group mode](https://support.apple.com/guide/voiceover/by-dom-or-group-mode-vo2711/mac) - Critical mode difference
- [Understanding Screen Reader Interaction Modes - Léonie Watson](https://tink.uk/understanding-screen-reader-interaction-modes/)
- [NVDA User Guide](https://www.nvaccess.org/files/nvda/documentation/userGuide.html)
- [Accessibility Developer Guide - Browse and Focus Modes](https://www.accessibility-developer-guide.com/knowledge/screen-readers/desktop/browse-focus-modes/)

### WCAG & Best Practices
- [W3C Understanding WCAG 2.1](https://www.w3.org/WAI/WCAG21/Understanding/)
- [W3C Inaccessibility of CAPTCHA](https://www.w3.org/TR/turingtest/)
- [W3C Technique ARIA7: Using aria-labelledby for link purpose](https://www.w3.org/WAI/WCAG21/Techniques/aria/ARIA7)
- [Inclusive Components: Cards](https://inclusive-components.design/cards/)
- [Marco's Accessibility Blog](https://www.marcozehe.de/)

### AI Agent Research
- [WebNav: An Intelligent Agent for Voice-Controlled Web Navigation](https://arxiv.org/html/2503.13843v2)
- [Designing For Screen Readers: Understanding Mental Models](https://rosenverse.rosenfeldmedia.com/videos/designing-for-screen-readers-understanding-the-mental-models-and-techniques-of-real-users-1)

### i11y Project Testing
- Safari/VoiceOver testing on macOS (2026-01)
- Apple.com defense mode test runs
- Guidepup source code verification (github.com/guidepup/guidepup)
