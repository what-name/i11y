# Screen Reader Testing Procedures

Step-by-step procedures for testing websites like a blind user would experience them.

---

## Pre-Test Setup

### VoiceOver (macOS)

1. **Enable VoiceOver**: `Cmd + F5`
2. **Open Safari** (best compatibility)
3. **Enable Quick Nav**: Press `Left + Right Arrow` together
   - Allows single-key navigation (H, K, B, etc.)
4. **Verify audio**: You should hear VoiceOver speaking

### NVDA (Windows)

1. **Start NVDA**: Run from Start menu or shortcut
2. **Open Firefox** (or Chrome)
3. **Verify Browse Mode**: Press `H` - should jump to heading, not type "h"
4. **If in Focus Mode**: Press `NVDA + Space` to return to Browse Mode

---

## Phase 1: Initial Page Assessment

### What a Blind User Does First

When a page loads, blind users orient themselves:

1. **Hear page title** (announced automatically)
2. **Get landmark overview**
3. **Scan heading structure**
4. **Identify main content area**

### Test Procedure

#### Step 1.1: Page Title Check

| Action | Expected | Issue If |
|--------|----------|----------|
| Load page | Hear descriptive title | Generic ("Home") or missing |

**VoiceOver**: Title announced on load
**NVDA**: Title announced on load

Record: What was the page title? Was it descriptive?

#### Step 1.2: Landmark Scan

**VoiceOver**:
1. Press `VO + U` to open Rotor
2. Press `Left/Right Arrow` until "Landmarks"
3. Note landmarks present

**NVDA**:
1. Press `D` repeatedly to cycle through landmarks
2. Or press `NVDA + F7`, filter to Landmarks

Record:
- [ ] `<header>` / banner present?
- [ ] `<nav>` / navigation present?
- [ ] `<main>` present?
- [ ] `<footer>` / contentinfo present?
- [ ] Are landmarks labeled if multiple (e.g., "Main navigation" vs "Footer navigation")?

#### Step 1.3: Heading Structure Scan

**VoiceOver**:
1. Press `VO + U` → Rotor → Headings
2. Or press `H` repeatedly with Quick Nav on

**NVDA**:
1. Press `H` repeatedly
2. Or press `NVDA + F7` → Headings

Record:
- [ ] H1 present? What does it say?
- [ ] Are heading levels logical (no h1→h3 skips)?
- [ ] Do headings describe content?
- [ ] How many headings total?

**Document the heading tree**:
```
H1: [title]
  H2: [section]
    H3: [subsection]
  H2: [section]
```

---

## Phase 2: Navigation Testing

### Test Procedure

#### Step 2.1: Skip Link Test

1. Refresh page
2. Press `Tab` once
3. What's the first focusable element?

| Expected | Issue If |
|----------|----------|
| Skip link ("Skip to content") | First focus is logo or nav item |

If skip link exists:
1. Press `Enter` to activate
2. Verify focus moved to main content
3. Press `Tab` - should continue in main content, not nav

#### Step 2.2: Main Navigation Test

1. Navigate to main `<nav>` landmark
2. Explore all navigation items

Record:
- [ ] All nav items keyboard accessible?
- [ ] Dropdown menus open with Enter/Space?
- [ ] Can navigate into and out of submenus?
- [ ] Escape closes menus?
- [ ] Focus returns to trigger after closing?

**Keyboard trap check**:
1. Tab through navigation
2. Can you Tab past it to main content?
3. Can you Shift+Tab back out?

#### Step 2.3: Link Quality Audit

**VoiceOver**: `VO + U` → Links
**NVDA**: `NVDA + F7` → Links

Review all links:
- [ ] Link text describes destination?
- [ ] No "Click here" or "Read more" without context?
- [ ] Icon links have accessible names?
- [ ] Duplicate link text goes to same destination?

---

## Phase 3: Form Testing

### Test Procedure

#### Step 3.1: Find Forms

**VoiceOver**: `VO + U` → Form Controls
**NVDA**: Press `F` to jump to form fields

#### Step 3.2: Form Field Labels

For each form field:

1. Tab to field
2. What is announced?

| Good | Bad |
|------|-----|
| "Email address, edit text" | "Edit text" (no label) |
| "Password, secure edit text, required" | "Edit text" (no label, no required indicator) |

Record for each field:
- [ ] Label announced with field?
- [ ] Required status indicated?
- [ ] Expected format described?
- [ ] Placeholder not used as only label?

#### Step 3.3: Error Handling Test

1. Submit form with empty required fields (or invalid data)
2. What happens?

Check:
- [ ] Error message announced? (should hear it without navigating)
- [ ] Errors identify which field?
- [ ] Focus moved to error summary or first error?
- [ ] Can navigate between errors and fields?

**Invalid field test**:
1. Enter invalid data (wrong email format)
2. Tab away or submit
3. Is error announced?
4. Is `aria-invalid="true"` present?
5. Is error message associated with field?

#### Step 3.4: Form Submission

1. Fill form correctly
2. Submit

Check:
- [ ] Success message announced?
- [ ] Focus managed appropriately?
- [ ] If page changes, new page title announced?
- [ ] If stays on page, confirmation visible to screen reader?

---

## Phase 4: Interactive Components

### Test Procedure

#### Step 4.1: Button Test

For each button:

1. Tab to button
2. What is announced?

| Good | Bad |
|------|-----|
| "Submit order, button" | "Button" (no name) |
| "Menu, button, expanded" | "Button" (no name or state) |

Check:
- [ ] Button has accessible name?
- [ ] State announced (expanded/collapsed, pressed)?
- [ ] Activates with Enter and Space?

#### Step 4.2: Modal/Dialog Test

1. Find button that opens modal
2. Activate it

