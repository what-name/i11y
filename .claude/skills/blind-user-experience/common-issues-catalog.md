# Common Accessibility Issues Catalog

A reference of frequently encountered accessibility issues, their user impact, detection methods, and fixes.

---

## Critical Issues (Task Blocking)

### 1. Keyboard Trap

**What it is**: User cannot escape from a component using standard keyboard navigation.

**User Experience**: "I'm stuck in this date picker and can't get out. Tab just loops back to the same element. I have to refresh the page and lose all my form data."

**Detection**:
- Tab loops back to same element repeatedly
- Escape key has no effect
- Cannot reach other parts of page

**WCAG**: 2.1.2 No Keyboard Trap (Level A)

**Common Causes**:
- Modal dialogs without Escape handler
- Custom widgets that capture all keys
- JavaScript preventing default Tab behavior
- Focus trapped in iframe or embed

**Fix**:
```html
<!-- Modal must have Escape handler -->
<div role="dialog" aria-modal="true">
  <button onclick="closeDialog()">Close</button>
</div>

<script>
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeDialog();
});
</script>
```

---

### 2. Missing Form Labels

**What it is**: Form inputs have no programmatically associated label.

**User Experience**: "I hear 'edit text' but have no idea what to type. Is this my email? Password? First name? I have to guess."

**Detection**:
- Screen reader announces only element type ("edit text")
- No label announced before or with input
- Labels present visually but not connected

**WCAG**: 1.3.1 Info and Relationships, 4.1.2 Name, Role, Value (Level A)

**Common Causes**:
```html
<!-- BAD: Label not associated -->
<label>Email</label>
<input type="text">

<!-- BAD: Placeholder instead of label -->
<input type="text" placeholder="Email">

<!-- BAD: Visual label only -->
<div class="label">Email</div>
<input type="text">
```

**Fix**:
```html
<!-- GOOD: Explicit association -->
<label for="email">Email address</label>
<input type="text" id="email">

<!-- GOOD: Implicit association -->
<label>
  Email address
  <input type="text">
</label>

<!-- GOOD: aria-label for icon-only fields -->
<input type="search" aria-label="Search products">

<!-- GOOD: aria-labelledby for complex cases -->
<span id="email-label">Email address</span>
<span id="email-hint">We'll never share your email</span>
<input type="text" aria-labelledby="email-label email-hint">
```

---

### 3. CAPTCHA Without Alternative

**What it is**: CAPTCHA that requires vision with no accessible alternative.

**User Experience**: "I literally cannot create an account on this website. The audio CAPTCHA is so distorted I can't understand it, and my screen reader can't read the image."

**Detection**:
- Image CAPTCHA with no audio option
- Audio CAPTCHA that's incomprehensible
- reCAPTCHA that triggers interactive challenge for screen reader users

**WCAG**: 1.1.1 Non-text Content (Level A)

**Alternatives**:
```html
<!-- Honeypot field (invisible to users, visible to bots) -->
<input type="text" name="website" class="honeypot" tabindex="-1" aria-hidden="true">
<style>.honeypot { position: absolute; left: -9999px; }</style>

<!-- Server-side: reject if honeypot is filled -->
```

Other solutions:
- Email verification
- SMS verification
- Time-based challenges (bot detection via timing)
- Rate limiting

---

### 4. Modal Opens Without Focus Management

**What it is**: Dialog opens but focus doesn't move to it.

**User Experience**: "I clicked a button and something changed, but I don't know what. I have to arrow through the entire page to find the dialog that opened."

**Detection**:
- Modal visible but focus stays on trigger button
- Screen reader doesn't announce new content
- User can tab to elements behind modal

**WCAG**: 2.4.3 Focus Order (Level A)

**Common Causes**:
- Modal shown via CSS only (no JavaScript focus management)
- Focus management code missing or broken
- Using `display: block` without `focus()`

**Fix**:
```javascript
function openModal() {
  const modal = document.getElementById('modal');
  modal.style.display = 'block';
  modal.setAttribute('aria-hidden', 'false');

  // Move focus to modal (first focusable element or heading)
  const firstFocusable = modal.querySelector('button, [href], input, [tabindex]:not([tabindex="-1"])');
  firstFocusable.focus();

  // Trap focus within modal
  trapFocus(modal);

  // Save trigger to return focus later
  modal.triggerElement = document.activeElement;
}

function closeModal() {
  const modal = document.getElementById('modal');
  modal.style.display = 'none';
  modal.setAttribute('aria-hidden', 'true');

  // Return focus to trigger
  modal.triggerElement.focus();
}
```

---

### 5. Missing Page Title

**What it is**: Page has no `<title>` or title is generic/duplicated.

