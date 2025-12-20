# WCAG 2.1 AA Checklist with User Impact

This checklist focuses on **why** each criterion matters to blind screen reader users—not just the technical requirement.

---

## Perceivable

### 1.1.1 Non-text Content (Level A)

**Technical**: All non-text content has a text alternative.

**User Impact**: Without alt text, a blind user hears "image" or nothing. They cannot know if an image is a product photo, a diagram, a button, or decoration. Critical information becomes invisible.

**Real Example**: A user shopping online hears "image, image, image" for product thumbnails. They cannot see what products are available without sighted assistance.

**What to Test**:
- [ ] Informative images have descriptive alt text
- [ ] Functional images (buttons, links) describe the function
- [ ] Decorative images have empty alt (`alt=""`)
- [ ] Complex images have detailed descriptions
- [ ] Icons in buttons have accessible names

---

### 1.3.1 Info and Relationships (Level A)

**Technical**: Information and relationships conveyed visually are programmatically determinable.

**User Impact**: This is the **single most important criterion for screen reader users**. It covers headings, labels, lists, tables—all the structure that allows navigation. Without it, a page is a wall of unstructured text.

**Real Example**: A page looks organized to sighted users (big bold product names, prices aligned in columns) but has no headings. A screen reader user must read 2000 words linearly to find one price.

**What to Test**:
- [ ] Headings use `<h1>`-`<h6>` (not just styled text)
- [ ] Heading levels are logical (no skipping h1→h3)
- [ ] Form inputs have associated `<label>` elements
- [ ] Lists use `<ul>`, `<ol>`, `<dl>` (not just line breaks)
- [ ] Tables have `<th>` with `scope` attributes
- [ ] Landmark regions define page structure
- [ ] Required fields are programmatically indicated

---

### 1.3.2 Meaningful Sequence (Level A)

**Technical**: Content order in code matches logical reading order.

**User Impact**: Screen readers read DOM order, not visual order. If CSS positions a "Buy Now" button visually above a price, but it's coded after, blind users encounter it in wrong sequence.

**Real Example**: A sidebar coded at the end of HTML (for SEO) but visually positioned left. Screen reader users hit it after reading the entire article.

**What to Test**:
- [ ] Tab order matches visual flow
- [ ] CSS positioning doesn't create illogical reading order
- [ ] Mobile-first layouts don't reorder content unexpectedly

---

### 1.3.3 Sensory Characteristics (Level A)

**Technical**: Instructions don't rely solely on sensory characteristics (color, shape, location, sound).

**User Impact**: "Click the red button" or "see the sidebar on the right" means nothing to someone who can't see colors or visual layout.

**Real Example**: Form error says "Fields highlighted in red are required." Blind user has no idea which fields.

**What to Test**:
- [ ] Error messages name the specific field
- [ ] Instructions don't rely on color alone
- [ ] References include text labels, not just position

---

### 1.4.1 Use of Color (Level A)

**Technical**: Color is not the only visual means of conveying information.

**User Impact**: Graph with red/green bars for "bad/good" is meaningless without pattern or label. Required fields marked only with red asterisk aren't identified.

**What to Test**:
- [ ] Links distinguished from text by more than color
- [ ] Charts have patterns or labels, not just colors
- [ ] Status indicators have text, not just color

---

### 1.4.2 Audio Control (Level A)

**Technical**: Auto-playing audio can be paused/stopped or volume controlled.

**User Impact**: Auto-playing audio conflicts with screen reader speech. User cannot hear navigation until they find and stop the audio—but they can't navigate to find it because they can't hear navigation.

**Real Example**: Website plays background music. Screen reader user is completely blocked until they somehow locate a tiny mute button.

**What to Test**:
- [ ] No auto-playing audio over 3 seconds
- [ ] If auto-play exists, mechanism to pause is immediately accessible
- [ ] Audio controls are keyboard accessible

---

### 1.4.3 Contrast (Minimum) (Level AA)

**Technical**: 4.5:1 contrast for normal text, 3:1 for large text.

