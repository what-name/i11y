# i11y - AI-Driven Accessibility Auditor

Intelligent Accessibility. International Compliance.

## Project Overview

**i11y** is an automated accessibility auditing system with two modes:

1. **Axe Quick-Scan** (`bun run axe <url>`) — Fast static analysis using axe-core, crawls up to 50 pages, generates human-readable reports. Supports **localized reports** (English, German).

2. **AI Agent Audit** (`bun run audit`) — Deep testing using a real screen reader (VoiceOver via Guidepup), LLM-driven navigation, catches the ~60% of issues that static tools miss.

## Current Focus: Defense Mode

**Defense Mode** proves websites ARE accessible for ADA lawsuit response. The agent completes real tasks (checkout, login, form submission) to generate evidence that a blind user can use the site.

```bash
# Defense audit - prove site works
AUDIT_URL="https://shop.com" AUDIT_MODE="defense" AUDIT_GOAL="checkout" \
ALLEGATIONS="Cannot add items to cart, checkout is inaccessible" \
bun run audit
```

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

# Defense mode
AUDIT_URL="https://shop.com" AUDIT_MODE="defense" AUDIT_GOAL="checkout" \
ALLEGATIONS="1. Cannot add items to cart 2. Checkout inaccessible" \
bun run audit
```

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `AUDIT_URL` | Target URL (required) | - |
| `AUDIT_GOAL` | Task: explore, checkout, login, form, search | explore |
| `AUDIT_MODE` | Mode: audit, defense, vpat | audit |
| `MAX_STEPS` | Maximum navigation steps | 100 |
| `ALLEGATIONS` | Lawsuit allegations to test (defense mode) | - |
| `SITE_CONTEXT` | Optional site description for agent context | - |
| `CEREBRAS_API_KEY` | API key (in .env file) | Required |

## Architecture

```
┌───────────────────────────────────────────────────────────────┐
│                         i11y                                  │
├───────────────────────────┬───────────────────────────────────┤
│     Axe Quick-Scan        │       AI Agent Audit              │
│     (bun run axe)         │       (bun run audit)             │
├───────────────────────────┼───────────────────────────────────┤
│ • Crawls sitemap + DOM    │ • Real VoiceOver screen reader    │
│ • Axe-core analysis       │ • Two-phase Thinking→Executor LLM │
│ • WCAG categorization     │ • Keyboard-only navigation        │
│ • ~40% issue detection    │ • ~95% issue detection            │
└───────────────────────────┴───────────────────────────────────┘
```

### Tech Stack
- **Runtime:** Bun (Node.js ES Modules)
- **Browser:** Playwright (WebKit for macOS)
- **Static Analysis:** @axe-core/playwright
- **Screen Reader:** @guidepup/guidepup (real VoiceOver)
- **LLM:** Cerebras Cloud SDK (Qwen 3 235B)
- **Architecture:** Two-phase Thinking→Executor pattern

## Output Reports

**Axe Mode** generates in `evidence/<domain>_axe_<timestamp>/`:
- `report.pdf` — Professional PDF report
- `report.md` — Human-readable Markdown
- `report.json` — Structured data
- `raw/pages.jsonl` — Per-page raw axe output

**Agent Mode** generates in `evidence/<domain>_<timestamp>/`:
- `interaction_log.md` — Step-by-step audit trail
- `agent_issues.json` — Reported accessibility issues
- `video/` — Screen recording of the audit

## macOS Setup (Required for AI Agent)

### 1. Install Dependencies

```bash
bun install
npx @guidepup/setup  # Grants accessibility permissions
```

### 2. Enable VoiceOver AppleScript Control

**Critical on macOS 15+ (Sequoia):**

1. Open **VoiceOver Utility** (Cmd+F5 to start VoiceOver, then VO+F8)
2. Go to **General** tab
3. Check **"Allow VoiceOver to be controlled with AppleScript"**
4. Close VoiceOver Utility
5. Restart VoiceOver (Cmd+F5 twice)

### 3. Run Your First Audit

```bash
AUDIT_URL="https://example.com" bun run audit
```

### Troubleshooting

| Issue | Solution |
|-------|----------|
| Test hangs at "Running 1 test" | Kill VoiceOver in Activity Monitor, restart |
| VoiceOver commands slow | Check VoiceOver not in zombie state |
| No speech detected | Ensure AppleScript control is enabled |

## KeyShow: Keystroke Visualizer for Legal Evidence

For ADA defense cases, KeyShow displays captured keyboard events on screen during audit recordings, proving the AI agent uses actual keyboard commands.

### Quick Setup

```bash
# Compile and install
swiftc keyShow.swift -o KeyShow
chmod +x osascript-shim.sh
sudo ln -sf $(pwd)/osascript-shim.sh /usr/local/bin/osascript
sed -i '' 's|"/usr/bin/osascript"|"osascript"|g' node_modules/@guidepup/guidepup/lib/macOS/runAppleScript.js
```

### Usage

```bash
# Terminal 1: Start KeyShow
./KeyShow

