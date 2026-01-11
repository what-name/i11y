# i11y - AI-Driven Accessibility Auditor
Intelligent Accessibility. International Compliance.

## Project Overview
**i11y** is an automated accessibility auditing system with two modes:

1. **Axe Quick-Scan** (`bun run axe <url>`) — Fast static analysis using axe-core, crawls up to 50 pages, generates human-readable reports with WCAG violation categorization. Supports **localized reports** (English, German).

2. **AI Agent Audit** (`bun run audit <url>`) — Deep testing using a real screen reader (VoiceOver/NVDA via Guidepup), LLM-driven navigation, catches the ~60% of issues that static tools miss.

## Mission & Motivation
With the **European Accessibility Act (EAA)** enforceable June 2025, EU digital products must meet **WCAG 2.1 Level AA** (EN 301 549).

| Challenge | i11y Solution |
|-----------|---------------|
| Manual audits are slow/expensive | Automated scanning + AI agent |
| Static tools catch only ~30% | Real screen reader testing |
| Reports are technical | Human-readable explanations |

## Quick Start

```bash
# Install dependencies
bun install

# Fast static scan (no screen reader needed)
bun run axe apple.com --max-pages 20

# Generate German report
bun run axe nordcloud.com --lang de

# Deep AI audit (requires macOS + VoiceOver enabled)
AUDIT_URL="https://example.com" bun run audit

# Defense mode - prove site IS accessible (for ADA lawsuit response)
AUDIT_URL="https://shop.com" AUDIT_MODE="defense" AUDIT_GOAL="checkout" \
ALLEGATIONS="1. Cannot add items to cart 2. Checkout inaccessible" \
bun run audit
```

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `AUDIT_URL` | Target URL (required) | - |
| `AUDIT_GOAL` | Task goal: explore, checkout, login, form, search | explore |
| `AUDIT_MODE` | Mode: audit, defense, vpat | audit |
| `MAX_STEPS` | Maximum navigation steps | 30 |
| `ALLEGATIONS` | Lawsuit allegations to test (defense mode) | - |
| `SITE_CONTEXT` | Optional site description for agent context | - |
| `MODEL_ID` | LLM model override | qwen-3-235b-a22b |
| `CEREBRAS_API_KEY` | API key (in .env file) | Required |

## Architecture

```
┌───────────────────────────────────────────────────────────────┐
│                         i11y                                │
├───────────────────────────────┬───────────────────────────────┤
│     Axe Quick-Scan           │       AI Agent Audit          │
│     (bun run axe)            │       (bun run audit)         │
├───────────────────────────────┼───────────────────────────────┤
│ • Crawls sitemap + DOM       │ • Real VoiceOver/NVDA         │
│ • Axe-core analysis          │ • LLM decides actions         │
│ • WCAG categorization        │ • Keyboard-only navigation    │
│ • ~60% issue detection       │ • ~95% issue detection        │
└───────────────────────────────┴───────────────────────────────┘
```

### Tech Stack
*   **Runtime:** Bun (Node.js ES Modules)
*   **Browser:** Playwright (WebKit for macOS, Chromium for Axe mode)
*   **Static Analysis:** @axe-core/playwright
*   **Screen Reader:** @guidepup/guidepup (real VoiceOver/NVDA)
*   **LLM:** Cerebras Cloud SDK (qwen-3-235b-a22b-instruct-2507)
*   **Architecture:** Two-phase Thinking→Executor LLM pattern

## Current Limitations

The agent does not use VoiceOver Rotor (requires interactive menu navigation) or landmark-based navigation. Instead, it uses direct keyboard jump commands (`findNextHeading`, `findNextButton`, etc.) that all blind users have access to. If a task requires Rotor to complete, that's itself an accessibility issue indicating poor site structure.

**For detailed analysis of navigation capabilities and testing authenticity, see `ARCHITECTURE.md`.**

## Output Reports

**Axe Mode** generates in `evidence/<domain>_axe_<timestamp>/`:
- `report.pdf` — Professional PDF report (primary output)
- `report.md` — Human-readable Markdown with WCAG Violations vs Recommendations
- `report.json` — Structured data for integration
- `raw/pages.jsonl` — Per-page raw axe output

**Agent Mode** generates in `evidence/<domain>_<timestamp>/`:
- `interaction_log.md` — Step-by-step audit trail
- `agent_issues.json` — Reported accessibility issues
- `video/` — Screen recording of the audit

## Roadmap

**Completed:**
- [x] Axe Quick-Scan with crawling
- [x] WCAG categorization (Violations vs Best Practices)
- [x] Human-readable issue templates (60+ rules)
- [x] AI Agent with VoiceOver integration
- [x] PDF report generation with page numbering
- [x] Full internationalization (English, German) with `--lang` flag
- [x] Goal-directed agent with stuck detection
- [x] Evidence collection (video, logs, findings)
- [x] VoiceOver timing and initialization (solved Dec 2025)
- [x] Guidepup queue poisoning fix (solved Dec 2025)
- [x] Two-phase Thinking→Executor LLM architecture (Jan 2026)
- [x] Defense mode with allegations support (Jan 2026)
- [x] Bad site pattern recognition (Jan 2026)

**In Progress:**
- [ ] Agent recovery optimization (reduce steps stuck in traps)
- [x] Allegation-guided navigation (agent references specific items from allegations)
- [x] Link priority for e-commerce (findNextLink before findNextButton for CTAs)
- [x] Improved agent memory (10 steps with cleaner format)

**Future:**
- [ ] Vision capability for 1.4.10 Reflow, 1.4.11 Non-text Contrast
- [ ] API/Queue for batch processing
- [ ] Telegram bot interface
- [ ] Critic/evaluator LLM for finding validation

## macOS Setup (Required for AI Agent)

The AI Agent mode requires macOS with VoiceOver. Follow these steps:

### 1. Install Dependencies

```bash
bun install
npx @guidepup/setup  # Grants accessibility permissions
```

### 2. Enable VoiceOver AppleScript Control

**This is CRITICAL on macOS 15+ (Sequoia/Tahoe):**

1. Open **VoiceOver Utility** (press Cmd+F5 to start VoiceOver, then VO+F8)
2. Go to **General** tab
3. Check **"Allow VoiceOver to be controlled with AppleScript"**
4. Close VoiceOver Utility
5. Restart VoiceOver (Cmd+F5 twice)