**User Impact**: Low vision users (not completely blind) rely on contrast. This is less relevant for completely blind screen reader users but critical for users with partial vision.

**What to Test**:
- [ ] Body text has 4.5:1 contrast
- [ ] Large text (18pt+) has 3:1 contrast
- [ ] UI components have 3:1 contrast

---

### 1.4.4 Resize Text (Level AA)

**Technical**: Text can be resized up to 200% without loss of content/functionality.

**User Impact**: Low vision users zoom text. If the layout breaks, content becomes inaccessible.

**What to Test**:
- [ ] Page usable at 200% zoom
- [ ] Text doesn't get clipped or overlap
- [ ] Horizontal scrolling not required for single column content

---

### 1.4.5 Images of Text (Level AA)

**Technical**: Use actual text instead of images of text.

**User Impact**: Images of text (logos, fancy fonts, infographics with text) cannot be read by screen readers unless alt text provides the full text content. They also can't be resized.

**What to Test**:
- [ ] Text rendered as HTML, not images
- [ ] If image of text necessary, alt includes full text
- [ ] Logos have alt text with organization name

---

### 1.4.10 Reflow (Level AA)

**Technical**: Content reflows at 400% zoom without horizontal scrolling.

**User Impact**: Users who zoom heavily (low vision) shouldn't need to scroll horizontally to read each line. Screen reader users rarely affected directly.

**What to Test**:
- [ ] At 400% zoom (320px viewport), no horizontal scroll needed
- [ ] Content remains in single column
- [ ] Navigation adapts (hamburger menu acceptable)

---

### 1.4.11 Non-text Contrast (Level AA)

**Technical**: UI components and graphical objects have 3:1 contrast.

**User Impact**: Low vision users need to see buttons, form field boundaries, icons. Less relevant for completely blind users.

**What to Test**:
- [ ] Button boundaries visible against background
- [ ] Form field borders have sufficient contrast
- [ ] Icons distinguishable from background

---

### 1.4.12 Text Spacing (Level AA)

**Technical**: Content adapts when user increases text spacing.

**User Impact**: Some users need increased letter/word/line spacing. If text gets clipped, content is lost.

**What to Test**:
- [ ] Apply: line-height 1.5x, letter-spacing 0.12em, word-spacing 0.16em, paragraph spacing 2x
- [ ] No text clipped or overlapping
- [ ] All content remains visible

---

### 1.4.13 Content on Hover or Focus (Level AA)

**Technical**: Content triggered by hover/focus is dismissible, hoverable, and persistent.

**User Impact**: Tooltips that disappear when you try to read them are frustrating. Screen reader users may not even know content appeared.

**What to Test**:
- [ ] Tooltip can be dismissed with Escape
- [ ] User can move pointer to tooltip without it disappearing
- [ ] Tooltip stays visible until dismissed or focus moves

---

## Operable

### 2.1.1 Keyboard (Level A)

**Technical**: All functionality available via keyboard.

**User Impact**: **Absolutely critical.** Screen reader users navigate by keyboard. Anything mouse-only is completely inaccessible.

**Real Example**: Drag-and-drop sorting with no keyboard alternative. Blind user cannot reorder items at all.

**What to Test**:
- [ ] Every interactive element focusable with Tab
- [ ] Every action triggerable with Enter or Space
- [ ] Custom widgets have keyboard equivalents
- [ ] No mouse-only interactions (hover menus need focus equivalent)

---

### 2.1.2 No Keyboard Trap (Level A)

**Technical**: Focus can be moved away from any component using keyboard.

**User Impact**: **Blocking issue.** If user gets trapped, they must refresh page and lose all progress.

**Real Example**: Modal with no Escape handler. User tabs inside modal forever, cannot close it or reach page content.

**What to Test**:
- [ ] Tab cycles through all focusable elements
- [ ] Can exit all components (modals, menus, widgets)
- [ ] Escape closes modals and dropdowns
- [ ] No infinite Tab loops

---