**User Experience**: "Every page on this site says 'Home'. I have 5 tabs open and can't tell them apart. My screen reader announces the same thing for every page."

**Detection**:
- `<title>` element missing or empty
- All pages have same title
- Title doesn't describe page content

**WCAG**: 2.4.2 Page Titled (Level A)

**Fix**:
```html
<!-- BAD -->
<title>Home</title>
<title>My Website</title>
<title></title>

<!-- GOOD: Specific, unique titles -->
<title>Product Details - Blue Widget - Acme Store</title>
<title>Shopping Cart (3 items) - Acme Store</title>
<title>Order Confirmation #12345 - Acme Store</title>
```

Pattern: `Page Topic - Section - Site Name`

---

## High Impact Issues (Task Degraded)

### 6. Missing Skip Link

**What it is**: No mechanism to skip repetitive navigation.

**User Experience**: "Every single page, I have to Tab through 47 navigation links before I can get to the main content. On a site with lots of pages, this is exhausting."

**Detection**:
- First focusable element is in navigation
- No "Skip to content" link
- Main content far from start of focus order

**WCAG**: 2.4.1 Bypass Blocks (Level A)

**Fix**:
```html
<body>
  <!-- Skip link as very first element -->
  <a href="#main-content" class="skip-link">Skip to main content</a>

  <nav><!-- Navigation items --></nav>

  <main id="main-content" tabindex="-1">
    <!-- Main content -->
  </main>
</body>

<style>
.skip-link {
  position: absolute;
  left: -9999px;
}
.skip-link:focus {
  position: static;
  left: auto;
}
</style>
```

---

### 7. Missing or Wrong Heading Structure

**What it is**: Page lacks headings or heading levels are incorrect.

**User Experience**: "I press H to scan the page and nothing happens. I have to read the entire 2000-word article linearly to find what I need."

**Detection**:
- No `<h1>` on page
- Headings skip levels (h1 → h3)
- Headings used for styling only
- Important sections have no headings

**WCAG**: 1.3.1 Info and Relationships (Level A)

**Common Patterns**:
```html
<!-- BAD: No headings -->
<div class="big-text">Welcome to Our Site</div>
<div class="section-title">Products</div>

<!-- BAD: Wrong levels -->
<h1>Site Name</h1>
<h3>About Us</h3>  <!-- Should be h2 -->
<h4>Our Team</h4>  <!-- Should be h3 -->

<!-- BAD: Decorative headings -->
<h2>---</h2>
<h3>&nbsp;</h3>
```

**Fix**:
```html
<!-- GOOD: Logical hierarchy -->
<h1>Product Category: Electronics</h1>
  <h2>Smartphones</h2>
    <h3>iPhone 15</h3>
    <h3>Samsung Galaxy</h3>
  <h2>Laptops</h2>
    <h3>MacBook Pro</h3>
    <h3>ThinkPad</h3>
```

---

### 8. Ambiguous Link Text

**What it is**: Links have text that doesn't describe the destination.

**User Experience**: "I pulled up the links list and see 15 links all saying 'Click here', 'Read more', 'Learn more'. I have no idea where any of them go."

**Detection**:
- Links list shows repeated generic text
- Link text doesn't make sense out of context
- Icon-only links with no accessible name

**WCAG**: 2.4.4 Link Purpose (In Context) (Level A)

**Common Patterns**:
```html
<!-- BAD: Generic text -->
<a href="/product">Click here</a>
<a href="/article">Read more</a>
<a href="/signup">Learn more</a>

<!-- BAD: URL as text -->
<a href="/page">www.example.com/page</a>

<!-- BAD: Icon with no text -->
<a href="/cart"><i class="fa-shopping-cart"></i></a>
```

**Fix**:
```html
<!-- GOOD: Descriptive text -->
<a href="/product">View Blue Widget details</a>
<a href="/article">Read full article: Accessibility Tips</a>
<a href="/signup">Create your free account</a>

<!-- GOOD: Icon with aria-label -->
<a href="/cart" aria-label="Shopping cart (3 items)">
  <i class="fa-shopping-cart" aria-hidden="true"></i>
</a>

<!-- GOOD: Visually hidden descriptive text -->
<a href="/article">
  Read more<span class="visually-hidden"> about accessibility tips</span>
</a>
```

---

### 9. Missing Landmarks

**What it is**: Page lacks semantic landmark regions.

**User Experience**: "I can't jump to the main content or navigation. I have to arrow through everything to find where I am."

**Detection**:
- No `<main>`, `<nav>`, `<header>`, `<footer>` elements
- No ARIA landmark roles
- Landmark navigation shows nothing

**WCAG**: 1.3.1 Info and Relationships (Level A)