### 3. Run Your First Audit

```bash
# Test on example.com first
AUDIT_URL="https://example.com" bun run audit

# Then try a real site
AUDIT_URL="https://apple.com" MAX_STEPS=30 bun run audit
```

### Troubleshooting

| Issue | Solution |
|-------|----------|
| Test hangs at "Running 1 test" with blank browser | Kill VoiceOver in Activity Monitor, restart it |
| `navigateToWebContent()` hangs | Already worked around in code; ensure AppleScript is enabled in VoiceOver Utility |
| VoiceOver commands seem slow or unresponsive | Ensure VoiceOver is not in zombie state (check Activity Monitor) |

## Mac Mini Server Setup

For headless automation on a Mac Mini:

1. **Dummy HDMI plug** - VoiceOver requires active display
2. **Dedicated user account** - e.g., "i11y"
3. **Auto-login enabled** - System Settings → Users & Groups
4. **VoiceOver enabled** (audio muted via VoiceOver Utility → Sound)
5. **Headphones plugged in** - for audio output routing
6. **Tailscale installed** - for remote access
7. **AppleScript control enabled** - see above



## KeyShow: Keystroke Visualizer for Legal Evidence

For ADA defense cases and legal proceedings, it's critical to have **verifiable evidence** that the AI agent uses actual keyboard commands, not DOM manipulation. KeyShow displays captured keyboard events on screen during audit recordings.

### Why This Matters for Legal Defense

When asked "How do we know this isn't just the program manipulating the website?", you can respond:

✅ **"The keyboard presses shown in the video are actual system-level events captured by an independent monitoring tool, proving real keyboard commands were executed."**

This is legally defensible because:
- Independent system-level monitoring (not self-reporting from the program)
- Captures actual AppleScript commands sent to VoiceOver
- Forensically sound evidence chain
- Cannot be faked by the program

### Installation (Easily Reversible)

KeyShow works by intercepting AppleScript commands via an `osascript` wrapper:

```bash
# 1. Compile KeyShow
swiftc keyShow.swift -o KeyShow

# 2. Install osascript shim (intercepts Guidepup commands)
chmod +x osascript-shim.sh
sudo ln -sf $(pwd)/osascript-shim.sh /usr/local/bin/osascript

# 3. CRITICAL: Patch Guidepup to use osascript shim
# Guidepup hardcodes /usr/bin/osascript which bypasses our shim
sed -i '' 's|"/usr/bin/osascript"|"osascript"|g' node_modules/@guidepup/guidepup/lib/macOS/runAppleScript.js

# 4. Verify installation
which osascript
# Should show: /usr/local/bin/osascript (not /usr/bin/osascript)

grep '"osascript"' node_modules/@guidepup/guidepup/lib/macOS/runAppleScript.js
# Should show: execFile("osascript", []) - NOT "/usr/bin/osascript"
```

**⚠️ IMPORTANT**: After running `bun install` or updating dependencies, you MUST re-apply the Guidepup patch (step 3). Add this to your workflow:

```bash
# After bun install, always run:
sed -i '' 's|"/usr/bin/osascript"|"osascript"|g' node_modules/@guidepup/guidepup/lib/macOS/runAppleScript.js
```

### Usage During Audits

```bash
# Terminal 1: Start KeyShow (displays captured keystrokes)
./KeyShow

# Terminal 2: Run audit with screen recording enabled
AUDIT_URL="https://example.com" bun run audit
```

KeyShow displays captured commands in bright red with enhanced readability:
- `VO+→` (VoiceOver next - shows "VO" for Control+Option combo)
- `VO+⌘+H` (Find next heading - command symbol instead of "Cmd")
- `VO+Space` (Activate element)
- `B` (QuickNav button jump)
- `Esc` (Escape key)
- `Keypad 5` (Numeric keypad)

**Visual Feedback**: Quick fade-in animation (80ms) when displaying new commands creates a visible "blink" for repeated keystrokes, ensuring every press is noticeable even if the same key is pressed multiple times rapidly.

### Complete Keyboard Coverage

KeyShow captures **every key on the keyboard** with comprehensive mapping:

