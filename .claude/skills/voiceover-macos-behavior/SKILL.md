---
name: voiceover-macos-behavior
description: |
  Technical understanding of VoiceOver macOS accessibility tree hierarchy and
  context-dependent command behavior. Use when: (1) debugging agent navigation
  issues, (2) understanding why VoiceOver commands behave differently in different
  contexts, (3) agent gets stuck in browser chrome/toolbar, (4) writing or reviewing
  prompts that involve VoiceOver navigation commands, (5) analyzing agent test runs
  where focus escapes web content.
author: Claude Code (extracted from i11y debugging sessions and research)
version: 2.0.0
date: 2026-01-20
---

# VoiceOver macOS Technical Behavior

Deep technical understanding of how VoiceOver's accessibility tree works, particularly
the browser window hierarchy and how commands behave differently depending on context.
This knowledge is essential for writing AI agent prompts that navigate with VoiceOver.

## Table of Contents

1. [The Accessibility Tree Model](#the-accessibility-tree-model)
2. [The Browser Window Hierarchy](#the-browser-window-hierarchy)
3. [VoiceOver Command Model](#voiceover-command-model)
4. [DOM Mode vs Group Mode](#dom-mode-vs-group-mode)
5. [Guidepup Command Mappings](#guidepup-command-mappings)
6. [Context-Dependent Command Behavior](#context-dependent-command-behavior)
7. [Common Stuck Patterns and Escapes](#common-stuck-patterns-and-escapes)
8. [Announcement Patterns](#announcement-patterns)
9. [Focus Management](#focus-management)
10. [Agent-Specific Considerations](#agent-specific-considerations)
11. [Debugging Methodology](#debugging-methodology)

---

## The Accessibility Tree Model

### What Is the Accessibility Tree?

The accessibility tree is a hierarchical construct that represents the accessible elements
of an application. It's separate from (but derived from) the DOM in web contexts. Each
node in the tree contains:

- **Accessible Name**: What the element is called (announced by screen reader)
- **Role**: What type of element it is (button, link, heading, etc.)
- **State**: Current status (expanded, checked, selected, etc.)
- **Properties**: Additional information (required, invalid, etc.)
- **Children**: Nested elements within this container

### How VoiceOver Reads the Tree

VoiceOver presents the accessibility tree as a navigable structure:

```
Application Window
├── Child 1
│   ├── Grandchild 1a
│   └── Grandchild 1b
├── Child 2
│   └── Grandchild 2a
└── Child 3
```

**Navigation is either:**
- **Horizontal** (siblings): `next`/`previous` moves between Child 1, Child 2, Child 3
- **Vertical** (parent/child): `interact` enters a container, `stopInteracting` exits

This is fundamentally different from sighted navigation where you scan 2D space.

### The Accessibility API Layer

On macOS, VoiceOver communicates with apps through the NSAccessibility API:

1. **Informational Properties**: Read by VoiceOver to announce elements
2. **Action Methods**: Called when user activates elements (click, press)
3. **Notifications**: Sent when content changes (focus moved, value changed)

For web content, the browser translates DOM + ARIA into native accessibility objects.
Safari has the best VoiceOver compatibility because Apple builds both.

---

## The Browser Window Hierarchy

When VoiceOver interacts with a web browser, the accessibility tree has this structure:

```
Browser Window (application window)
├── toolbar (browser UI - SIBLING to web content)
│   ├── Go Back button
│   ├── Go Forward button
│   ├── Reload Page button
│   ├── Address and Search field
│   ├── Share button
│   └── ... (other browser controls)
└── [Site name] web content (the actual webpage - SIBLING to toolbar)
    ├── banner (header)
    │   ├── navigation
    │   │   └── links...
    │   └── ...
    ├── main
    │   ├── heading level 1
    │   ├── content...
    │   └── ...
    └── contentinfo (footer)
```

### Critical Insight: Siblings, Not Parent/Child

**The `toolbar` and `web content` are SIBLINGS at the browser window level.**

This means:
- They are side by side, not nested
- `next` from toolbar goes to web content (horizontal movement)
- `interact` on toolbar enters the toolbar (vertical, INTO the toolbar)
- `stopInteracting` from inside toolbar exits to browser window level, NOT to web content

Understanding this sibling relationship is essential for escaping browser chrome.

### Web Content Container vs. Web Content Elements

The "web content" container is itself an element:
- It has an accessible name: "[Page title] - [Site name] web content"
- It's a container that holds all page elements
- You can be "on" the container (at the container level) or "inside" it (on actual elements)

When VoiceOver announces "web content", you're at the container boundary.

---

## VoiceOver Command Model

### The VO Key (Modifier)

VoiceOver uses a modifier key called "VO" which is:
- Default: Control + Option (held together)
- Optional: Caps Lock (can be configured in VoiceOver settings)

All VoiceOver-specific commands use this modifier.

### Navigation Axes

VoiceOver has two navigation axes:

**1. Horizontal (Sibling Navigation)**
- `VO+Right` (next): Move to next sibling
- `VO+Left` (previous): Move to previous sibling
- Quick Nav equivalents: Right/Left arrows (when Quick Nav enabled)

**2. Vertical (Container Navigation)**
- `VO+Shift+Down` (interact): Enter container, move to first child
- `VO+Shift+Up` (stopInteracting): Exit container, move to parent

### Semantic Navigation (Quick Nav)

With Quick Nav enabled (toggle: Left+Right arrows), single keys jump by element type:

| Key | Element Type |
|-----|--------------|
| H | Heading |
| L | Link |
| B | Button |
| F | Form field |
| T | Table |
| G | Graphic (image) |
| 1-6 | Heading level 1-6 |

These commands:
- Scan ALL elements of that type in the web content
- Wrap around (after last, goes to first)
- Are contextual to the current container level

### The Rotor (VO+U)

The Rotor is a meta-navigation interface:
1. Open with `VO+U`
2. Left/Right arrows switch between categories (Headings, Links, Landmarks, etc.)
3. Up/Down arrows navigate within the selected category
4. Enter jumps to selected element
5. Escape closes without jumping

The Rotor shows ALL elements of a type in a list, stripped of surrounding context.
This is critical for understanding accessible names vs. sequential context.

### Activation

- `VO+Space` (act): Activates the current element (click, press, follow link)
- Enter: Also activates in many contexts

---

## DOM Mode vs Group Mode

**This is a critical distinction from Apple's official documentation that affects how
lists and containers work.**

VoiceOver provides two modes for navigating webpages. The mode you're in changes
how `[N] items` containers behave.

### DOM Mode (Default)

In DOM mode, you navigate left/right in the order set by the webpage's author.

**Key behavior**: If a webpage contains lists, you can navigate list items using
`VO+arrows` WITHOUT needing to interact first.

```
Hear: "list, 5 items"
Action: VO+Right Arrow
Result: Moves to first list item directly (no interact needed)
```

### Group Mode

In Group mode, you navigate in any direction, moving between groups of related items.

**Key behavior**: If a webpage contains lists, you MUST interact to navigate the items.

```
Hear: "list, 5 items"
Action: VO+Right Arrow
Result: Moves to next GROUP (skips list contents)
Action: VO+Shift+Down (interact)
Result: NOW enters the list, can navigate items
```

### Which Mode is Active?

Check or change the mode in VoiceOver Utility:
1. Open VoiceOver Utility (VO+Fn+F8)
2. Click Web category
3. Click Navigation tab
4. See "DOM order" or "Grouping items" selection

You can also toggle on the fly:
- Press VO+H+H to open Commands menu
- Type "dom" to filter
- Select "Toggle Web Navigation DOM or Group"

### Agent Implication

The i11y agent should assume **DOM mode** (the default). This means:
- When you hear "[N] items", you can try VO+arrows to navigate directly
- If that doesn't work (you're in Group mode), then use interact
- The current prompts' guidance to "use interact to enter" is a SAFE approach
  that works in both modes, but may be unnecessary in DOM mode

---

## Guidepup Command Mappings

**The i11y agent uses Guidepup to control VoiceOver. These are the exact keyboard
commands Guidepup sends for each method (verified from Guidepup source code).**

### Navigation Commands

| Guidepup Method | VoiceOver Command | Keyboard Shortcut |
|-----------------|-------------------|-------------------|
| `next()` | Move to next | `VO+Right Arrow` (Ctrl+Opt+Right) |
| `previous()` | Move to previous | `VO+Left Arrow` (Ctrl+Opt+Left) |
| `interact()` | Interact with item | `VO+Shift+Down Arrow` |
| `stopInteracting()` | Stop interacting | `VO+Shift+Up Arrow` |
| `act()` | Perform default action | `VO+Space` |

### Semantic Navigation Commands

| Guidepup Method | VoiceOver Command | Keyboard Shortcut |
|-----------------|-------------------|-------------------|
| `findNextHeading()` | Next heading | `VO+Command+H` |
| `findPreviousHeading()` | Previous heading | `VO+Command+Shift+H` |
| `findNextLink()` | Next link | `VO+Command+L` |
| `findPreviousLink()` | Previous link | `VO+Command+Shift+L` |
| `findNextButton()` | Next button | `VO+Command+J` (form control) |
| `findNextControl()` | Next form control | `VO+Command+J` |

### Position Commands (IMPORTANT - Different Variants!)

| Guidepup Method | VoiceOver Command | Keyboard Shortcut | Effect |
|-----------------|-------------------|-------------------|--------|
| `moveToVisibleAreaTop` | Top of visible area | `VO+Home` | SAFE - stays in current area |
| `moveToAreaTop` | Top of area (with scroll) | `VO+Shift+Home` | SAFE - scrolls if needed |
| `moveToFirst` | Top of window | `VO+Command+Home` | DANGEROUS - can reach toolbar |

**The i11y agent's `jumpToTop` uses `VO+Home` (moveToVisibleAreaTop), which
navigates to "top of current area" - this is SAFE within web content.**

### Other Useful Commands

| Guidepup Method | Purpose | Keyboard Shortcut |
|-----------------|---------|-------------------|
| `toggleDomOrGroupMode` | Switch navigation mode | Commander command |
| `openRotor` | Open element rotor | `VO+U` |
| `escape` | Dismiss/close | `Escape` |

---

## Context-Dependent Command Behavior

**The same command can have completely different effects depending on WHERE
in the tree you are when you execute it.**

This is the most important concept for writing agent prompts.

### jumpToTop (VO+Home)

According to Apple docs, VO+Home "navigates to the top of current area, scrolling if needed."

| Current Location | jumpToTop Goes To | Result |
|------------------|-------------------|--------|
| Inside web content (on heading, link, button, etc.) | Top of web content | First element in page - SAFE |
| At web content container level | Top of current area | Usually stays in web content - SAFE |
| Inside a modal dialog | Top of dialog | First element in dialog |

**Note**: VO+Command+Home (different command) goes to "top/start of window" which COULD
reach browser toolbar. The i11y agent uses VO+Home (jumpToTop), which should stay within
the current area.

**Observed behavior**: In some cases during testing, jumpToTop from certain positions
has landed on browser toolbar. This may be due to:
- VoiceOver grouping settings (Standard vs Bookend vs Announce)
- Current focus being at a boundary between areas
- macOS/Safari version differences

**Key insight**: jumpToTop is generally SAFE when inside web content. If you observe
toolbar escapes, the issue may be that focus was already at the browser window level,
not truly inside web content.

### next (VO+Right Arrow)

| Current Location | next Goes To | Use Case |
|------------------|--------------|----------|
| At "toolbar" | Next sibling → "web content" | ESCAPING browser chrome |
| Inside web content | Next element in page | Normal navigation |
| At last element of container | Wraps or stays (depends on settings) | End of section |

**Key insight**: `next` moves horizontally between siblings. Since toolbar and
web content are siblings, `next` from toolbar reaches web content.

### previous (VO+Left Arrow)

| Current Location | previous Goes To | Risk |
|------------------|------------------|------|
| Inside web content | Previous element | Normal navigation |
| At first element of web content | May exit to container level | Could get stuck |
| At web content container | Previous sibling → toolbar | DANGEROUS |

**Key insight**: `previous` at the start of web content can accidentally
move to toolbar (the previous sibling of web content).

### interact (VO+Shift+Down)

| Current Location | interact Does | Result |
|------------------|---------------|--------|
| At "toolbar" | Enters toolbar → first child | "In toolbar, Go Back button" - BAD |
| At "web content" container | Enters web content → first element | Access to page elements |
| At a container element (group, list, etc.) | Enters that element | Explore children |
| At a leaf element (text, link, button) | Usually no effect or enters text chars | Context dependent |

**Key insight**: `interact` goes DOWN/INTO. It doesn't help escape toolbar.

### stopInteracting (VO+Shift+Up)

| Current Location | stopInteracting Does | Result |
|------------------|----------------------|--------|
| Inside toolbar | Exits to parent → browser window | "Out of toolbar" but NOT in web content |
| Inside web content elements | Exits to web content container | At container level |
| At web content container | Exits to browser window | Now at browser window level |
| At browser window level | No effect or exits app | Dangerous |

**Key insight**: `stopInteracting` goes UP/OUT. It doesn't move sideways to
web content - it goes UP to the parent.

### Semantic Navigation (findNextHeading, findNextLink, etc.)

| Current Location | Effect | Notes |
|------------------|--------|-------|
| Inside web content | Scans for next element of type | Normal use |
| At browser toolbar | May error or return nothing | Not in web content |
| At web content container | Usually enters and finds first match | Can be useful |

**Key insight**: Semantic navigation only searches within web content.
It's often the safest way to enter/navigate web content.

---

## Common Stuck Patterns and Escapes

### Pattern 1: Agent at Browser Toolbar

**Symptoms**:
- Hearing "toolbar", "Go Back button", "Address and Search field"
- Commands like interact/stopInteracting don't help
- Can't find page content

**Root Cause**:
- Agent used jumpToTop from browser window level, OR
- Agent used `previous` from start of web content, OR
- Focus escaped web content due to page reload or JS focus change

**Solution**:
1. Use `next` to move sideways from toolbar to web content sibling
2. One or two `next` commands should reach "[Site name] web content"
3. Then use `findNextHeading` or `interact` to enter the page structure

**Why other commands fail**:
- `interact` → goes INTO toolbar buttons (worse)
- `stopInteracting` → goes UP to browser window (still stuck)
- `jumpToTop` → already at top of browser window (no change)
- `findNextHeading` → no headings in toolbar

### Pattern 2: Agent at Web Content Container Level

**Symptoms**:
- Hearing "[Site name] web content" or "[Page title] web content"
- Trying to `act` does nothing
- Can't find specific elements

**Root Cause**:
- Page transition just happened (new page loaded)
- Agent navigated to container level via `stopInteracting`
- Initial page load

**Solution**:
1. Use `findNextHeading` to enter and orient in the page
2. Or use `interact` to enter the container
3. Don't try to `act` on containers - they're not interactive
4. Don't use `jumpToTop` - might exit to browser window

### Pattern 3: Agent Lost Deep in Page

**Symptoms**:
- Stuck on an element that doesn't respond
- Same announcement repeating
- Semantic navigation finding nothing relevant

**Solution**:
1. `jumpToTop` IS safe here - agent is INSIDE web content
2. Will reset to top of web content, not browser chrome
3. Then use `findNextHeading` to navigate fresh
4. Alternative: use `stopInteracting` to back out, then `findNextHeading`

### Pattern 4: Focus Trapped in Modal/Dialog

**Symptoms**:
- Tab cycles within a small set of elements
- Can't find main page content
- Hearing "dialog" or "web dialog"

**Root Cause**:
- Modal dialog opened (cookie consent, email popup, etc.)
- Focus is properly trapped inside (this is correct behavior)

**Solution**:
1. Press `Escape` to close the dialog
2. If no Escape handler, look for "Close" or "Dismiss" button
3. Focus should return to trigger element
4. If stuck, `refreshPage` as nuclear option

### Pattern 5: Focus in System UI (Recovery Mode)

**Symptoms**:
- Hearing "VoiceOver Recovery mode", "VoiceOver Utility"
- System-level dialogs appearing
- Commands affecting system, not browser

**Root Cause**:
- VoiceOver is in a system recovery state
- Focus has left the browser entirely
- Usually happens after VoiceOver crash or when first started

**Solution**:
1. This is outside the agent's control
2. May need to `refreshPage` after focus returns
3. Consider restarting the test if persistent
4. May need human intervention

---

## Announcement Patterns

Understanding what VoiceOver announces helps identify current location and state.

### Location Indicators

| VoiceOver Says | Location | Action |
|----------------|----------|--------|
| "toolbar" or "toolbar, N items" | Browser toolbar container | Use `next` to escape |
| "Go Back button" / "Go Forward button" / "Address and Search field" | Inside browser toolbar | Use `stopInteracting` then `next` |
| "[Site name] web content" | At web content container | Use `findNextHeading` or `interact` |
| "[Page title] - [Site name] web content" | Page just loaded, at container | Use `findNextHeading` to enter |
| "heading level N, [text]" | Inside web content, on heading | Normal navigation, all safe |
| "link, [text]" / "[text], link" | Inside web content, on link | `act` to follow |
| "button, [text]" / "[text], button" | Inside web content, on button | `act` to click |
| "group" / "list, N items" / "menu" | At a container element | May need `interact` to enter |
| "web dialog" / "dialog" | Modal dialog | Focus trapped, use Escape or find Close |

### Element Type Announcements

VoiceOver announces role, name, and state. The order varies by verbosity settings:

**Typical patterns:**
- Link: "[text], link" or "link, [text]"
- Button: "[text], button" or "button, [text]"
- Heading: "heading level N, [text]"
- Text field: "[label], edit text" or "edit text, [label]"
- Checkbox: "[label], checkbox, [checked/unchecked]"
- Image: "[alt text], image" or "image, [alt text]"

### Problem Announcement Patterns

| Pattern | Problem | Severity |
|---------|---------|----------|
| "button" (alone, no name) | Unlabeled button | Critical |
| "link" (alone, no name) | Unlabeled link | Critical |
| "edit text" (alone, no label) | Unlabeled form field | Critical |
| "image" (alone, no alt) | Missing alt text | High |
| "clickable" | Non-semantic element with onclick | High |
| "[filename].jpg, image" | Filename as alt | Medium |
| "button button" | Redundant role | Low |

### Container Entry/Exit Announcements

VoiceOver announces when entering or exiting containers:
- "In [container type], N items" - entered a container
- "Out of [container type]" - exited a container
- "In toolbar" - BAD, you entered browser toolbar
- "In web content" - OK, entering web content

---

## Focus Management

Understanding focus is critical for both navigation and accessibility testing.

### The Golden Rule

> **Focus must follow action.**

When something happens (page load, modal open, form submit), focus must move
to the relevant result. Silence after an action indicates an accessibility issue.

### Focus During Page Transitions

When a new page loads:
1. Focus typically moves to the page container ("[Title] web content")
2. VoiceOver may start reading from the top automatically
3. Agent should use `findNextHeading` to orient, not `jumpToTop`

### Focus and Modal Dialogs

**When modal opens:**
- Focus MUST move into the modal
- Focus MUST be trapped inside (Tab cycles within)
- Escape MUST close and return focus to trigger
- Background content MUST be hidden from VoiceOver (`aria-modal="true"`)

**Proper modal focus trap:**
```
Modal opens → Focus on first element or heading
Tab → Cycles through modal elements
Tab at last element → Returns to first element
Escape → Modal closes, focus returns to trigger button
```

**Improper modal (accessibility issue):**
- Modal opens but focus stays on trigger
- Tab exits modal and goes to background
- Escape doesn't close
- Focus goes somewhere random when closed

### Focus Escape Scenarios

Focus can escape web content in several ways:

1. **jumpToTop from browser window level** → toolbar
2. **previous from start of web content** → toolbar
3. **Page reload/refresh** → may reset to browser level
4. **JavaScript focus() on element outside viewport** → unpredictable
5. **Modal close without proper focus return** → lost
6. **Browser navigation (back/forward)** → may go to toolbar

---

## Agent-Specific Considerations

When writing prompts for AI agents that use VoiceOver:

### Teaching Tree Level Awareness

The agent must understand WHERE it is before knowing WHAT to do:

```
WRONG: "If stuck, use jumpToTop"
RIGHT: "If stuck INSIDE web content, jumpToTop resets to page start.
        If at browser window level, jumpToTop goes to toolbar (bad)."
```

### Command Selection by Context

Teach context-appropriate command selection:

```
AT BROWSER TOOLBAR:
  → Use `next` to reach web content sibling
  → Don't use interact (enters toolbar)
  → Don't use jumpToTop (stays at toolbar)

AT WEB CONTENT CONTAINER:
  → Use `findNextHeading` to enter page
  → Use `interact` to enter container
  → Don't try to `act` (containers aren't interactive)

INSIDE WEB CONTENT:
  → All commands are safe
  → jumpToTop resets to page start (useful when lost)
  → Semantic navigation works normally
```

### Recovery Strategy Hierarchy

Teach escalating recovery strategies:

1. **Mild confusion**: Use `findNextHeading` to reorient
2. **Wrong section**: Use `findPreviousHeading` to backtrack
3. **Lost in page**: Use `jumpToTop` (safe from inside web content)
4. **Stuck in popup**: Use `Escape` to dismiss
5. **Outside web content**: Use `next` until reaching web content
6. **Completely lost**: Use `refreshPage` as nuclear option

### Loop Detection

Agent should recognize navigation loops:
- Same element names appearing multiple times in history
- Alternating between two elements
- Semantic navigation cycling through same set

When loop detected → change strategy entirely, don't keep trying same approach.

---

## Debugging Methodology

When analyzing agent navigation issues:

### 1. Trace the Exact Announcements

Record exactly what VoiceOver said at each step. Don't paraphrase.

### 2. Map to Tree Location

Based on announcements, determine where agent was:
- Hearing "toolbar" = browser toolbar
- Hearing "web content" = at container boundary
- Hearing element types = inside web content

### 3. Understand Command Effect

Given that location, what would the command actually do?
- Same command has different effects at different tree levels
- Reference the context-dependent behavior tables above

### 4. Identify the Real Problem

Was it:
- The command itself (wrong command for situation)?
- The context it was used in (right command, wrong place)?
- The web page (accessibility issue, not agent issue)?
- External factors (API error, system state)?

### 5. Fix at the Right Level

- **Wrong command**: Update command selection guidance in prompts
- **Wrong context**: Add context detection to prompts
- **Web page issue**: Report as finding (this is valid in audit mode)
- **External factor**: May need code-level fix, not prompt fix

### Anti-Pattern: Blind Find-and-Replace

When debugging, resist the urge to globally replace a command:

```
WRONG: "jumpToTop caused toolbar issue → remove all jumpToTop"
RIGHT: "jumpToTop at browser level causes toolbar → add context check
        but keep jumpToTop for recovery inside web content"
```

The same command can be dangerous in one context and essential in another.

---

## Verification Status & Sources

**VERIFIED from Apple documentation:**
- Basic VoiceOver commands (VO+Home, VO+Shift+Down, VO+U, etc.)
- Grouping behavior options (Standard, Bookend, Announce, Ignore)
- Rotor functionality and customization
- DOM mode vs Group mode navigation (key behavioral difference with lists)
- Landmark types: Banner, Complementary, Contentinfo, Main, Navigation, Search
- VO+Home = "top of current area" (SAFE within web content)
- Quick Nav single keys (H, L, B, etc.) when enabled

**VERIFIED from Guidepup source code (guidepup/guidepup):**
- interact() = VO+Shift+Down (Control+Option+Shift+Down)
- stopInteracting() = VO+Shift+Up (Control+Option+Shift+Up)
- next() = VO+Right Arrow
- previous() = VO+Left Arrow
- findNextHeading() = VO+Command+H
- findNextLink() = VO+Command+L
- moveToVisibleAreaTop = VO+Home (what i11y's jumpToTop uses)
- moveToFirst = VO+Command+Home (reaches window level - dangerous)
- TOGGLE_WEB_NAVIGATION_DOM_OR_GROUP commander command exists

**VERIFIED from WebAIM Screen Reader Survey 2024:**
- 71.6% of users navigate primarily by headings
- 31.8% use ARIA landmark roles
- Headings are the most reliable navigation method across sites

**OBSERVED in Safari testing (may vary by macOS version and VoiceOver settings):**
- Browser window tree structure (toolbar and web content as siblings at browser window level)
- Context-dependent command behavior tables
- Stuck patterns and escape strategies
- Specific announcement patterns and verbosity variations

**Note on sources**: Earlier versions of this skill referenced an Electron GitHub issue.
Electron has known accessibility issues and is not representative of Safari/native macOS
behavior. The current documentation is based on Apple's official VoiceOver guides,
Guidepup source code, and community knowledge from AppleVis, verified against observed
Safari behavior.

## References

### Apple Official Documentation
- [Apple VoiceOver User Guide](https://support.apple.com/guide/voiceover/)
- [VoiceOver Navigation Commands](https://support.apple.com/guide/voiceover/navigation-commands-cpvokys04/mac)
- [Navigate webpages by DOM or group mode](https://support.apple.com/guide/voiceover/by-dom-or-group-mode-vo2711/mac)
- [Navigate webpages using landmarks](https://support.apple.com/en-gb/guide/voiceover/vo35709/mac)
- [VoiceOver Web settings](https://support.apple.com/guide/voiceover/navigation-tab-cpvouwebnavigation/mac)

### Guidepup (VoiceOver Automation Library)
- [Guidepup GitHub Repository](https://github.com/guidepup/guidepup)
- Source: `src/macOS/VoiceOver/keyCodeCommands.ts` - keyboard command definitions
- Source: `src/macOS/VoiceOver/VoiceOver.ts` - method implementations

### AppleVis (Community Knowledge)
- [VoiceOver Keyboard Shortcuts for macOS](https://www.applevis.com/guides/voiceover-keyboard-shortcuts-macos)
- [A Beginner's Guide to Using macOS with VoiceOver](https://www.applevis.com/guides/beginners-guide-using-macos-voiceover)
- [Exploring Grouping Behavior Options](https://www.applevis.com/podcasts/quick-tip-exploring-grouping-behavior-options-voiceover-navigation-macos)

### Research & Surveys
- [WebAIM: Using VoiceOver to Evaluate Web Accessibility](https://webaim.org/articles/voiceover/)
- [WebAIM Screen Reader User Survey #10 (2024)](https://webaim.org/projects/screenreadersurvey10/)
- [W3C ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/)

### i11y Project Testing
- Safari testing on macOS (2026-01)
- Apple.com defense mode test runs