Check:
- [ ] Focus moves into modal?
- [ ] Modal announced? ("dialog" or similar)
- [ ] Focus trapped within modal? (Tab stays inside)
- [ ] Escape closes modal?
- [ ] Focus returns to trigger button?

**VoiceOver specifics**:
- Modal should prevent VO from reading background content
- `aria-modal="true"` or `role="dialog"` expected

#### Step 4.3: Tab/Accordion Test

1. Find tabbed interface
2. Navigate tabs

Check:
- [ ] Tabs announced as "tab, 1 of 4" or similar?
- [ ] Active tab indicated?
- [ ] Arrow keys move between tabs?
- [ ] Tab panel content accessible?
- [ ] Panel content updated and announced?

#### Step 4.4: Dropdown/Combobox Test

1. Find dropdown component
2. Activate it

Check:
- [ ] Options announced as navigated?
- [ ] Selected option announced?
- [ ] Can navigate with arrow keys?
- [ ] Escape closes dropdown?
- [ ] Selected value announced after closing?

---

## Phase 5: Dynamic Content

### Test Procedure

#### Step 5.1: Live Region Test

Trigger dynamic updates:
- Add item to cart
- Submit search
- Complete action

Check:
- [ ] Update announced without navigation?
- [ ] Uses `aria-live` or `role="status"`/`role="alert"`?
- [ ] Announcement appropriate (not too verbose)?

**Types of updates to test**:
- [ ] Success messages
- [ ] Error messages
- [ ] Loading indicators
- [ ] Cart/count updates
- [ ] Search results count

#### Step 5.2: Auto-Complete/Suggestions Test

1. Type in search or autocomplete field
2. Suggestions appear

Check:
- [ ] Suggestions announced?
- [ ] Can navigate suggestions with arrow keys?
- [ ] Selected suggestion announced?
- [ ] Enter selects suggestion?
- [ ] Combobox pattern correctly implemented?

#### Step 5.3: Content Loading Test

1. Trigger lazy-loaded content
2. Observe behavior

Check:
- [ ] Loading state announced?
- [ ] Content announced when loaded?
- [ ] Focus managed if significant new content?

---

## Phase 6: Image and Media

### Test Procedure

#### Step 6.1: Image Alt Text

**VoiceOver**: `VO + U` → Images, or press `G` to jump through images
**NVDA**: Press `G` to jump through images

For each image:

| Good | Bad |
|------|-----|
| "Product photo: Blue running shoes" | "image" (no alt) |
| "Company logo" | "logo-final-v2.png" (filename) |
| (silence for decorative image) | "decorative border" (unnecessary) |

Check:
- [ ] Informative images have descriptive alt?
- [ ] Functional images describe function?
- [ ] Decorative images hidden? (`alt=""` or `role="presentation"`)
- [ ] Complex images have detailed descriptions?

#### Step 6.2: Video/Audio Test

1. Find media player
2. Test controls

Check:
- [ ] Play/pause accessible?
- [ ] Volume controls accessible?
- [ ] Captions toggle accessible?
- [ ] No auto-play (or easily stopped)?

---

## Phase 7: Mobile/Responsive Test

### Test Procedure

1. Resize viewport to 320px width (or zoom to 400%)
2. Repeat key tests

Check:
- [ ] Navigation still accessible (hamburger menu)?
- [ ] Content still in readable order?
- [ ] No horizontal scrolling for text?
- [ ] All interactive elements still reachable?

---

## Issue Documentation Template

For each issue found:

```markdown
## [Brief Description]

**Location**: [Page URL, section, element]

**How to Reproduce**:
1. [Step 1]
2. [Step 2]
3. [Step 3]

**What I Heard**: "[Screen reader announcement]"

**Expected**: "[What should be announced]"

**User Impact**: [How this affects task completion]

**WCAG Criterion**: [e.g., 1.1.1 Non-text Content (Level A)]

**Severity**: [Critical/High/Medium/Low]

**Recommended Fix**:
[Specific code suggestion]
```

---

## Quick Test Checklist

### Minimum Viable Accessibility Test (5 minutes)

1. [ ] **Page title**: Descriptive?
2. [ ] **H1**: Present and accurate?
3. [ ] **Heading scan** (H key): Structure makes sense?
4. [ ] **Skip link**: Present and working?
5. [ ] **Tab through**: Everything focusable? Any traps?
6. [ ] **Forms**: Fields labeled?
7. [ ] **Buttons**: Named?
8. [ ] **Images**: Alt text present?

### Comprehensive Test (30+ minutes)

All of the above plus:
- [ ] Landmarks present and labeled
- [ ] Link text descriptive
- [ ] Error handling works
- [ ] Modals manage focus
- [ ] Dynamic content announced
- [ ] All interactive components work
- [ ] Mobile/responsive tested

---

## Screen Reader Testing Notes

### VoiceOver Quirks

- **Safari best**: Chrome/Firefox have more issues
- **Rotor is essential**: Learn `VO+U` well
- **Quick Nav**: Enable for efficient testing
- **Interaction model**: `VO+Shift+Down` to enter containers

### NVDA Quirks

- **Firefox best**: Chrome also good
- **Mode awareness**: Check Browse vs Focus mode
- **Elements List**: `NVDA+F7` is your friend
- **Beeps**: High = Focus mode, Low = Browse mode

### Common Testing Mistakes

1. **Testing only with keyboard**: Keyboard != screen reader
2. **Testing only one browser**: Combinations matter
3. **Ignoring announcements**: Actually listen to what's said
4. **Missing Focus mode**: Form fields need Focus mode testing
5. **Skipping error states**: Test invalid submissions
6. **Forgetting dynamic content**: AJAX updates need live regions