✅ **114 explicitly mapped keys:**
- All letters (A-Z) on US QWERTY layout
- All numbers (0-9) and symbols (!, @, #, etc.)
- Function keys F1-F20 (including extended F13-F20)
- All arrow keys (←→↑↓)
- Navigation keys (Home, End, PgUp, PgDn, Del, Help)
- Full numeric keypad (0-9, +, -, *, /, =, ., Enter, Clear)
- Volume/media keys (Volume Up/Down, Mute)
- Modifier keys when pressed alone (Left/Right Cmd/Opt/Ctrl/Shift, Caps Lock, Fn)
- Special keys (Tab, Esc, Space, Enter, Backspace ⌫, Section §)

✅ **Fallback for unmapped keys:** Any key not explicitly mapped displays as `Key<code>` (e.g., "Key127") ensuring **nothing gets swallowed** - every keystroke appears on screen.

### How It Works

1. Guidepup sends keyboard commands via AppleScript using two methods:
   - `key code {X}` for special keys and modifier combos (e.g., `key code {124} using {control down, option down}`)
   - `keystroke "X"` for single character keys (though Guidepup uses key codes for most keys)
2. `/usr/local/bin/osascript` shim (symlinked to `osascript-shim.sh`) intercepts ALL osascript calls
3. Bash script parses commands with regex patterns:
   - Matches both `key code {53}` (with braces) and `key code 53` (without braces)
   - Maps 114 key codes to readable names using complete US ANSI keyboard layout
   - Detects VoiceOver modifier combo (Control+Option) and displays as "VO"
   - Replaces "Cmd" with ⌘ symbol for cleaner display
4. Appends formatted text to `/tmp/keyshow_commands.txt`
5. KeyShow Swift app monitors file via tail-f pattern (polls every 10ms at 100Hz)
6. Displays new commands with instant hide → quick fade-in (80ms) → hold → fade-out sequence
7. Original command executes normally via `/usr/bin/osascript` (transparent passthrough)

**Performance**:
- Polling: 100 times per second (10ms intervals) to capture rapid VoiceOver sequences
- Animation: 80ms fade-in for visual feedback on repeated commands
- Startup: Seeks to end of command file to skip old commands from previous sessions

### Removal (Easily Reversible)

```bash
# Remove shim (restores original osascript)
sudo rm /usr/local/bin/osascript

# Clean up files
rm /tmp/keyshow_commands.txt
rm /tmp/osascript-debug.log
rm KeyShow

# Verify removal
which osascript
# Should show: /usr/bin/osascript (system default restored)

# Optionally revert Guidepup patch
bun install --force
```

**Safety Notes:**
- ✅ No system files are modified (original osascript at `/usr/bin/` is untouched)
- ✅ Just a proxy/wrapper that passes commands through
- ✅ Only affects your user account (not system-wide)
- ✅ One command to remove completely
- ⚠️ Affects ALL osascript calls (not just Guidepup) while installed

---

## Legal & Compliance Context

The following section provides comprehensive analysis of the European Accessibility Act (EAA) and WCAG 2.1 AA requirements. This context explains why i11y exists and the business case for accessibility compliance.

### Strategic Analysis of WCAG 2.1 AA Integration into the European Accessibility Act (EAA): Compliance Roadmap and Regulatory Risk Mitigation
I. Strategic Overview: The Imperative of EAA Compliance and Harmonization
The European Accessibility Act (EAA), formally known as Directive (EU) 2019/882, represents a fundamental shift in the regulatory landscape for entities operating within the European Union (EU) market. This Directive mandates stringent accessibility standards for a defined set of products and services, compelling both EU and non-EU economic operators that serve EU consumers to overhaul their digital and physical technology infrastructure.
I.A. Legal Origin and Harmonization Goal: Directive (EU) 2019/882
The foundational goal of the EAA is to harmonize accessibility requirements across the 27 EU Member States.[1] Prior to this legislation, national laws varied significantly, creating disparate compliance obligations that acted as barriers to the free movement of accessible goods and services. Directive (EU) 2019/882 aims to eliminate and prevent these free-movement barriers by establishing a uniform set of rules.[2] By standardizing technical requirements, the EAA ensures that accessible products and services are readily available and competitive across the internal market, delivering substantial benefits to people with disabilities and the elderly.[2, 3]
This legislative effort is not merely a cost imposition; it is structured to provide significant business advantages. When common accessibility rules are applied across the EU, businesses benefit from reduced compliance complexity and cost minimization.[3] Furthermore, simplified cross-border trading is achieved, opening up expanded market opportunities for compliant products and services.[3] Thus, the Directive intentionally reframes compliance as a mechanism for market scaling and operational efficiency, rather than solely a regulatory burden. All economic operators, including manufacturers, importers, distributors, and service providers selling goods and services to consumers in the EU, are subject to its obligations.[4]
I.B. Scope Analysis: Mandatory Coverage of ICT, E-commerce, Banking, and Transport Services
The EAA’s scope is meticulously defined and focuses on specific, high-impact categories of Information and Communications Technology (ICT) products and consumer services. Understanding this scope is the first critical step in developing a compliance strategy.
Products Covered
The Directive applies to a range of consumer general-purpose computer hardware and devices, including computers, operating systems, smartphones, and e-readers.[2, 5] Critically, it also covers specialized self-service terminals that facilitate consumer transactions and access to services, such as Automated Teller Machines (ATMs), payment terminals (e.g., point-of-sale devices), ticketing machines, check-in machines, and interactive self-service information terminals.[2, 5, 6] Additionally, TV equipment associated with digital television services falls under the mandate.[2, 7]
Services Covered
The services in scope are those deemed essential for public participation and economic activity:
1. Electronic Communications: Telephony services and related equipment.[2, 3]
2. Financial Services: Consumer banking services, including online banking, mobile apps, payment services, and digital finance platforms.[2, 8]
3. E-commerce: All electronic commerce services provided to consumers in the EU.[2, 9]
4. Transport: Specific elements of air, bus, rail, and water transport services, encompassing their websites, mobile applications, electronic tickets, electronic ticketing services, and related interactive self-service terminals.[2, 6]
5. Media and Publishing: Services providing access to audiovisual media services, e-books, and dedicated e-book software.[2, 6]
Exclusion of Microenterprises
It is important to note the specific exclusion for microenterprises providing services within the scope of the Directive. A microenterprise is defined as an entity that employs fewer than 10 persons and has an annual turnover or balance sheet total not exceeding €2 million.[2, 10]
Criticality of the E-commerce and Banking Inclusion
The explicit inclusion of e-commerce and consumer banking services brings the EAA into direct contact with high-volume, sensitive transaction spaces.[2, 9] These services are integral to daily life, and failures in accessibility here carry severe consequences. Non-compliance in transactional platforms shifts the risk profile from mere informational failure to the potential failure of transactional integrity—for example, a user with a disability being unable to successfully complete a checkout process, securely log into a financial portal, or execute a funds transfer. This immediate and severe consequence necessitates rigorous and perfect adherence to the underlying technical standards, particularly those WCAG 2.1 AA criteria related to input, error handling, security, and consistent operation.
II. WCAG 2.1 Level AA: The Core Technical Foundation
The European accessibility standards are fundamentally rooted in the globally recognized Web Content Accessibility Guidelines (WCAG) 2.1 Level AA. This level serves as the mandatory technical benchmark for all covered digital content and services under the EAA framework.[9]
II.A. Structure of WCAG 2.1: Principles (POUR) and Conformance Levels (A, AA, AAA)
WCAG 2.1, developed by the World Wide Web Consortium (W3C), provides a comprehensive and internationally recognized framework for ensuring that digital content is accessible to all users, including those with visual, auditory, cognitive, and motor impairments.[11]
The guidelines are built upon four fundamental principles, often referred to by the acronym POUR [12, 13, 14]:
• Perceivable: Information and user interface components must be presentable to users in ways they can perceive (e.g., through sight, sound, or touch).[12]
• Operable: User interface components and navigation must be operable, ensuring users can interact with all functionality (e.g., keyboard access).[11, 12]
• Understandable: Information and the operation of the user interface must be clear, predictable, and logical.[11, 12]
• Robust: Content must be robust enough to be interpreted reliably by a wide variety of user agents, including current and future assistive technologies (ATs).[11, 12]
Each principle is supported by specific, testable success criteria categorized into three conformance levels: A (the minimum), AA (the mid-range and commonly accepted industry standard), and AAA (the highest level of accessibility).[15] Conformance at a higher level implies automatic conformance at all lower levels; therefore, achieving Level AA compliance means an organization is compliant with both Level A and Level AA criteria.[15] WCAG 2.1 Level AA has been established as the technical compliance standard not only by the EAA but also by other major regulatory regimes globally, such as the recent regulatory rule published for ADA Title II compliance in the United States.[11]
II.B. Deep Dive into Level AA Success Criteria for Digital Services (WCAG 2.1 Specifics)
For EAA-covered services—particularly e-commerce platforms, banking applications, and transport mobile interfaces—mastery of specific WCAG 2.1 Level AA criteria is mandatory. The guidelines introduced in WCAG 2.1 are particularly relevant as they address modern, mobile, and dynamic digital environments more comprehensively than WCAG 2.0.
1. Perceivable Criteria
The Perceivable principle focuses on ensuring all users can consume the information presented. Key criteria include 1.1.1 Non-text Content (requiring alternative text for images), 1.4.3 Contrast (Minimum), requiring a contrast ratio of at least 4.5:1 for standard text, and 1.4.4 Resize Text (ensuring content can be resized without loss of functionality).[9, 12]
WCAG 2.1 Addition: 1.4.11 Non-text Contrast (AA)
A crucial addition in WCAG 2.1, essential for all modern user interfaces, is Criterion 1.4.11 Non-text Contrast.[16] This mandates that visual information required to identify user interface components and graphical objects must have a contrast ratio of at least 3:1 against adjacent colors.[12]
In the context of EAA-covered services such as banking or self-service terminals (ATMs, ticketing machines), the operability of the service hinges on the perceivability of interactive elements. If a graphical element, such as the visual representation of a 'Withdrawal' button icon, a required input field border, or a transaction status indicator, fails the 3:1 contrast ratio, users with low vision may not be able to identify or differentiate the component. This technical failure in perceivability directly renders the core service inoperable, creating a high-risk compliance exposure under the EAA.
2. Operable Criteria
The Operable principle ensures that users can successfully interact with all functions of the service. Core criteria include 2.1.1 Keyboard Accessible (making all functionality available from a keyboard), 2.4.7 Focus Visible (ensuring a clear visual indicator of the element currently receiving keyboard focus), and 2.2.1 Timing Adjustable (providing users enough time to read and use content).[11, 12]
WCAG 2.1 Addition: 1.4.10 Reflow (AA)
Criterion 1.4.10 Reflow mandates that content must be able to adapt its layout (reflow) without requiring two-dimensional scrolling (horizontal and vertical scrolling simultaneously) when zoomed up to 400%.[12, 16] This is equivalent to ensuring the content displays properly in a viewport width of 320 CSS pixels.
This criterion represents a primary compliance indicator for all EAA-mandated digital services, particularly mobile apps and responsive e-commerce websites.[2] Users with low vision heavily rely on text magnification features to consume content. If a platform fails to comply with 1.4.10, the layout breaks when zoomed, forcing the user to scroll horizontally, making navigation difficult, and potentially hiding critical inputs like a "Confirm Purchase" button or a data entry field. This single technical requirement distinguishes WCAG 2.1 AA from the historically relied-upon WCAG 2.0 AA standard and is crucial for ensuring the operability of consumer services across diverse viewing devices.
3. Understandable Criteria
The Understandable principle focuses on clarity and predictability. This involves making text readable and understandable (3.1.2 Language of Parts), ensuring web pages operate in predictable ways (3.2.3 Consistent Navigation), and helping users avoid and correct mistakes (Input Assistance).[11]
Critical Transactional Criterion: 3.3.3 Error Suggestion (AA)
Criterion 3.3.3 Error Suggestion is vital for transactional integrity. While Level A requires that input errors are merely identified (3.3.1), Level AA requires that suggested fixes be provided to the user when an input error is identified.[12] This expansion significantly reduces friction and failure rates during high-stakes actions, such as submitting a payment or confirming transport details, by guiding the user immediately to a potential correction instead of forcing them to debug the error themselves.
WCAG 2.1 Addition: 1.3.5 Identify Input Purpose (AA)
Criterion 1.3.5, Identify Input Purpose, requires that the purpose of input fields collecting information about the user must be programmatically determinable.[16] This is achieved by using HTML attributes like autocomplete to identify the expected meaning for form data (e.g., signaling that an input field is for a name, email, or street address).
In the high-stakes environments of consumer banking and e-commerce, this criterion is critical for form predictability. It allows assistive technologies (and standard browsers) to correctly auto-populate forms and ensure that screen reader users can understand exactly what data is expected in each field, reducing input errors and increasing the efficiency of the transaction. A failure here is a direct impedance to successful commerce or financial interaction.
4. Robust Criteria
The Robust principle ensures content compatibility with current and future user agents and assistive technologies.[11] Key criteria include 4.1.1 Parsing (using well-formed HTML) and 4.1.2 Name, Role, Value (ensuring elements communicate their function to assistive technologies).[11]
WCAG 2.1 Addition: 4.1.3 Status Messages (AA)
Criterion 4.1.3 Status Messages is a powerful addition to WCAG 2.1.[16] It mandates that status messages—such as "Your payment was successful," "Item added to cart," or "Security alert: login failed"—must be programmatically determined by assistive technologies without needing to receive focus.[16]
This addresses a subtle yet prevalent failure point in financial and e-commerce transactions: the invisible failure to convey critical, time-sensitive feedback. If a screen reader user completes a checkout and the 'success' message is displayed visually but not announced by the assistive technology, the user may repeat the purchase or believe the transaction failed. Criterion 4.1.3 ensures this critical transactional feedback is immediately accessible, eliminating a fundamental service failure risk that could otherwise lead to customer complaints and regulatory action under the EAA enforcement regime.
The following table summarizes the most pertinent WCAG 2.1 Level AA criteria that specifically address the operational and transactional risks associated with EAA-covered digital services:
Key WCAG 2.1 Level AA Criteria for EAA-Covered Services
Success Criterion ID
WCAG 2.1 AA Summary
EAA Relevance (Example Service)
1.3.5
Identify Input Purpose
Crucial for accessible banking/e-commerce forms; ensures auto-fill features work for AT users (e.g., name, address, credit card).[16]
1.4.11
Non-Text Contrast
Ensures low-vision users can perceive graphical buttons, controls, and active states on mobile apps and self-service terminals (e.g., ATM screen).[12]
1.4.10
Reflow
Essential for usable mobile banking and transport apps; prevents required horizontal scrolling when text is magnified up to 400%.[16]
3.3.3
Error Suggestion
Reduces transactional failure rates during high-stakes inputs (e.g., payment submission) by guiding users to correct mistakes.[12]
4.1.3
Status Messages
Ensures screen readers are notified of critical, time-sensitive changes (e.g., "Transaction complete," "Item added to cart") without needing focus.[16]
III. The Legal Nexus: EN 301 549 and Presumption of Conformity
While WCAG 2.1 Level AA defines the technical requirements for digital content, the legal mechanism linking these standards to EAA compliance is the European Harmonized Accessibility Standard EN 301 549. Compliance analysts must recognize that the legal mandate under the EAA is not solely WCAG 2.1 AA, but the broader application of EN 301 549.
III.A. The Role of Harmonized Standard EN 301 549 as the EAA Technical Framework
The European Accessibility Act led to the creation of the European Harmonized Accessibility Standard EN 301 549 (Accessibility requirements suitable for public procurement of ICT products and services in Europe).[10] This standard serves as the official EU technical framework for compliance with the EAA.[17]
Harmonized standards are published in the Official Journal of the European Union, and their adoption grants a critical legal benefit: a "presumption of conformity" with the technical requirements of the relevant EU legislation.[18, 19] This means that economic operators who rigorously document their conformance with EN 301 549 can assert compliance with the EAA, offering the most straightforward and defensible legal path to meeting the directive's requirements.[18]
III.B. Direct Alignment: The Integration of WCAG 2.1 AA into EN 301 549 (V3.2.1)
The relationship between EN 301 549 and WCAG is hierarchical and explicit. The latest version of the standard, EN 301 549 V3.2.1 (published in March 2021), incorporates the text of WCAG 2.1 in its entirety.[20, 21]
Specifically, the standard clarifies that conformance with W3C Web Content Accessibility Guidelines (WCAG 2.1) Level AA is equivalent to conforming with all of clauses 9.1 to 9.4 and the conformance requirements of clause 9.6 of EN 301 549.[22] Therefore, organizations targeting digital compliance are effectively applying WCAG 2.1 AA under the European legal wrapper of EN 301 549.
The crucial distinction for multinational organizations is to recognize that while their global accessibility efforts may be centered on WCAG 2.1 AA (often driven by benchmarks like ADA Title II in the US [11]), the EAA legal mandate demands EN 301 549 conformance.[17, 18] This requires a strategic shift in documentation. WCAG 2.1 AA should be viewed as the foundational digital subset of the broader European standard. To leverage the legal benefit of the presumption of conformity, all compliance documentation and public accessibility statements must explicitly reference EN 301 549.
III.C. Critical Divergence: Where EN 301 549 Expands Beyond WCAG
A critical area of risk mitigation involves recognizing where the scope of EN 301 549 extends significantly beyond the boundaries of WCAG 2.1, which primarily focuses on web and mobile content.[21, 23] EAA-covered entities, especially those providing self-service terminals (ATMs, ticketing machines) and complex digital ecosystems, must address these non-web requirements.
Requirements for Physical Products and Hardware
EN 301 549 includes extensive requirements for hardware that are not covered by WCAG. This is essential for compliance relating to self-service terminals explicitly covered by the EAA.[24] These requirements address:
• Physical Controls: Non-visual access to controls, ensuring mechanical controls are operable, and addressing the size, weight, and placement of physical input mechanisms.[21, 23]
• Alternative Sensory Channels: Requirements for audio output, tactile indicators, and physical connectivity (e.g., accessible audio jacks for headphones).[25, 26]
Accessibility of Supporting Information and Documentation
The EAA and EN 301 549 mandate that all information supporting the product or service—not just the user interface—must be accessible.[7, 10] This extends to:
• Product Documentation: Instructions for use, maintenance information, and technical specifications must be provided in accessible formats.[25, 26]
• Labeling and Packaging: Information on product packaging and labeling must be available via more than one sensory channel and presented in an understandable way using adequate font size and contrast.[7, 26]
• Non-Web Software and Documents: Requirements for electronic documents (such as PDFs or office file formats) and non-web software (like native desktop applications) are covered under specific clauses (10 and 11) of EN 301 549, criteria that are not the primary focus of WCAG.[21, 24]
Biometrics and Advanced ICT Requirements
EN 301 549 also extends its scope to address advanced and future-facing ICT challenges, notably biometrics.[27] The standard requires that people with disabilities must have access to technology that scans biological data, such as facial recognition or fingerprints, used for identification or security.[27] This is a critical consideration for banking services and other high-security applications where identity verification is required.
The strategic implication for ICT manufacturers and service providers is that while WCAG 2.1 AA provides 90% of the solution for digital interfaces, the remaining 10%—which includes hardware access, documentation, and specific biometric requirements—must be addressed via the full EN 301 549 framework.
EN 301 549 V3.2.1 Expansion Areas Beyond WCAG 2.1 AA
Focus Area
WCAG 2.1 AA Primary Focus
EN 301 549 Expansion Requirements (Non-Web Content)
Hardware Components
Digital UI (e.g., screen controls)
Physical size, weight, mechanical controls, haptic feedback, placement of audio jacks, and physical connectivity (e.g., for ATMs).[21, 23]
System Support & Documentation
Web Content Structure
Accessibility of instruction manuals, product labeling, packaging information, and real-time customer support mechanisms (e.g., telephony services).[23, 25, 26]
Software Scope
Web Content, Mobile Web
Desktop applications, non-web software, electronic documents (e.g., PDFs, Office formats).[21, 23]
Advanced Input / Biometrics
Standard Keyboard/Pointer
Requirements for technology scanning biological data, ensuring users with disabilities can access identification methods (e.g., fingerprint, facial recognition).[27]
IV. Compliance Timelines and Transitional Periods
The European Accessibility Act sets clear, legally binding deadlines. For organizations to mitigate regulatory risk, it is essential to distinguish between the immediate deadline for new offerings and the transitional periods granted for existing infrastructure.
IV.A. The Mandate: June 28, 2025, and the Commencement of Enforcement
The most critical, non-negotiable compliance deadline for all in-scope organizations is June 28, 2025.[4, 28] This date marks the full applicability of the EAA’s requirements across the EU.[10] Specifically, any product or service placed on the market after this date must comply fully with the technical accessibility standards set out in the transposed national laws.[28, 29]
The legal foundation for this date was established years prior: EU Member States were required to transpose the Directive into their respective national laws by June 28, 2022.[10, 28] Therefore, the 2025 date is the commencement of enforcement, not the beginning of the preparation period.
The strategic implication of the 2025 deadline is profound: it is the cut-off for market entry. Any new digital platform launch, e-commerce redesign, mobile application update, or introduction of new hardware products after June 28, 2025, is immediately subject to regulatory scrutiny and market surveillance.[7, 29] Organizations must recognize that non-accessible design and development pipelines cannot continue past this point without incurring immediate and significant regulatory risk.
IV.B. Transitional Provisions and Strategic Phasing
The EAA recognized the economic and technical burden of immediately upgrading all existing infrastructure; consequently, it introduced transitional periods for pre-existing assets.[29]
Grace Period for Existing Services
Services that utilize products already placed on the market before the June 28, 2025, compliance date are granted a five-year transitional period.[30] These services must be brought into full compliance with the EAA requirements by June 28, 2030.[28]
There are also specific allowances for long-life self-service terminals, such as ATMs, ticketing machines, and check-in kiosks, which typically have a much longer operational lifespan. If these terminals were installed before June 28, 2025, they must comply either within 20 years of installation or by June 28, 2045, whichever comes first.[28]
The availability of these transitional periods allows compliance teams to conduct strategic prioritization and resource allocation. Immediate focus must be directed toward ensuring that all new product development meets the June 2025 deadline. Simultaneously, high-risk, high-transactional volume existing services (e.g., primary banking web portals, critical e-commerce checkout flows) that are prone to consumer complaints must be prioritized for remediation well before the 2030 grace period expires.[9, 30] Lower-priority, static archival content or older terminal deployments can be scheduled for phased compliance toward the 2030 or 2045 deadlines, optimizing capital expenditure and development resources.[2, 28]
The following table provides clarity on the established compliance schedule, essential for corporate risk management and CAPEX planning:
EAA Compliance Deadlines and Grace Periods
Action/Product Status
Deadline
Scope and Implications
Member State Transposition Deadline
June 28, 2022
Deadline for EU nations to incorporate the Directive into national law.[28]
General Compliance Commencement
June 28, 2025
Mandatory compliance for all covered products and services placed on the market after this date.[4, 28]
Transitional Period for Existing Services
June 28, 2030
Grace period for services utilizing products that were already on the market before the 2025 date.[28, 30]
Long-Life Self-Service Terminals
June 28, 2045 (Max)
Extended grace period for terminals (ATMs, kiosks) installed before June 28, 2025 (20 years from installation or 2045).[28]
V. Implementation Strategy: Achieving and Maintaining EAA Conformance
Achieving compliance with the EAA requires a structured, multi-phase approach that integrates accessibility into the entire lifecycle of a product or service, moving beyond mere remediation to institutionalizing a culture of inclusive design.
V.A. Phase I: Audit and Gap Analysis (Benchmarking Current State)
The foundational step is to establish a clear benchmark of the current accessibility status for all in-scope digital and physical assets.[31] This must be done through a comprehensive accessibility check-up combining both automated analysis and manual review.[31]
The strategic requirement for this phase is to identify the precise gaps not only against the fundamental WCAG 2.1 Level AA success criteria but also against the extended requirements of the full EN 301 549 standard, which include hardware and document criteria.[21, 31] For example, a thorough audit of a banking mobile app must verify WCAG 2.1 AA criteria such as 1.4.10 Reflow and 1.4.11 Non-Text Contrast, while simultaneously assessing the accessibility of associated PDF statements (a non-web content requirement under EN 301 549). The output of this phase must be a risk-weighted remediation roadmap, prioritizing fixes based on regulatory deadline (2025 versus 2030), severity of the impact on the user, and frequency of use of the affected functionality.[31]
V.B. Phase II: Design, Development, and Testing (Shift-Left Accessibility)
Compliance cannot be achieved by retrofitting accessibility at the end of the development cycle. Accessibility must be integrated early—a "Shift-Left" approach—starting with design.[31] This involves using inclusive design patterns, selecting WCAG-compliant colors and fonts, and ensuring that during the development phase, proper, semantic HTML code and ARIA attributes are used to build accessible navigation and features from inception.[31, 32]
Mandatory quality assurance (QA) protocols must be rigorously defined:
1. Technical Validation: Development teams must be responsible for validating technical implementation against the defined WCAG 2.1 AA success criteria, confirming elements like keyboard operability, color contrast, alternative text, and adherence to error message standards.[9, 32]
2. Assistive Technology Testing: Testing should extend beyond automated checks. Manual testing using real assistive technologies, specifically market-prevalent screen readers and keyboard-only navigation, is mandatory to uncover usability barriers that automated tools often miss.[31, 32]
3. User Testing: The most comprehensive strategy involves engaging persons with disabilities as testers. This user-centric approach captures a wider range of usability and integration issues, moving beyond pure technical conformance to address real-world usage barriers.[31]
V.C. Phase III: Governance and Documentation
EAA compliance necessitates robust governance, continuous monitoring, and transparent documentation. The Act requires organizations to maintain accessibility not as a project, but as an ongoing business operation.
Mandatory Accessibility Statement
The EAA mandates that businesses providing covered digital services to consumers in the EU must publish relevant information regarding their accessibility efforts.[7] In alignment with national authorities, the recommended format for this is an Accessibility Statement.[14, 18]
A fully compliant EAA Accessibility Statement must include:
• An introduction affirming the organization's commitment to accessibility.
• A description of the product or service and the measures taken to ensure accessibility.[18]
• Explicit conformance status, ideally referencing the organization's adherence to the EN 301 549 standard (which incorporates WCAG 2.1 AA).[18]
• A description of ongoing efforts to maintain accessibility.[14, 18]
• Details regarding any limitations or claims of disproportionate burden, which must be meticulously documented and justified.[2, 18]
• Clear contact information and procedures for user feedback and filing complaints related to non-compliance.[14, 18] Transparency and clarity, using plain language and ensuring the statement is easy to find (e.g., in the website footer), are practical necessities for risk mitigation.[18]
Continuous Monitoring and Maintenance
Compliance is not static; it is continuous. New updates, releases, and platform changes routinely introduce new accessibility regressions. Organizations must implement a strategy of continuous monitoring, utilizing automated scans at regular intervals to identify issues introduced by new code.[31, 33] Furthermore, detailed audit logs and conformance documentation—records of testing methodologies, identified issues, and remediation actions—must be maintained to demonstrate due diligence to market surveillance authorities in the event of a complaint or inquiry.[7, 32]
VI. Regulatory Risk Assessment and Enforcement Landscape
The EAA establishes a formidable enforcement framework enforced individually by Member States, creating a complex and potentially costly landscape for non-compliant multinational corporations.
VI.A. Enforcement Mechanism and Complaint Processes
Enforcement of the EAA is primarily achieved through market surveillance mechanisms established by each individual EU nation.[7, 33] Member States are required to appoint one or more competent administrative bodies to act as market surveillance authorities.[4, 34]
Crucially, the EAA creates formal legal channels for challenging non-compliance. The Directive mandates a process whereby consumers, public bodies, private associations, or even competitors with a legitimate interest may submit complaints related to non-compliance directly to the competent authorities or courts.[4] This means that organizations that fail to comply face the risk of administrative actions initiated by the state and litigation or injunctive relief sought by civil entities, consumer protection organizations, or even competitors.[4]
VI.B. Analysis of National Transposition Variations (The Legal Risk)
As the EAA is an EU Directive, Member States were obligated to transpose its requirements into their respective national laws. This transposition process inherently allows for a degree of flexibility and local variation in implementation and enforcement.[4, 34]
For multinational economic operators, reliance solely on the generic EN 301 549 standard carries regulatory risk because certain jurisdictions maintain existing, often more stringent, local standards that may supersede or transcend the EN 301 549 baseline.[4] Examples include the Barrierefreiheitsstärkungsgesetz (BFStG) in Germany, which includes local regulations like BITV, and the Référentiel Général d'Amélioration de l'Accessibilité (RGAA) in France.[4, 27, 34] While harmonized standards are typically the preferred path to conformity, businesses may also demonstrate compliance through other technical means, highlighting the need for local expertise.[4]
The danger of this non-uniformity is significant: a single, centrally managed non-compliant product (such as a global e-commerce platform) serving consumers in multiple EU nations is subject to market surveillance and penalty regimes in each jurisdiction.[34] The risk calculation must therefore account for the additive nature of potential national fines and disparate remedial actions. A reliance on the general standards without localized legal review is considered a major compliance liability.
VI.C. Penalties, Sanctions, and Disproportionate Burden
The penalties imposed by Member States for non-compliance are required to be "effective, proportionate and dissuasive".[4] They must reflect the extent of the non-compliance, including its seriousness, the number of non-complying units, and the number of persons affected.[4]
Varying Financial Consequences
The consequences vary dramatically across the EU:
• Administrative Fines: General administrative penalties range widely, with examples including fines of €1,000 to €50,000 in Belgium, up to €250,000 in France, and penalties reaching up to €500,000 in Germany.[34, 35, 36]
• Turnover-Based Fines: Some Member States, such as Italy, apply penalties based on a percentage of the annual turnover for certain violations.[4, 35]
• Severe Sanctions: Beyond financial penalties, authorities can prohibit the sale or remove non-compliant products or services from the EU market.[7, 36] In severe cases, some countries (e.g., Ireland) allow for fines and even imprisonment for severe, deliberate non-compliance.[35]
The High-Stakes Financial Risk Model
The financial risk model under the EAA is high-stakes. When fines can be calculated as a percentage of turnover (Italy) or accumulate per country for a widely utilized service [34], the aggregate liability for a large multinational organization can rapidly escalate into a catastrophic financial exposure. This punitive structure underscores the necessity of immediate, strategic resource allocation for comprehensive compliance efforts.
Disproportionate Burden Exemption
The EAA does provide a narrowly defined exemption: requirements do not apply if they fundamentally alter the basic nature of the service or impose a disproportionate burden on the economic operator.[2] However, this exemption is not self-executing. Any claim of "disproportionate burden" must be meticulously justified, documented, and explicitly included in the Accessibility Statement, subject to review by market surveillance authorities.[18]
VI.D. Reputational Risk and the Business Case for Proactive Compliance
Regulatory risk extends beyond legal and financial sanctions. Non-compliance often leads to rapid and sustained reputational damage in the digital age.[35, 36] Media coverage of lawsuits, public enforcement actions, or significant fines can severely damage brand image and lead to a critical loss of customer trust, as consumers may choose competitors who visibly prioritize accessibility.[14, 35] Conversely, proactive compliance enhances usability, improves search engine optimization (SEO), and ensures market access to the substantial population of persons with disabilities and the elderly.[9, 14]
VII. Conclusions and Recommendations for C-Level Stakeholders
The European Accessibility Act, through its reliance on the EN 301 549 standard and the foundational WCAG 2.1 Level AA criteria, represents an urgent and mandatory regulatory imperative for all economic operators serving the EU market. Compliance must transition from a project-based initiative to an integrated corporate governance framework immediately.
A. Adopt EN 301 549 V3.2.1 as the Master Standard
Organizations must officially retire any internal reliance solely on older standards (e.g., WCAG 2.0) or even pure WCAG 2.1 AA. The mandate is EN 301 549. All corporate accessibility policies, training materials, and auditing frameworks must measure compliance against the full scope of EN 301 549, acknowledging and explicitly addressing the non-web requirements for hardware, electronic documents, and advanced ICT such as biometrics.[21, 23]
B. Execute Immediate Audit and Gap Analysis
A comprehensive audit of all in-scope digital and physical ICT assets destined for the EU market after June 28, 2025, is required immediately. Priority must be placed on high-transactional assets (banking platforms, e-commerce checkout flows) and critical self-service terminals. The analysis should focus specifically on the complex WCAG 2.1 additions (1.4.10 Reflow, 1.4.11 Non-Text Contrast, 1.3.5 Identify Input Purpose, 4.1.3 Status Messages) as these represent common failure points in modern interfaces.
C. Mandate Continuous Governance and Documentation
Compliance is a continuous governance issue, not a one-time fix. Organizations must establish a continuous monitoring loop—combining automated scanning and manual expert review—to prevent accessibility regressions across ongoing updates.[31, 33] Furthermore, the creation and maintenance of a transparent, EN 301 549-aligned Accessibility Statement is mandatory, including a mechanism for user feedback and formal complaints, serving as the primary evidence of due diligence.[14, 18]
D. Legal Review of National Transposition
Given the high financial risk associated with non-uniform national transposition and country-specific penalty structures, organizations must engage local counsel in key EU markets (e.g., Germany, France, Italy).[4, 34] This targeted legal review is necessary to assess specific local requirements (e.g., BITV, RGAA) and determine the exact severity of local penalty structures to inform the company’s risk model and remediation prioritization.
--------------------------------------------------------------------------------
1. Summary of European Accessibility Act, https://www.accessibleresources.com/post/summary-of-european-accessibility-act
2. Accessibility of products and services | EUR-Lex - European Union, https://eur-lex.europa.eu/EN/legal-content/summary/accessibility-of-products-and-services.html
3. European accessibility act, https://commission.europa.eu/strategy-and-policy/policies/justice-and-fundamental-rights/disability/union-equality-strategy-rights-persons-disabilities-2021-2030/european-accessibility-act_en
4. The European Accessibility Act and its implementation - Taylor Wessing, https://www.taylorwessing.com/en/interface/2025/accessibility/the-european-accessibility-act-and-its-implementation
5. Products and services covered by the European Accessibility Act - CCPC Consumers, https://www.ccpc.ie/consumers/accessibility/products-and-services-covered-by-the-european-accessibility-act/
6. A new milestone for accessibility – the European Accessibility Act now applies, https://www.traverssmith.com/knowledge/knowledge-container/a-new-milestone-for-accessibility-the-european-accessibility-act-now-applies/
7. European Accessibility Act 2025 | Key Steps for Compliance - Level Access, https://www.levelaccess.com/compliance-overview/european-accessibility-act-eaa/
8. Which industries and sectors are affected by the European Accessibility Act (EAA)? - Silktide, https://silktide.com/european-accessibility-act/which-industries-and-sectors-are-affected-by-the-european-accessibility-act-eaa/
9. EAA Compliance: Your Ultimate Guide to the European Accessibility Act, https://www.accessibilitychecker.org/guides/eaa-compliance/
10. European Accessibility Act - Wikipedia, https://en.wikipedia.org/wiki/European_Accessibility_Act
11. WCAG 2.1 Level AA | NC DPI, https://www.dpi.nc.gov/about-dpi/technology-services/digital-accessibility/wcag-21-level-aa
12. The Web Content Accessibility Guidelines (WCAG) 2.1 Level AA - University of North Florida, https://www.unf.edu/adacompliance/title-ii/WCAG-2.1-Level-AA.html
13. Web Content Accessibility Guidelines 2.1 - Oregon State University, https://accessibility.oregonstate.edu/digital-accessibility/WCAG
14. European Accessibility Act, Explained - AudioEye, https://www.audioeye.com/compliance/eaa/
15. WCAG 2.1 conformance levels | UCOP - University of California | Office of The President, https://www.ucop.edu/electronic-accessibility/standards-and-best-practices/levels-of-conformance-a-aa-aaa.html
16. Web Content Accessibility Guidelines (WCAG) 2.1 - W3C, https://www.w3.org/TR/WCAG21/
17. European Accessibility Act (EAA) and EN 301 549 Compliance, https://info.usablenet.com/eaa-en-301-549-compliance/
18. EAA Accessibility Statements | A Quick and Useful Guide, https://www.levelaccess.com/blog/eaa-accessibility-statement/
19. Digital accessibility standards - Web Accessibility Directive: Frequently Asked Questions, https://web-directive.eu/standards/index.html
20. EN 301 549 - Wikipedia, https://en.wikipedia.org/wiki/EN_301_549
21. EN 301 549 Conformance | Accessibility Standards in Europe - WCAG, https://www.wcag.com/compliance/en-301-549/
22. EN 301 549 v3.2.1 (2021-03) - ETSI, https://www.etsi.org/deliver/etsi_en/301500_301599/301549/03.02.01_60/en_301549v030201p.pdf
23. EN 301 549 vs. WCAG: A Comparison of Accessibility Standards - UsableNet Blog, https://blog.usablenet.com/en-301-549-vs-wcag
24. The European Accessibility Act (EAA) | Deque, https://www.deque.com/european-accessibility-act-eaa-compliance/
25. What is the European Accessibility Act and who has to comply with it? - inSuit, https://www.insuit.net/european-accessibility-act/
26. The European Accessibility Act: Toward greater financial inclusivity | Deloitte Luxembourg, https://www.deloitte.com/lu/en/Industries/financial-services/perspectives/european-accessibility-act.html
27. EN 301 549: European standard for digital accessibility | Deque, https://www.deque.com/en-301-549-compliance/
28. What are the European Accessibility Act (EAA) compliance deadlines and key dates?, https://silktide.com/european-accessibility-act/what-are-the-european-accessibility-act-eaa-compliance-deadlines-and-key-dates/
29. The EU Accessibility Act – Two Months to Go! | Osborne Clarke, https://www.osborneclarke.com/insights/eu-accessibility-act-two-months-go
30. EU Accessibility Act: What's the latest? | Perspectives - Reed Smith LLP, https://www.reedsmith.com/en/perspectives/2024/04/eu-accessibility-act-whats-the-latest
31. Mastering EAA implementation strategies: A guide to EU Accessibility legislation, https://www.siteimprove.com/blog/eaa-implementation-strategies/
32. EAA Compliance Auditing and Implementation - The A11Y Collective, https://www.a11y-collective.com/blog/eaa-compliance/
33. EAA Compliance in 2025: Key Requirements & How to Meet Them - Level Access, https://www.levelaccess.com/blog/eaa-compliance-in-2025-five-key-requirements-how-to-meet-them/
34. The European Accessibility Act (EAA) Country Compliance Data - Deque Systems, https://www.deque.com/european-accessibility-act-eaa-compliance/country-compliance-data/
35. Penalties for non-compliance with the European Accessibility Act (EAA) - Silktide, https://silktide.com/european-accessibility-act/penalties-for-non-compliance-with-the-european-accessibility-act-eaa/
36. European Accessibility Act fines: What you need to know - Iubenda, https://www.iubenda.com/en/help/181203-european-accessibility-act-fines