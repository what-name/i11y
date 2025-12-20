/**
 * Issue Templates for WCAG 2.1 AA Rules
 * 
 * Provides human-readable explanations for all axe-core rules.
 * Used to generate actionable, understandable accessibility reports.
 */

/**
 * WCAG Success Criteria mapping
 * Format: criterion number -> { title, level, description }
 */
export const WCAG_CRITERIA = {
  '1.1.1': { title: 'Non-text Content', level: 'A', description: 'All non-text content has a text alternative' },
  '1.2.1': { title: 'Audio-only and Video-only', level: 'A', description: 'Alternatives for time-based media' },
  '1.2.2': { title: 'Captions (Prerecorded)', level: 'A', description: 'Captions are provided for prerecorded audio' },
  '1.2.3': { title: 'Audio Description', level: 'A', description: 'Audio description or media alternative' },
  '1.3.1': { title: 'Info and Relationships', level: 'A', description: 'Information and relationships are programmatically determinable' },
  '1.3.2': { title: 'Meaningful Sequence', level: 'A', description: 'Content order is meaningful when linearized' },
  '1.3.3': { title: 'Sensory Characteristics', level: 'A', description: 'Instructions don\'t rely solely on sensory characteristics' },
  '1.3.4': { title: 'Orientation', level: 'AA', description: 'Content is not restricted to a single display orientation' },
  '1.3.5': { title: 'Identify Input Purpose', level: 'AA', description: 'Input field purpose can be programmatically determined' },
  '1.4.1': { title: 'Use of Color', level: 'A', description: 'Color is not the only visual means of conveying information' },
  '1.4.2': { title: 'Audio Control', level: 'A', description: 'Audio that plays automatically can be controlled' },
  '1.4.3': { title: 'Contrast (Minimum)', level: 'AA', description: 'Text has contrast ratio of at least 4.5:1 (3:1 for large text)' },
  '1.4.4': { title: 'Resize Text', level: 'AA', description: 'Text can be resized up to 200% without loss of functionality' },
  '1.4.5': { title: 'Images of Text', level: 'AA', description: 'Text is used instead of images of text where possible' },
  '1.4.10': { title: 'Reflow', level: 'AA', description: 'Content reflows without horizontal scrolling at 320px width' },
  '1.4.11': { title: 'Non-text Contrast', level: 'AA', description: 'UI components have contrast ratio of at least 3:1' },
  '1.4.12': { title: 'Text Spacing', level: 'AA', description: 'Text spacing can be adjusted without loss of content' },
  '1.4.13': { title: 'Content on Hover/Focus', level: 'AA', description: 'Additional content on hover/focus is dismissible and hoverable' },
  '2.1.1': { title: 'Keyboard', level: 'A', description: 'All functionality is available from keyboard' },
  '2.1.2': { title: 'No Keyboard Trap', level: 'A', description: 'Keyboard focus can be moved away from any component' },
  '2.1.3': { title: 'Keyboard (No Exception)', level: 'AAA', description: 'All functionality is available from keyboard without exception' },
  '2.1.4': { title: 'Character Key Shortcuts', level: 'A', description: 'Single-key shortcuts can be turned off or remapped' },
  '2.2.1': { title: 'Timing Adjustable', level: 'A', description: 'Time limits can be turned off, adjusted, or extended' },
  '2.2.2': { title: 'Pause, Stop, Hide', level: 'A', description: 'Moving, blinking content can be paused, stopped, or hidden' },
  '2.3.1': { title: 'Three Flashes', level: 'A', description: 'Content does not flash more than 3 times per second' },
  '2.4.1': { title: 'Bypass Blocks', level: 'A', description: 'Mechanism to bypass repeated blocks of content' },
  '2.4.2': { title: 'Page Titled', level: 'A', description: 'Pages have descriptive titles' },
  '2.4.3': { title: 'Focus Order', level: 'A', description: 'Focus order preserves meaning and operability' },
  '2.4.4': { title: 'Link Purpose (In Context)', level: 'A', description: 'Link purpose can be determined from link text or context' },
  '2.4.5': { title: 'Multiple Ways', level: 'AA', description: 'Multiple ways to locate pages within a set' },
  '2.4.6': { title: 'Headings and Labels', level: 'AA', description: 'Headings and labels describe topic or purpose' },
  '2.4.7': { title: 'Focus Visible', level: 'AA', description: 'Keyboard focus indicator is visible' },
  '2.5.1': { title: 'Pointer Gestures', level: 'A', description: 'Multipoint gestures have single-pointer alternatives' },
  '2.5.2': { title: 'Pointer Cancellation', level: 'A', description: 'Single-pointer actions can be cancelled' },
  '2.5.3': { title: 'Label in Name', level: 'A', description: 'Accessible name contains visible label text' },
  '2.5.4': { title: 'Motion Actuation', level: 'A', description: 'Motion-activated functions have UI alternatives' },
  '3.1.1': { title: 'Language of Page', level: 'A', description: 'Default language of page is programmatically determinable' },
  '3.1.2': { title: 'Language of Parts', level: 'AA', description: 'Language of passages is programmatically determinable' },
  '3.2.1': { title: 'On Focus', level: 'A', description: 'Focus does not trigger unexpected context changes' },
  '3.2.2': { title: 'On Input', level: 'A', description: 'Input does not trigger unexpected context changes' },
  '3.3.1': { title: 'Error Identification', level: 'A', description: 'Input errors are identified and described' },
  '3.3.2': { title: 'Labels or Instructions', level: 'A', description: 'Labels or instructions are provided for user input' },
  '3.3.3': { title: 'Error Suggestion', level: 'AA', description: 'Error correction suggestions are provided when known' },
  '3.3.4': { title: 'Error Prevention (Legal)', level: 'AA', description: 'Legal/financial submissions are reversible, verified, or confirmed' },
  '4.1.1': { title: 'Parsing', level: 'A', description: 'No significant HTML/XHTML parsing errors' },
  '4.1.2': { title: 'Name, Role, Value', level: 'A', description: 'UI components have accessible name, role, and state' },
  '4.1.3': { title: 'Status Messages', level: 'AA', description: 'Status messages can be programmatically determined' },
};