### 2.1.4 Character Key Shortcuts (Level A)

**Technical**: Single character shortcuts can be turned off or remapped.

**User Impact**: Screen reader users often have single-key shortcuts (H for heading). Website shortcuts can conflict and cause unexpected actions.

**What to Test**:
- [ ] Single character shortcuts documented
- [ ] Can be disabled or remapped
- [ ] Don't conflict with common screen reader keys

---

### 2.2.1 Timing Adjustable (Level A)

**Technical**: Time limits can be extended or turned off.

**User Impact**: Screen reader users navigate slower. A 5-minute form timeout might be impossible to complete.

**Real Example**: Banking session expires while user is still reading options with screen reader. Form data lost.

**What to Test**:
- [ ] Session timeouts warn user 20 seconds before
- [ ] User can extend or disable timeout
- [ ] Real-time exceptions documented (auctions, etc.)

---

### 2.2.2 Pause, Stop, Hide (Level A)

**Technical**: Moving/auto-updating content can be controlled.

**User Impact**: Auto-scrolling carousels, live feeds, tickers—screen reader can't keep up. Content changes while being read.

**What to Test**:
- [ ] Carousels have pause button
- [ ] No auto-advancing content without control
- [ ] Live feeds can be paused

---

### 2.3.1 Three Flashes or Below (Level A)

**Technical**: No content flashes more than 3 times per second.

**User Impact**: Seizure risk for photosensitive users. Less relevant for blind users but still important.

**What to Test**:
- [ ] No rapidly flashing content
- [ ] Videos checked for flash frequency

---

### 2.4.1 Bypass Blocks (Level A)

**Technical**: Mechanism to skip repetitive content.

**User Impact**: Without skip links or landmarks, user must Tab through entire navigation on every page. With 50 nav links, that's 50 Tab presses before reaching content.

**Real Example**: News site with 100 category links in header. Every article requires tabbing through all 100.

**What to Test**:
- [ ] Skip link as first focusable element
- [ ] Skip link targets main content
- [ ] Landmarks (main, nav) allow jumping

---

### 2.4.2 Page Titled (Level A)

**Technical**: Pages have descriptive titles.

**User Impact**: Title is first thing announced on page load. Generic titles ("Home") don't tell user where they are. Multiple tabs become indistinguishable.

**What to Test**:
- [ ] Every page has unique, descriptive title
- [ ] Title reflects page content, not just site name
- [ ] Title updates for single-page app navigation

---

### 2.4.3 Focus Order (Level A)

**Technical**: Focus sequence preserves meaning and operability.

**User Impact**: If focus jumps around randomly, user loses orientation. Especially critical when modals open—focus must move to modal.

**Real Example**: Clicking "Edit" opens modal, but focus stays on button. User doesn't know modal opened.

**What to Test**:
- [ ] Tab order matches visual/logical order
- [ ] Modal opens → focus moves to modal
- [ ] Modal closes → focus returns to trigger
- [ ] New content → focus moves appropriately

---

### 2.4.4 Link Purpose (In Context) (Level A)

**Technical**: Link purpose determinable from link text (or immediate context).

**User Impact**: Links list showing "Click here" repeated 20 times is useless. User can't navigate by links.

**Real Example**: Article with "Read more" links after every excerpt. Links list shows 15 identical "Read more" entries.

**What to Test**:
- [ ] Link text describes destination
- [ ] No generic "click here", "read more" without context
- [ ] Icon links have accessible names

---

### 2.4.5 Multiple Ways (Level AA)

**Technical**: Multiple ways to locate pages (search, sitemap, nav).

**User Impact**: If navigation is inaccessible, user needs alternatives. Search or sitemap provides fallback.

**What to Test**:
- [ ] Site search available
- [ ] Sitemap or table of contents available
- [ ] Navigation consistent across pages

---

### 2.4.6 Headings and Labels (Level AA)

**Technical**: Headings and labels are descriptive.

**User Impact**: Headings like "Section 1" or labels like "Field" don't help navigation. Descriptive headings enable scanning.