**Fix**:
```html
<body>
  <header role="banner">
    <nav role="navigation" aria-label="Main">
      <!-- Primary navigation -->
    </nav>
  </header>

  <main role="main">
    <!-- Main content -->
  </main>

  <aside role="complementary">
    <!-- Sidebar content -->
  </aside>

  <footer role="contentinfo">
    <!-- Footer content -->
  </footer>
</body>
```

Note: HTML5 elements (`<main>`, `<nav>`, etc.) have implicit roles, but explicit `role` improves compatibility.

---

### 10. Missing Image Alt Text

**What it is**: Images have no alt text or meaningless alt text.

**User Experience**: "I hear 'image' 47 times on this page but have no idea what any of them show. Are they decorative? Product photos? Important diagrams?"

**Detection**:
- `<img>` without `alt` attribute
- `alt=""` on informative images
- Alt text is filename or gibberish
- Decorative images not properly marked

**WCAG**: 1.1.1 Non-text Content (Level A)

**Fix**:
```html
<!-- Informative image: describe content -->
<img src="sunset.jpg" alt="Orange sunset over ocean with silhouetted palm trees">

<!-- Functional image: describe function -->
<img src="search-icon.png" alt="Search">

<!-- Decorative image: empty alt -->
<img src="decorative-border.png" alt="">
<!-- or -->
<img src="decorative-border.png" role="presentation">

<!-- Complex image: detailed description -->
<figure>
  <img src="chart.png" alt="Sales chart showing 45% growth">
  <figcaption>
    Q1 sales increased 45% compared to previous year, with
    strongest growth in electronics category.
  </figcaption>
</figure>
```

---

## Medium Impact Issues

### 11. Unlabeled Icon Buttons

**What it is**: Buttons with only icons, no accessible name.

**User Experience**: "I hear 'button' but have no idea what it does. Is it close? Save? Delete? I'm afraid to click it."

**Detection**:
- Screen reader announces only "button"
- No visible text, only icon
- No `aria-label` or accessible name

**WCAG**: 4.1.2 Name, Role, Value (Level A)

**Fix**:
```html
<!-- GOOD: aria-label -->
<button aria-label="Close dialog">
  <svg aria-hidden="true"><!-- X icon --></svg>
</button>

<!-- GOOD: Visually hidden text -->
<button>
  <svg aria-hidden="true"><!-- X icon --></svg>
  <span class="visually-hidden">Close dialog</span>
</button>

<!-- GOOD: title attribute (less preferred) -->
<button title="Close dialog">
  <svg><!-- X icon --></svg>
</button>
```

---

### 12. Missing Error Identification

**What it is**: Form errors not clearly identified or announced.

**User Experience**: "I submitted the form and something went wrong, but I have no idea what. I have to guess which field is wrong."

**Detection**:
- Error messages appear visually but not announced
- No association between error and field
- Form resets without explanation

**WCAG**: 3.3.1 Error Identification (Level A)

**Fix**:
```html
<!-- Error summary (announced with role="alert") -->
<div role="alert" aria-live="assertive">
  <h2>Please fix the following errors:</h2>
  <ul>
    <li><a href="#email">Email address is required</a></li>
    <li><a href="#password">Password must be at least 8 characters</a></li>
  </ul>
</div>

<!-- Individual field error -->
<label for="email">Email address</label>
<input type="email" id="email" aria-describedby="email-error" aria-invalid="true">
<span id="email-error" role="alert">Email address is required</span>
```

---

### 13. Focus Not Visible

**What it is**: No visible indication of which element has keyboard focus.

**User Experience**: "I'm tabbing through the page but can't tell where I am. I can hear what's focused but can't see it. (Note: This affects sighted keyboard users more than blind users, but is still a navigation issue.)"

**Detection**:
- `outline: none` in CSS without replacement
- Focus indicator too subtle
- Focus indicator removed on specific elements

**WCAG**: 2.4.7 Focus Visible (Level AA)

**Fix**:
```css
/* Don't do this */
*:focus {
  outline: none;
}

/* Do this instead */
*:focus {
  outline: 2px solid #005fcc;
  outline-offset: 2px;
}

/* Or with :focus-visible for mouse/keyboard distinction */
*:focus-visible {
  outline: 2px solid #005fcc;
  outline-offset: 2px;
}
```

---

### 14. Auto-Playing Media

**What it is**: Audio or video that plays automatically.

**User Experience**: "I opened the page and suddenly there's audio playing over my screen reader. I can't hear anything it's saying. I have to frantically search for a pause button."

**Detection**:
- Audio/video element with `autoplay` attribute
- No easy way to pause
- Background music playing

**WCAG**: 1.4.2 Audio Control (Level A)