# Terminal 2: Run audit
AUDIT_URL="https://example.com" bun run audit
```

### Auto-Start on Mac Mini (LaunchAgent)

For headless Mac Mini setups, configure KeyShow to start automatically on login:

```bash
# Create LaunchAgent plist
cat > ~/Library/LaunchAgents/com.i11y.keyshow.plist << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.i11y.keyshow</string>
    <key>ProgramArguments</key>
    <array>
        <string>/path/to/i11y/KeyShow</string>
    </array>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
</dict>
</plist>
EOF

# Load immediately
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.i11y.keyshow.plist

# Verify running
launchctl list | grep keyshow
```

### Display Resolution for Mac Mini (Critical for Screen Recording)

Set display to **native 1080p** (not scaled). Dummy HDMI plugs often advertise 4K, causing macOS to capture at 3840×2160 even when UI is scaled to 1080p. This causes frame drops and lag in recordings.

System Settings → Displays → Select "1920 × 1080 (low resolution)" — the pixelated-looking option, not the smooth "Default" or scaled option.

### PATH Setup for Mac Mini (Critical for SSH)

The osascript shim must be found before `/usr/bin/osascript`. Non-interactive SSH sessions get a minimal PATH that doesn't include `/usr/local/bin`, so Playwright/guidepup would bypass the shim.

Add to `~/.zprofile` on Mac Mini:

```bash
eval "$(/opt/homebrew/bin/brew shellenv)"
# CRITICAL: /usr/local/bin MUST be first for osascript shim
export PATH="/usr/local/bin:/opt/homebrew/Cellar/node@22/22.21.1_4/bin:/opt/homebrew/bin:$HOME/.bun/bin:$PATH"
```

Verify it works:
```bash
ssh user@mac-mini "source ~/.zprofile && which osascript"
# Should return: /usr/local/bin/osascript
```

### Screen Recording Permission (macOS)

Full-screen recording (with VoiceOver cursor + KeyShow overlay) requires Screen Recording permission:

1. System Settings → Privacy & Security → Screen Recording
2. Add Terminal.app (or the app running ffmpeg)
3. Toggle ON

Without this permission, ffmpeg will fail with "Input/output error".

### How Screen Recording Works

The screen recorder (`src/lib/screenRecorder.ts`) captures full-screen video during audits for legal evidence.

**Architecture:**
1. **Capture:** Uses macOS built-in `screencapture -v -C` command (not ffmpeg directly)
   - Works reliably via SSH (unlike ffmpeg which has permission issues)
   - Captures cursor movement (`-C` flag)
   - Outputs raw `.mov` file (uncompressed, large)

2. **Compression:** Post-processes with ffmpeg using hardware acceleration
   - Uses `h264_videotoolbox` (Apple Silicon hardware encoder) - very fast
   - Falls back to `libx264 -preset ultrafast` if hardware fails
   - Scale to 1920px width, 24fps, quality level 45
   - Typically 90%+ size reduction (e.g., 557MB → 53MB)
   - 600 second timeout (handles even 1GB+ files)

**Performance (Apple Silicon):**
| File Size | M1 Pro Time | M1 Time (est) |
|-----------|-------------|---------------|
| 200 MB    | ~25s        | ~35s          |
| 500 MB    | ~70s        | ~100s         |
| 1 GB      | ~140s       | ~200s         |

**TODO - Windows support:**
When moving to Windows, screen recording needs a full rewrite:
- **Capture:** `screencapture` is macOS-only; Windows needs ffmpeg gdigrab, OBS CLI, or similar
- **Compression:** VideoToolbox is macOS-only; Windows needs NVENC/QSV/AMF or software fallback
- Low-powered cloud instances (no GPU) will use software encoding - 5-10x slower
- 600s timeout may not be enough for large files on slow instances
- Test both capture and compression on target Windows hardware before production

**Cleanup flow when audit ends:**
1. Send SIGINT to screencapture (graceful stop)
2. Wait up to 10s for graceful exit
3. If no exit, send SIGKILL
4. Run ffmpeg compression with hardware acceleration (up to 600s timeout)
5. If hardware fails, retry with software encoding
6. Delete raw file, keep compressed `.mp4`
7. 20s final fallback prevents infinite hangs

**If compression fails:**

Symptoms:
- Evidence folder contains `screen_recording_raw.mov` instead of `screen_recording.mp4`
- Large file size (100MB+ instead of 10-40MB)
- Log shows timeout or encoding errors

Manual fix with hardware acceleration:
```bash
ffmpeg -y -i evidence/<folder>/screen_recording_raw.mov \
  -vf "scale=1920:-2" -r 24 -c:v h264_videotoolbox -q:v 45 \
  -pix_fmt yuv420p -an evidence/<folder>/screen_recording.mp4