/**
 * Human-readable issue templates for each axe-core rule
 * 
 * Each template includes:
 * - title: Short, action-oriented title
 * - category: Grouping for report organization
 * - what: What's wrong (for non-technical readers)
 * - why: Why it matters for users
 * - fix: How to fix it (actionable)
 * - extractDetails: Optional function to extract specific values from Axe data
 */
export const ISSUE_TEMPLATES = {
  // ═══════════════════════════════════════════════════════════════════════════
  // TEXT ALTERNATIVES (WCAG 1.1.1)
  // ═══════════════════════════════════════════════════════════════════════════
  
  'image-alt': {
    title: 'Images Missing Alt Text',
    category: 'Text Alternatives',
    what: 'Images on your site have no alternative text description.',
    why: 'Screen reader users cannot understand what these images show. Search engines also rely on alt text.',
    fix: 'Add descriptive alt attributes to all <img> elements. Use alt="" for decorative images.',
    extractDetails: (node) => {
      const src = node.html?.match(/src="([^"]+)"/)?.[1];
      return src ? `Image: ${src.split('/').pop()}` : null;
    }
  },
  
  'area-alt': {
    title: 'Image Map Areas Missing Alt Text',
    category: 'Text Alternatives',
    what: 'Clickable areas in image maps have no alternative text.',
    why: 'Screen reader users cannot navigate image maps without text descriptions for each area.',
    fix: 'Add alt attributes to all <area> elements describing where each link goes.'
  },
  
  'input-image-alt': {
    title: 'Image Buttons Missing Alt Text',
    category: 'Text Alternatives',
    what: 'Image submit buttons (<input type="image">) have no alternative text.',
    why: 'Screen reader users won\'t know what action the button performs.',
    fix: 'Add alt attribute describing the button action, e.g., alt="Submit form" or alt="Search".'
  },
  
  'object-alt': {
    title: 'Embedded Objects Missing Alt Text',
    category: 'Text Alternatives',
    what: '<object> elements have no alternative text.',
    why: 'Users who can\'t see or interact with the embedded content have no fallback.',
    fix: 'Add alternative text content inside the <object> element for when the object cannot load.'
  },
  
  'role-img-alt': {
    title: 'Elements with role="img" Missing Alt Text',
    category: 'Text Alternatives',
    what: 'Elements marked as images (role="img") have no accessible name.',
    why: 'Screen readers announce these as images but cannot describe them.',
    fix: 'Add aria-label or aria-labelledby to elements with role="img".'
  },
  
  'svg-img-alt': {
    title: 'SVG Images Missing Alt Text',
    category: 'Text Alternatives',
    what: 'SVG elements used as images have no accessible name.',
    why: 'Screen reader users cannot understand what the SVG represents.',
    fix: 'Add <title> element inside SVG, or use aria-label on the SVG element.'
  },
  
  'video-caption': {
    title: 'Videos Missing Captions',
    category: 'Text Alternatives',
    what: 'Video elements may not have captions.',
    why: 'Deaf and hard-of-hearing users cannot access audio content. Captions also help in noisy environments.',
    fix: 'Add <track kind="captions"> to video elements with synchronized captions.'
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // STRUCTURE & SEMANTICS (WCAG 1.3.1)
  // ═══════════════════════════════════════════════════════════════════════════
  
  'aria-required-children': {
    title: 'ARIA Elements Missing Required Children',
    category: 'Structure',
    what: 'Elements with ARIA roles are missing required child elements.',
    why: 'Screen readers expect specific parent-child relationships. Incorrect structure breaks navigation.',
    fix: 'Ensure ARIA containers have proper child roles. For example: role="list" requires role="listitem" children; role="table" requires role="row" children.',
    extractDetails: (node) => {
      const role = node.html?.match(/role="([^"]+)"/)?.[1];
      return role ? `Container has role="${role}"` : null;
    }
  },
  
  'aria-required-parent': {
    title: 'ARIA Elements Missing Required Parent',
    category: 'Structure',
    what: 'Elements with ARIA roles are not inside required parent containers.',
    why: 'Screen readers cannot determine context without proper parent-child relationships.',
    fix: 'Wrap ARIA elements in proper parent containers. For example: role="listitem" must be inside role="list"; role="cell" must be inside role="row".'
  },
  
  'list': {
    title: 'List Structure Invalid',
    category: 'Structure',
    what: '<ul> or <ol> elements contain non-list content.',
    why: 'Screen readers announce list item counts. Invalid structure causes incorrect announcements.',
    fix: 'Only use <li> elements as direct children of <ul> or <ol>.'
  },
  
  'listitem': {
    title: 'List Items Outside List',
    category: 'Structure',
    what: '<li> elements are not inside <ul> or <ol> containers.',
    why: 'Screen readers cannot announce these as list items without proper container.',
    fix: 'Wrap <li> elements in <ul> or <ol> containers.'
  },
  
  'definition-list': {
    title: 'Definition List Structure Invalid',
    category: 'Structure',
    what: '<dl> elements have invalid structure.',
    why: 'Screen readers cannot properly announce definition list relationships.',
    fix: 'Only use <dt> and <dd> elements as direct children of <dl>.'
  },
  
  'dlitem': {
    title: 'Definition Items Outside List',
    category: 'Structure',
    what: '<dt> or <dd> elements are not inside <dl> containers.',
    why: 'Screen readers cannot announce term-definition relationships without proper container.',
    fix: 'Wrap <dt> and <dd> elements in a <dl> container.'
  },
  
  'td-headers-attr': {
    title: 'Table Cell Headers Invalid',
    category: 'Structure',
    what: 'Table cells reference headers that don\'t exist.',
    why: 'Screen readers cannot associate data cells with their headers.',
    fix: 'Ensure headers attribute values match actual <th> element IDs in the same table.'
  },
  
  'th-has-data-cells': {
    title: 'Table Headers Without Data',
    category: 'Structure',
    what: 'Table headers (<th>) don\'t describe any data cells.',
    why: 'Orphan headers confuse screen reader navigation.',
    fix: 'Remove empty headers or ensure each header is associated with data cells.'
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // FORMS & INPUTS (WCAG 3.3.2, 4.1.2)
  // ═══════════════════════════════════════════════════════════════════════════
  
  'label': {
    title: 'Form Fields Missing Labels',
    category: 'Forms',
    what: 'Form inputs have no associated <label> element.',
    why: 'Screen reader users won\'t know what information to enter in the field.',
    fix: 'Add <label for="inputId"> elements or use aria-label/aria-labelledby.'
  },
  
  'select-name': {
    title: 'Dropdown Menus Missing Labels',
    category: 'Forms',
    what: '<select> dropdown elements have no accessible name.',
    why: 'Screen reader users won\'t know what the dropdown is for.',
    fix: 'Add <label for="selectId"> or aria-label to select elements.'
  },
  
  'button-name': {
    title: 'Buttons Missing Text',
    category: 'Forms',
    what: 'Button elements have no discernible text.',
    why: 'Screen reader users won\'t know what action the button performs.',
    fix: 'Add visible text, aria-label, or aria-labelledby to buttons.'
  },
  
  'input-button-name': {
    title: 'Input Buttons Missing Labels',
    category: 'Forms',
    what: 'Submit/reset buttons have no accessible name.',
    why: 'Screen reader users won\'t know what action the button performs.',
    fix: 'Add value attribute to input buttons, e.g., <input type="submit" value="Send Message">.'
  },
  
  'aria-input-field-name': {
    title: 'ARIA Input Fields Missing Labels',
    category: 'Forms',
    what: 'Custom form controls (role="textbox", "searchbox", etc.) have no accessible name.',
    why: 'Screen reader users cannot identify the purpose of these inputs.',
    fix: 'Add aria-label or aria-labelledby to custom input controls.'
  },
  
  'form-field-multiple-labels': {
    title: 'Form Fields Have Multiple Labels',
    category: 'Forms',
    what: 'Form inputs have multiple <label> elements.',
    why: 'Multiple labels can confuse screen readers and cause inconsistent announcements.',
    fix: 'Use only one <label> per input. Combine label text if needed.'
  },
  
  'autocomplete-valid': {
    title: 'Invalid Autocomplete Attribute',
    category: 'Forms',
    what: 'Form fields have invalid or inappropriate autocomplete values.',
    why: 'Proper autocomplete helps users with cognitive disabilities and password managers.',
    fix: 'Use standard autocomplete values like "name", "email", "tel", "street-address".'
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // ARIA ATTRIBUTES (WCAG 4.1.2)
  // ═══════════════════════════════════════════════════════════════════════════
  
  'aria-allowed-attr': {
    title: 'Invalid ARIA Attributes',
    category: 'ARIA',
    what: 'Elements have ARIA attributes not allowed for their role.',
    why: 'Invalid ARIA can override native semantics and confuse screen readers.',
    fix: 'Remove ARIA attributes not supported by the element\'s role. Check WAI-ARIA specification.'
  },
  
  'aria-required-attr': {
    title: 'Missing Required ARIA Attributes',
    category: 'ARIA',
    what: 'Elements with ARIA roles are missing required attributes.',
    why: 'Screen readers cannot properly announce element state without required attributes.',
    fix: 'Add required ARIA attributes. E.g., role="checkbox" requires aria-checked.'
  },
  
  'aria-roles': {
    title: 'Invalid ARIA Role',
    category: 'ARIA',
    what: 'Elements use invalid or misspelled ARIA roles.',
    why: 'Screen readers will ignore invalid roles, losing semantic meaning.',
    fix: 'Use valid ARIA role values. Check spelling. "section" is not a valid role; use "region".',
    extractDetails: (node) => {
      const role = node.html?.match(/role="([^"]+)"/)?.[1];
      return role ? `Invalid role: "${role}"` : null;
    }
  },
  
  'aria-valid-attr': {
    title: 'Invalid ARIA Attribute Names',
    category: 'ARIA',
    what: 'Elements have misspelled or non-existent ARIA attributes.',
    why: 'Invalid attributes are ignored by assistive technology.',
    fix: 'Check ARIA attribute spelling. Use aria-labelledby, not aria-labeledby.'
  },
  
  'aria-valid-attr-value': {
    title: 'Invalid ARIA Attribute Values',
    category: 'ARIA',
    what: 'ARIA attributes have invalid values.',
    why: 'Invalid values may cause unexpected screen reader behavior.',
    fix: 'Use valid values for ARIA attributes. E.g., aria-hidden must be "true" or "false".'
  },
  
  'aria-prohibited-attr': {
    title: 'Prohibited ARIA Attributes',
    category: 'ARIA',
    what: 'Elements have ARIA attributes that are prohibited for their role.',
    why: 'Prohibited attributes can conflict with native semantics.',
    fix: 'Remove prohibited ARIA attributes from elements.'
  },
  
  'aria-hidden-body': {
    title: 'Page Hidden from Screen Readers',
    category: 'ARIA',
    what: 'The <body> element has aria-hidden="true".',
    why: 'This hides the entire page from screen reader users!',
    fix: 'Remove aria-hidden="true" from the <body> element immediately.'
  },
  
  'aria-hidden-focus': {
    title: 'Hidden Elements Receive Focus',
    category: 'ARIA',
    what: 'Elements with aria-hidden="true" contain focusable elements.',
    why: 'Users can focus hidden elements, causing confusion when nothing is announced.',
    fix: 'Add tabindex="-1" to focusable elements inside aria-hidden containers, or remove aria-hidden.'
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // LINKS & NAVIGATION (WCAG 2.4.4)
  // ═══════════════════════════════════════════════════════════════════════════
  
  'link-name': {
    title: 'Links Missing Text',
    category: 'Links',
    what: 'Links have no discernible text content.',
    why: 'Screen reader users won\'t know where the link goes.',
    fix: 'Add visible text, aria-label, or ensure images inside links have alt text.'
  },
  
  'link-in-text-block': {
    title: 'Links Not Distinguishable',
    category: 'Links',
    what: 'Links in text blocks rely only on color to be identified.',
    why: 'Color-blind users cannot distinguish links from surrounding text.',
    fix: 'Add underline, bold, or other non-color visual indicator to links.'
  },
  
  'bypass': {
    title: 'No Skip Navigation Link',
    category: 'Navigation',
    what: 'Page has no mechanism to skip repeated navigation.',
    why: 'Keyboard users must tab through all nav items on every page.',
    fix: 'Add a "Skip to main content" link at the beginning of the page.'
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // KEYBOARD ACCESS (WCAG 2.1.1)
  // ═══════════════════════════════════════════════════════════════════════════
  
  'scrollable-region-focusable': {
    title: 'Scrollable Areas Not Keyboard Accessible',
    category: 'Keyboard',
    what: 'Scrollable content areas cannot be reached by keyboard.',
    why: 'Keyboard users cannot scroll to see all content.',
    fix: 'Add tabindex="0" to scrollable containers to make them focusable.'
  },
  
  'frame-focusable-content': {
    title: 'Frame Content Not Focusable',
    category: 'Keyboard',
    what: 'Frames with focusable content have tabindex="-1".',
    why: 'Keyboard users cannot access interactive content inside the frame.',
    fix: 'Remove tabindex="-1" from frames containing focusable elements.'
  },
  
  'nested-interactive': {
    title: 'Nested Interactive Elements',
    category: 'Keyboard',
    what: 'Interactive elements are nested inside other interactive elements.',
    why: 'Screen readers may not announce nested controls; focus behavior is unpredictable.',
    fix: 'Don\'t nest buttons, links, or form controls inside each other.'
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // COLOR & CONTRAST (WCAG 1.4.3)
  // ═══════════════════════════════════════════════════════════════════════════
  
  'color-contrast': {
    title: 'Insufficient Color Contrast',
    category: 'Color',
    what: 'Text does not have enough contrast against its background.',
    why: 'Low vision users and users in bright environments cannot read the text.',
    fix: 'Increase contrast to at least 4.5:1 for normal text, 3:1 for large text (18pt+ or 14pt bold).',
    extractDetails: (node) => {
      // Try structured data first (from axe node.any[].data)
      if (node.data) {
        const d = node.data;
        if (d.contrastRatio) {
          const ratio = d.contrastRatio.toFixed(2);
          const needed = d.expectedContrastRatio || 4.5;
          let detail = `Current: ${ratio}:1 (need ${needed}:1)`;
          if (d.fgColor && d.bgColor) {
            detail += ` | Colors: ${d.fgColor} on ${d.bgColor}`;
          }
          return detail;
        }
      }
      // Fallback: Extract from failure summary text
      const match = node.failureSummary?.match(/contrast ratio of ([\d.]+)/i);
      if (match) {
        return `Current: ${match[1]}:1 (need 4.5:1)`;
      }
      return null;
    }
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // TIMING & MOTION (WCAG 2.2.1, 2.2.2)
  // ═══════════════════════════════════════════════════════════════════════════
  
  'blink': {
    title: 'Blinking Content',
    category: 'Timing',
    what: 'Page uses the deprecated <blink> element.',
    why: 'Blinking content is distracting and can trigger seizures.',
    fix: 'Remove <blink> elements. Use CSS animations with user-controllable pausing if animation is needed.'
  },
  
  'marquee': {
    title: 'Scrolling Marquee Content',
    category: 'Timing',
    what: 'Page uses the deprecated <marquee> element.',
    why: 'Auto-scrolling content is difficult to read and cannot be paused.',
    fix: 'Remove <marquee> elements. Display content statically or provide pause controls.'
  },
  
  'meta-refresh': {
    title: 'Auto-Refresh Enabled',
    category: 'Timing',
    what: 'Page automatically refreshes or redirects using <meta http-equiv="refresh">.',
    why: 'Auto-refresh disorients users and can cause loss of work.',
    fix: 'Remove auto-refresh. Use server-side redirects (301/302) for redirects.'
  },
  
  'no-autoplay-audio': {
    title: 'Audio Autoplays',
    category: 'Timing',
    what: 'Audio or video elements autoplay sound for more than 3 seconds.',
    why: 'Unexpected audio interferes with screen readers and startles users.',
    fix: 'Don\'t autoplay audio, or provide controls to stop/mute within 3 seconds.'
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // LANGUAGE (WCAG 3.1.1, 3.1.2)
  // ═══════════════════════════════════════════════════════════════════════════
  
  'html-has-lang': {
    title: 'Page Missing Language',
    category: 'Language',
    what: 'HTML document has no lang attribute.',
    why: 'Screen readers cannot use correct pronunciation without language specification.',
    fix: 'Add lang attribute to <html> element, e.g., <html lang="en">.'
  },
  
  'html-lang-valid': {
    title: 'Invalid Page Language',
    category: 'Language',
    what: 'HTML lang attribute has an invalid value.',
    why: 'Screen readers cannot determine correct pronunciation.',
    fix: 'Use valid language codes: "en" for English, "es" for Spanish, "de" for German, etc.'
  },
  
  'valid-lang': {
    title: 'Invalid Language Attribute',
    category: 'Language',
    what: 'Elements have invalid lang attribute values.',
    why: 'Screen readers cannot switch pronunciation for content in other languages.',
    fix: 'Use valid BCP 47 language tags (e.g., "en", "en-US", "fr-CA").'
  },
  
  'html-xml-lang-mismatch': {
    title: 'Language Attribute Mismatch',
    category: 'Language',
    what: 'HTML lang and xml:lang attributes have different values.',
    why: 'Conflicting language declarations cause unpredictable behavior.',
    fix: 'Ensure lang and xml:lang attributes have the same value, or remove xml:lang.'
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // ZOOM & RESIZING (WCAG 1.4.4, 1.4.12)
  // ═══════════════════════════════════════════════════════════════════════════
  
  'meta-viewport': {
    title: 'Zoom/Scaling Disabled',
    category: 'Zoom',
    what: 'Viewport meta tag prevents users from zooming.',
    why: 'Users with low vision cannot enlarge content to read it.',
    fix: 'Remove user-scalable=no and maximum-scale from viewport meta tag.'
  },
  
  'avoid-inline-spacing': {
    title: 'Fixed Text Spacing',
    category: 'Zoom',
    what: 'Inline styles set fixed text spacing that can\'t be overridden.',
    why: 'Users with dyslexia may need to adjust letter/word spacing.',
    fix: 'Use CSS classes instead of inline styles for text spacing. Allow user stylesheets to override.'
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // DOCUMENT STRUCTURE
  // ═══════════════════════════════════════════════════════════════════════════
  
  'document-title': {
    title: 'Page Missing Title',
    category: 'Document',
    what: 'HTML document has no <title> element or title is empty.',
    why: 'Screen readers announce the title when page loads. Bookmarks and tabs need titles.',
    fix: 'Add descriptive <title> element in <head>, e.g., <title>Products - Company Name</title>.'
  },
  
  'frame-title': {
    title: 'Frames Missing Titles',
    category: 'Document',
    what: 'Iframe or frame elements have no title attribute.',
    why: 'Screen readers cannot describe the frame\'s purpose.',
    fix: 'Add title attribute describing the frame content, e.g., <iframe title="Video player">.'
  },
  
  'frame-title-unique': {
    title: 'Duplicate Frame Titles',
    category: 'Document',
    what: 'Multiple frames have the same title.',
    why: 'Users cannot distinguish between frames with identical titles.',
    fix: 'Give each frame a unique, descriptive title.'
  },
  
  'duplicate-id-aria': {
    title: 'Duplicate IDs',
    category: 'Document',
    what: 'Multiple elements share the same ID used by ARIA.',
    why: 'ARIA references (aria-labelledby, aria-describedby) point to wrong elements.',
    fix: 'Ensure all ID values are unique within the page.'
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // ARIA NAMES
  // ═══════════════════════════════════════════════════════════════════════════
  
  'aria-command-name': {
    title: 'ARIA Commands Missing Names',
    category: 'ARIA',
    what: 'Elements with role="button", "link", or "menuitem" have no accessible name.',
    why: 'Screen reader users cannot identify the purpose of these controls.',
    fix: 'Add visible text, aria-label, or aria-labelledby.'
  },
  
  'aria-meter-name': {
    title: 'Meters Missing Labels',
    category: 'ARIA',
    what: 'Elements with role="meter" have no accessible name.',
    why: 'Screen reader users cannot understand what the meter measures.',
    fix: 'Add aria-label or aria-labelledby to meter elements.'
  },
  
  'aria-progressbar-name': {
    title: 'Progress Bars Missing Labels',
    category: 'ARIA',
    what: 'Elements with role="progressbar" have no accessible name.',
    why: 'Screen reader users cannot understand what is loading/progressing.',
    fix: 'Add aria-label describing the process, e.g., aria-label="Uploading file".'
  },
  
  'aria-toggle-field-name': {
    title: 'Toggle Controls Missing Labels',
    category: 'ARIA',
    what: 'Toggle elements (checkbox, switch, radio) have no accessible name.',
    why: 'Screen reader users cannot identify these controls.',
    fix: 'Add aria-label or associate with a label element.'
  },
  
  'aria-tooltip-name': {
    title: 'Tooltips Missing Labels',
    category: 'ARIA',
    what: 'Elements with role="tooltip" have no accessible name.',
    why: 'Screen reader users cannot read tooltip content.',
    fix: 'Ensure tooltip elements have text content or aria-label.'
  },

  'summary-name': {
    title: 'Summary Elements Missing Text',
    category: 'Structure',
    what: '<summary> elements have no discernible text.',
    why: 'Screen reader users cannot identify what the disclosure widget contains.',
    fix: 'Add visible text to <summary> elements.'
  },
  
  'server-side-image-map': {
    title: 'Server-Side Image Map',
    category: 'Keyboard',
    what: 'Page uses server-side image maps.',
    why: 'Keyboard users cannot select specific regions without mouse coordinates.',
    fix: 'Convert to client-side image map with <map> and <area> elements, or use regular links.'
  },

  'aria-braille-equivalent': {
    title: 'Braille Labels Missing Text Equivalent',
    category: 'ARIA',
    what: 'Braille ARIA attributes have no non-braille equivalent.',
    why: 'Users without braille displays cannot access this content.',
    fix: 'Ensure aria-braillelabel has corresponding aria-label.'
  },
  
  'aria-conditional-attr': {
    title: 'ARIA Attributes Used Incorrectly',
    category: 'ARIA',
    what: 'ARIA attributes are not used as specified for the element\'s role.',
    why: 'Incorrect ARIA usage can confuse assistive technology.',
    fix: 'Review ARIA attribute usage against the specification for the element\'s role.'
  },
  
  'aria-deprecated-role': {
    title: 'Deprecated ARIA Role',
    category: 'ARIA',
    what: 'Elements use deprecated ARIA roles.',
    why: 'Deprecated roles may not be supported by all screen readers.',
    fix: 'Replace deprecated roles with current equivalents.'
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // BEST PRACTICES (Not WCAG violations, but recommended)
  // ═══════════════════════════════════════════════════════════════════════════
  
  'aria-allowed-role': {
    title: 'Inappropriate ARIA Role',
    category: 'Best Practice',
    what: 'Elements have ARIA roles that are not appropriate for the element type.',
    why: 'While not invalid, some role/element combinations are unusual and may confuse users.',
    fix: 'Consider using a more appropriate element or remove the role if unnecessary.',
    isBestPractice: true
  },
  
  'empty-heading': {
    title: 'Empty Headings',
    category: 'Best Practice',
    what: 'Heading elements (<h1>-<h6>) have no visible text.',
    why: 'Screen readers announce headings but have nothing to read.',
    fix: 'Add text to headings or remove empty heading elements.',
    isBestPractice: true
  },
  
  'empty-table-header': {
    title: 'Empty Table Headers',
    category: 'Best Practice',
    what: 'Table header cells (<th>) have no visible text.',
    why: 'Screen readers announce headers but have nothing to describe the column/row.',
    fix: 'Add text to headers. Use scope="col" or scope="row" for context.',
    isBestPractice: true
  },
  
  'heading-order': {
    title: 'Heading Order Skipped',
    category: 'Best Practice',
    what: 'Heading levels are skipped (e.g., h1 followed by h3).',
    why: 'Skipped headings make document structure confusing for screen reader users.',
    fix: 'Use sequential heading levels: h1 → h2 → h3, not h1 → h3.',
    isBestPractice: true
  },
  
  'region': {
    title: 'Content Outside Landmarks',
    category: 'Best Practice',
    what: 'Page content is not contained within landmark regions.',
    why: 'Screen reader users use landmarks to navigate. Content outside landmarks is harder to find.',
    fix: 'Wrap all content in landmark regions: `<header>`, `<nav>`, `<main>`, `<footer>`, or `role="region"`.',
    isBestPractice: true
  },
  
  'landmark-one-main': {
    title: 'Page Missing Main Landmark',
    category: 'Best Practice',
    what: 'Page has no <main> element or role="main".',
    why: 'Screen reader users cannot jump directly to main content.',
    fix: 'Add <main> element around primary page content.',
    isBestPractice: true
  },
  
  'landmark-unique': {
    title: 'Duplicate Landmarks',
    category: 'Best Practice',
    what: 'Multiple landmarks of the same type have no unique labels.',
    why: 'Screen reader users cannot distinguish between identical landmarks.',
    fix: 'Add aria-label to distinguish landmarks, e.g., aria-label="Primary navigation".',
    isBestPractice: true
  },
  
  'landmark-no-duplicate-banner': {
    title: 'Multiple Banner Landmarks',
    category: 'Best Practice',
    what: 'Page has multiple <header> elements or role="banner".',
    why: 'There should be only one page-level banner.',
    fix: 'Use only one <header> at page level. Nest others inside <article> or <section>.',
    isBestPractice: true
  },
  
  'landmark-no-duplicate-contentinfo': {
    title: 'Multiple Footer Landmarks',
    category: 'Best Practice',
    what: 'Page has multiple <footer> elements or role="contentinfo".',
    why: 'There should be only one page-level footer.',
    fix: 'Use only one <footer> at page level. Nest others inside <article> or <section>.',
    isBestPractice: true
  },
  
  'landmark-no-duplicate-main': {
    title: 'Multiple Main Landmarks',
    category: 'Best Practice',
    what: 'Page has multiple <main> elements.',
    why: 'There should be only one main content region.',
    fix: 'Use only one <main> element per page.',
    isBestPractice: true
  },
  
  'page-has-heading-one': {
    title: 'Page Missing H1',
    category: 'Best Practice',
    what: 'Page has no <h1> heading.',
    why: 'H1 provides the main topic; screen reader users expect it.',
    fix: 'Add an <h1> element describing the page\'s main topic.',
    isBestPractice: true
  },
  
  'accesskeys': {
    title: 'Duplicate Access Keys',
    category: 'Best Practice',
    what: 'Multiple elements share the same accesskey value.',
    why: 'Only one element will receive focus; others are inaccessible via that key.',
    fix: 'Ensure each accesskey value is unique.',
    isBestPractice: true
  },
  
  'aria-dialog-name': {
    title: 'Dialogs Missing Labels',
    category: 'Best Practice',
    what: 'Dialog elements have no accessible name.',
    why: 'Screen reader users won\'t know the purpose of the dialog.',
    fix: 'Add aria-label or aria-labelledby referencing the dialog title.',
    isBestPractice: true
  },
  
  'aria-text': {
    title: 'role="text" Has Focusable Children',
    category: 'Best Practice',
    what: 'Elements with role="text" contain focusable elements.',
    why: 'role="text" should only contain static text.',
    fix: 'Remove role="text" or move focusable elements outside.',
    isBestPractice: true
  },
  
  'aria-treeitem-name': {
    title: 'Tree Items Missing Labels',
    category: 'Best Practice',
    what: 'Tree item elements have no accessible name.',
    why: 'Screen reader users cannot identify tree navigation items.',
    fix: 'Add visible text or aria-label to treeitem elements.',
    isBestPractice: true
  },
  
  'image-redundant-alt': {
    title: 'Redundant Image Alt Text',
    category: 'Best Practice',
    what: 'Image alt text duplicates adjacent text content.',
    why: 'Screen readers announce the same content twice, which is redundant.',
    fix: 'Use alt="" for images next to identical text, or remove duplicate text.',
    isBestPractice: true
  },
  
  'label-title-only': {
    title: 'Labels Using Only Title',
    category: 'Best Practice',
    what: 'Form fields are labeled only with title attribute.',
    why: 'Title attribute is not reliably announced by all screen readers.',
    fix: 'Use visible <label> elements instead of title attribute.',
    isBestPractice: true
  },
  
  'scope-attr-valid': {
    title: 'Invalid Scope Attribute',
    category: 'Best Practice',
    what: 'Table cells use invalid scope attribute values.',
    why: 'Invalid scope breaks table header associations.',
    fix: 'Use scope="row", scope="col", scope="rowgroup", or scope="colgroup".',
    isBestPractice: true
  },
  
  'table-duplicate-name': {
    title: 'Tables With Duplicate Names',
    category: 'Best Practice',
    what: 'Table caption/summary duplicates other content.',
    why: 'Screen readers announce redundant information.',
    fix: 'Remove duplicate captions or summaries.',
    isBestPractice: true
  },
  
  'table-fake-caption': {
    title: 'Fake Table Caption',
    category: 'Best Practice',
    what: 'Table uses first row as caption instead of <caption>.',
    why: 'Screen readers cannot identify the caption programmatically.',
    fix: 'Use <caption> element for table titles.',
    isBestPractice: true
  },
  
  'tabindex': {
    title: 'Positive Tabindex',
    category: 'Best Practice',
    what: 'Elements have tabindex values greater than 0.',
    why: 'Positive tabindex creates unpredictable focus order.',
    fix: 'Use tabindex="0" or "-1" only. Let DOM order determine focus sequence.',
    isBestPractice: true
  },
};

/**
 * Get template for a rule ID
 */
export function getTemplate(ruleId) {
  return ISSUE_TEMPLATES[ruleId] || null;
}

/**
 * Check if a rule is a WCAG violation (not just best practice)
 * @param {string[]} tags - Axe rule tags
 * @returns {boolean}
 */
export function isWcagViolation(tags) {
  if (!tags || !Array.isArray(tags)) return false;
  return tags.some(tag => /^wcag2(1)?(a|aa)$/.test(tag));
}

/**
 * Extract WCAG success criterion from tags
 * @param {string[]} tags - Axe rule tags
 * @returns {string|null} Success criterion like "1.4.3" or null
 */
export function getWcagCriterion(tags) {
  if (!tags || !Array.isArray(tags)) return null;
  const match = tags.find(tag => /^wcag\d{3,4}$/.test(tag));
  if (!match) return null;
  
  const num = match.replace('wcag', '');
  // Handle both 3 and 4 digit criteria
  if (num.length === 3) {
    return `${num[0]}.${num[1]}.${num[2]}`;
  } else if (num.length === 4) {
    return `${num[0]}.${num[1]}.${num.slice(2)}`;
  }
  return null;
}

/**
 * Get WCAG level (A or AA) from tags
 * @param {string[]} tags - Axe rule tags
 * @returns {string|null} "A", "AA", or null for best practices
 */
export function getWcagLevel(tags) {
  if (!tags || !Array.isArray(tags)) return null;
  if (tags.some(t => /^wcag2(1)?aa$/.test(t))) return 'AA';
  if (tags.some(t => /^wcag2(1)?a$/.test(t))) return 'A';
  return null;
}

/**
 * Categorize issue by severity for report sections
 * @param {string} impact - Axe impact level
 * @param {boolean} isViolation - Is WCAG violation
 * @returns {string} Category key
 */
export function categorizeIssue(impact, isViolation) {
  if (!isViolation) return 'recommendations';
  if (impact === 'critical' || impact === 'serious') return 'mustFix';
  return 'shouldFix';
}