**What to Test**:
- [ ] Headings describe content below them
- [ ] Form labels clearly indicate expected input
- [ ] No generic placeholder labels

---

### 2.4.7 Focus Visible (Level AA)

**Technical**: Keyboard focus indicator is visible.

**User Impact**: Primarily affects sighted keyboard users, not blind users. But focus management issues often correlate.

**What to Test**:
- [ ] Focus indicator visible on all interactive elements
- [ ] `outline: none` has visible replacement
- [ ] Focus indicator has sufficient contrast

---

### 2.5.1-2.5.4 Pointer/Motion (Level A/AA)

These criteria primarily affect motor disabilities and mobile users, not blind screen reader users. Include for completeness but not priority for screen reader testing.

---

## Understandable

### 3.1.1 Language of Page (Level A)

**Technical**: Page language declared in HTML.

**User Impact**: Screen readers use language to select correct pronunciation. English page without `lang="en"` might be read with wrong accent or voice.

**What to Test**:
- [ ] `<html lang="en">` (or appropriate language code)
- [ ] Language matches actual content

---

### 3.1.2 Language of Parts (Level AA)

**Technical**: Language changes marked in content.

**User Impact**: French phrase in English page should be pronounced correctly.

**What to Test**:
- [ ] Foreign phrases have `lang` attribute
- [ ] `<span lang="fr">Bonjour</span>`

---

### 3.2.1 On Focus (Level A)

**Technical**: Focus doesn't trigger unexpected changes.

**User Impact**: If focusing an element causes page change, user loses orientation. They didn't intend to navigate.

**What to Test**:
- [ ] Focusing element doesn't submit form
- [ ] Focusing element doesn't navigate to new page
- [ ] Dropdown menus don't auto-select on focus

---

### 3.2.2 On Input (Level A)

**Technical**: Changing setting doesn't auto-change context.

**User Impact**: Selecting dropdown option shouldn't navigate away. User wasn't done with form.

**What to Test**:
- [ ] Dropdown selection doesn't auto-submit
- [ ] Form submission requires explicit button press
- [ ] Settings changes don't navigate

---

### 3.2.3 Consistent Navigation (Level AA)

**Technical**: Navigation consistent across pages.

**User Impact**: User builds mental model of site structure. If navigation moves or reorders, they get lost.

**What to Test**:
- [ ] Main navigation in same location on all pages
- [ ] Navigation order consistent
- [ ] Same actions have same labels

---

### 3.2.4 Consistent Identification (Level AA)

**Technical**: Same functionality has same labels.

**User Impact**: "Search" on one page, "Find" on another causes confusion. User may think they're different features.

**What to Test**:
- [ ] Same actions labeled same way across site
- [ ] Icons consistent in meaning
- [ ] Form fields labeled consistently

---

### 3.3.1 Error Identification (Level A)

**Technical**: Errors identified and described in text.

**User Impact**: **Critical for forms.** User needs to know what went wrong and where. Vague errors like "Form invalid" are useless.

**Real Example**: Form submission fails. Error says "Please fix errors" but doesn't say which field or what's wrong.

**What to Test**:
- [ ] Error messages identify the field
- [ ] Error messages explain what's wrong
- [ ] Errors announced to screen reader (live region)
- [ ] Focus moves to error summary or first error field

---

### 3.3.2 Labels or Instructions (Level A)

**Technical**: Labels or instructions provided for user input.

**User Impact**: User needs to know format expected. "Date" label without format instruction leaves user guessing.

**What to Test**:
- [ ] Format requirements stated (e.g., "MM/DD/YYYY")
- [ ] Required fields marked (not by color alone)
- [ ] Complex inputs have instructions

---

### 3.3.3 Error Suggestion (Level AA)

**Technical**: Error messages suggest fixes when known.

**User Impact**: "Invalid email" is okay. "Please include @ in email address" is better.

**What to Test**:
- [ ] Error messages suggest correction
- [ ] Format errors show expected format