```

Or software fallback (slower but always works):
```bash
ffmpeg -y -i evidence/<folder>/screen_recording_raw.mov \
  -vf "scale=1920:-2" -r 24 -c:v libx264 -preset ultrafast -crf 23 \
  -pix_fmt yuv420p -an evidence/<folder>/screen_recording.mp4
```

This is not a critical failure - the video evidence is captured, just not compressed.

### Removal

```bash
sudo rm /usr/local/bin/osascript
rm /tmp/keyshow_commands.txt KeyShow
launchctl bootout gui/$(id -u) ~/Library/LaunchAgents/com.i11y.keyshow.plist
rm ~/Library/LaunchAgents/com.i11y.keyshow.plist
```

## Documentation

| Document | Purpose |
|----------|---------|
| `CLAUDE.md` | Development instructions, quick reference |
| `ARCHITECTURE.md` | Detailed design, agent behavior analysis |
| `docs/EAA_COMPLIANCE_GUIDE.md` | European Accessibility Act details |

## Compliance Context

i11y helps with compliance for:
- **European Accessibility Act (EAA)** — Enforceable June 2025, requires WCAG 2.1 Level AA (EN 301 549)
- **ADA Title III** — US accessibility requirements for commercial websites
- **Section 508** — US federal agency requirements

See `docs/EAA_COMPLIANCE_GUIDE.md` for detailed EAA analysis.

## Roadmap

**Completed:**
- [x] Axe Quick-Scan with crawling and PDF reports
- [x] AI Agent with VoiceOver integration
- [x] Two-phase Thinking→Executor LLM architecture
- [x] Defense mode with allegations support
- [x] KeyShow keystroke visualizer

**In Progress:**
- [ ] Search-first navigation for e-commerce
- [ ] Agent recovery optimization

**Future:**
- [ ] Vision capability for contrast/reflow testing
- [ ] API/Queue for batch processing
- [ ] Telegram bot interface