**Fix**:
```html
<!-- No autoplay -->
<video src="intro.mp4" controls>
  <track kind="captions" src="captions.vtt">
</video>

<!-- If autoplay necessary, muted + pause control -->
<video autoplay muted controls>
  <source src="background.mp4">
</video>
```

---

### 15. Status Messages Not Announced

**What it is**: Dynamic content updates without notifying screen reader.

**User Experience**: "I added an item to my cart but nothing was announced. Did it work? I have no idea. I have to navigate to the cart to check."

**Detection**:
- Content updates visually
- No announcement occurs
- No live regions defined

**WCAG**: 4.1.3 Status Messages (Level AA)

**Fix**:
```html
<!-- Success message -->
<div role="status" aria-live="polite">
  Item added to cart successfully
</div>

<!-- Error message (more urgent) -->
<div role="alert" aria-live="assertive">
  Error: Item out of stock
</div>

<!-- Loading indicator -->
<div aria-live="polite" aria-busy="true">
  Loading search results...
</div>

<!-- When loaded -->
<div aria-live="polite">
  47 results found
</div>
```

---

## Low Impact Issues (Annoying but Workable)

### 16. Redundant Role Announcements

**What it is**: Element role announced multiple times.

**User Experience**: "This page says 'button button', 'link link' constantly. It's annoying and makes pages take twice as long to navigate."

**Detection**:
- "Button button" announcements
- "Link link" announcements
- Duplicate role information

**Causes**:
```html
<!-- BAD: role on native element -->
<button role="button">Submit</button>

<!-- BAD: aria-roledescription adding redundancy -->
<button aria-roledescription="button">Submit</button>
```

**Fix**:
```html
<!-- GOOD: Native element, no role needed -->
<button>Submit</button>

<!-- GOOD: Custom element, role appropriate -->
<div role="button" tabindex="0">Submit</div>
```

---

### 17. Missing Table Headers

**What it is**: Data tables without proper header associations.

**User Experience**: "This table has data but I can't tell what column I'm in. I hear numbers and dates but no context."

**Detection**:
- `<table>` without `<th>` elements
- Headers not associated with cells
- Complex table without `headers` attribute

**WCAG**: 1.3.1 Info and Relationships (Level A)

**Fix**:
```html
<!-- Simple table -->
<table>
  <caption>Product Pricing</caption>
  <thead>
    <tr>
      <th scope="col">Product</th>
      <th scope="col">Price</th>
      <th scope="col">Stock</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th scope="row">Widget A</th>
      <td>$19.99</td>
      <td>In stock</td>
    </tr>
  </tbody>
</table>

<!-- Complex table -->
<table>
  <tr>
    <th id="product">Product</th>
    <th id="q1">Q1</th>
    <th id="q2">Q2</th>
  </tr>
  <tr>
    <th id="widget">Widget</th>
    <td headers="widget q1">$100</td>
    <td headers="widget q2">$150</td>
  </tr>
</table>
```

---

### 18. Decorative Images Not Hidden

**What it is**: Decorative images announced by screen reader.

**User Experience**: "Image, image, image, image — this page has 20 decorative borders and icons that add nothing but noise to my experience."

**Detection**:
- Decorative images with non-empty alt
- Icons that convey no information
- Background images exposed to assistive tech

**Fix**:
```html
<!-- Hide decorative images -->
<img src="decorative.png" alt="">
<img src="decorative.png" role="presentation">

<!-- Hide icon inside labeled element -->
<button>
  <i class="fa-search" aria-hidden="true"></i>
  Search
</button>

<!-- CSS background (automatically hidden) -->
<div style="background-image: url('decorative.png')">
  Content here
</div>
```

---

## Issue Template for Agent Reports

When reporting issues, use this format:

```markdown
## Issue: [Brief description]

**User Impact**: [How this affects a blind user completing tasks]

**What I Heard**: "[Screen reader announcement]"

**Expected**: "[What should have been announced]"

**Location**: [Element selector or description]

**WCAG Criterion**: [e.g., 1.1.1 Non-text Content (Level A)]

**Severity**: [Critical / High / Medium / Low]

**How to Fix**:
[Specific code fix or approach]
```

Example:

```markdown
## Issue: Submit button has no accessible name

**User Impact**: User cannot identify the form submission button,
making checkout impossible without guessing.

**What I Heard**: "button"

**Expected**: "Submit order, button" or similar

**Location**: Form submit button on checkout page

**WCAG Criterion**: 4.1.2 Name, Role, Value (Level A)

**Severity**: Critical (blocks task completion)

**How to Fix**:
Add text content to the button: `<button>Submit Order</button>`
Or if icon-only: `<button aria-label="Submit order"><svg>...</svg></button>`
```