---

### 3.3.4 Error Prevention (Legal, Financial, Data) (Level AA)

**Technical**: Submissions are reversible, checked, or confirmed.

**User Impact**: Irreversible actions are dangerous when you can't see the preview.

**What to Test**:
- [ ] Financial transactions have confirmation
- [ ] Data deletion requires confirmation
- [ ] Submissions can be reviewed before final

---

## Robust

### 4.1.1 Parsing (Level A)

**Technical**: HTML is valid (no duplicate IDs, proper nesting).

**User Impact**: Invalid HTML causes inconsistent screen reader behavior. Different browsers/readers may interpret errors differently.

**What to Test**:
- [ ] No duplicate ID attributes
- [ ] Proper element nesting
- [ ] Tags properly closed

---

### 4.1.2 Name, Role, Value (Level A)

**Technical**: All UI components have accessible name, role, and state.

**User Impact**: **Core accessibility requirement.** If a button has no name, user hears only "button." If role is wrong, user doesn't know how to interact.

**What to Test**:
- [ ] All interactive elements have accessible names
- [ ] Custom widgets have correct ARIA roles
- [ ] States (expanded, selected, checked) programmatically exposed

---

### 4.1.3 Status Messages (Level AA)

**Technical**: Status messages announced without focus change.

**User Impact**: Dynamic updates (cart count, success message, loading status) invisible unless announced.

**Real Example**: User adds item to cart. Visually, cart icon shows "3". Screen reader announces nothing. User doesn't know if action worked.

**What to Test**:
- [ ] Success messages use `role="status"` or `aria-live="polite"`
- [ ] Error alerts use `role="alert"` or `aria-live="assertive"`
- [ ] Loading states announced
- [ ] Search results count announced

---

## Priority Matrix for Screen Reader Testing

### Must Test (Critical for Blind Users)

| Criterion | Why Critical |
|-----------|--------------|
| 1.1.1 Non-text Content | No alt = invisible images |
| 1.3.1 Info and Relationships | No structure = unnavigable page |
| 2.1.1 Keyboard | No keyboard = completely blocked |
| 2.1.2 No Keyboard Trap | Trapped = forced refresh |
| 2.4.1 Bypass Blocks | No skip = excessive navigation |
| 2.4.3 Focus Order | Wrong focus = lost orientation |
| 3.3.1 Error Identification | No error ID = can't fix forms |
| 4.1.2 Name, Role, Value | No name = unknown elements |
| 4.1.3 Status Messages | No announcement = invisible updates |

### Should Test (High Impact)

| Criterion | Why Important |
|-----------|---------------|
| 1.3.2 Meaningful Sequence | Wrong order = confusing content |
| 2.2.1 Timing Adjustable | Timeout = lost work |
| 2.4.2 Page Titled | Generic title = lost among tabs |
| 2.4.4 Link Purpose | Generic links = unusable link list |
| 3.2.3 Consistent Navigation | Moving nav = disorientation |

### Good to Test (Medium Impact)

| Criterion | Impact |
|-----------|--------|
| 1.3.3 Sensory Characteristics | Color-only instructions |
| 2.4.6 Headings and Labels | Generic labels |
| 3.1.1 Language of Page | Pronunciation issues |
| 3.3.2 Labels or Instructions | Missing format hints |

### Lower Priority for Blind Users

| Criterion | Why Lower |
|-----------|-----------|
| 1.4.3 Contrast | Visual, not audio |
| 1.4.4 Resize Text | Visual zoom |
| 2.4.7 Focus Visible | Visual focus indicator |
| Motion/Pointer criteria | Mobile/motor focus |

---

## Testing Workflow

1. **Page Load**: Check title announced
2. **Structure Scan**: Press H repeatedly for headings
3. **Landmarks**: Check main, nav, footer accessible
4. **Forms**: Tab through, verify labels
5. **Interactive**: Click buttons, verify responses announced
6. **Errors**: Trigger errors, verify announced
7. **Dynamic**: Check live updates announced
