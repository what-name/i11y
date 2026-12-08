# i11y

**Development Preview** — An AI accessibility testing agent that navigates live websites through **real macOS VoiceOver** (no DOM peeking), paired with a multi-page **Axe-core** static scanner that generates English/German PDF reports alongside Markdown and JSON output.

> [!NOTE]
> **Status: Mid-development preview.** Both the static scanner and the VoiceOver agent work end-to-end on real websites, but the AI agent is an active research/prototype harness — it still hits focus traps and toolbar escapes on complex sites and needs further prompt/recovery iteration before relying on it in production.

## Demo

Four live macOS VoiceOver runs (Apple MacBook Pro configurator, IKEA BILLY bookcase → Add to Bag, Wikipedia live search, and MDN Web Docs ARIA modal search) — **zero DOM access**, real keyboard shortcuts shown via KeyShow, and live VoiceOver captions bottom-left:

![i11y live macOS VoiceOver agent navigating Apple, IKEA, Wikipedia, and MDN](https://github.com/what-name/i11y/releases/download/demo-assets/i11y_demo_reel.gif)

<details>
<summary>Full-resolution MP4 version (49s, with playback controls)</summary>

https://github.com/user-attachments/assets/df492b41-c1ba-4527-8cff-0b6620366d5b

</details>

---

## Why This Exists

Automated static scanners (`axe-core`, Lighthouse, WAVE) only inspect the DOM — they miss the majority of real screen-reader failures like broken focus order, silent modals, unreachable controls, and confusing keyboard traps.

`i11y` was originally built around real-world ADA web accessibility testing (including **defense mode**, where the agent attempts to complete a concrete user task such as checkout to verify whether a blind screen-reader user can actually use a flow), and also works as a general-purpose accessibility auditor.

The core constraint in agent mode is strict: **the LLM never sees the DOM or a screenshot**. Its only input is what VoiceOver actually speaks (`spokenPhraseLog`), and its only output is keyboard/VoiceOver commands.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                                 i11y                                 │
├─────────────────────────────────┬────────────────────────────────────┤
│       Axe Quick-Scan            │        AI VoiceOver Agent          │
│       (bun run axe)             │        (bun run audit)             │
├─────────────────────────────────┼────────────────────────────────────┤
│ • Playwright Chromium crawler   │ • Playwright WebKit + macOS VO     │
│ • Sitemap + BFS DOM discovery   │ • Real VoiceOver via Guidepup fork │
│ • Cookie banner dismissal       │ • Zero DOM access (audio only)     │
│ • Axe-core WCAG 2.1 AA scan     │ • Two-phase Thinking -> Executor   │
│ • Duplicate titles, redundant   │ • Any OpenAI-compatible LLM API    │
│   links & optional link check   │ • Optional KeyShow + MP4 recording │
│ • EN / DE PDF, Markdown, JSON   │ • Full interaction log & findings  │
└─────────────────────────────────┴────────────────────────────────────┘
```

### Two-Phase Agent Loop (`src/audit.spec.ts`)

Each step separates reasoning from tool execution:

```
VoiceOver spokenPhraseLog
        │
        ▼
1. THINKING CALL  (temp 0.7, no tools)
   Full VoiceOver mental-model prompt + cleaned history + stuck warnings
   Outputs reasoning ending with:  DECISION: [action]
        │
        ▼
2. EXECUTOR CALL  (temp 0.1, tool_choice: "required")
   Maps the decision to one tool call:
   navigate(...) | type_text(...) | report_finding(...) | finish_audit(...)
        │
        ▼
3. Guidepup executes real VoiceOver keyboard command
   Logs hearing + reasoning + action to evidence/<domain>_<timestamp>/
```

---

## What Works vs. Work in Progress

**Working today:**
- **Axe Quick-Scan (`bun run axe`):** Multi-page crawl (sitemap + BFS), cookie banner dismissal, WCAG 2.1 AA categorization, duplicate page titles, redundant adjacent links, optional `--check-links` broken-link checker, localized English/German `report.pdf` (core WCAG, recommendations, passes, and methodology sections), plus English `report.md`, `report.json`, and `raw/pages.jsonl`.
- **VoiceOver AI Agent (`bun run audit`):** Real macOS VoiceOver control via a muted/low-latency `@guidepup/guidepup` fork, configurable OpenAI-compatible LLM client (defaults to OpenRouter + `deepseek/deepseek-v4.1-flash`), full un-truncated interaction logs (`interaction_log.md`, `findings.json`, `full_llm_context.json`), and macOS full-screen recording with `ffmpeg` VideoToolbox compression.
- **KeyShow overlay (`KeyShow` / `keyShow.swift` + `osascript-shim.sh`):** Transparent floating macOS HUD that displays intercepted AppleScript/VoiceOver keystrokes during recordings.

**WIP / known limitations:**
- **macOS only for AI agent mode** (Playwright WebKit + macOS VoiceOver + `screencapture`). Axe Quick-Scan is cross-platform.
- **VoiceOver Rotor (`VO+U`) and landmark jumps** are not yet implemented.
- **Recovery on complex sites** can still loop on browser toolbar escapes, custom carousels, or poorly labeled overlays.
- **Text entry** falls back to `page.keyboard.type()` because `voiceOver.type()` is unreliable in WebKit.
- **Two LLM calls per step** (Thinking + Executor); collapsing to direct decision parsing is an open optimization.

---

## Quick Start

### Prerequisites

- [Bun](https://bun.sh/) (or Node.js >= 20)
- **For Axe Quick-Scan only:** macOS, Linux, or Windows (no LLM API key needed)
- **For AI VoiceOver Agent:** macOS with VoiceOver enabled + an OpenAI-compatible API key (OpenRouter recommended)

### 1. Install Dependencies & Browsers

```bash
bun install
bunx playwright install chromium webkit
```

### 2. Run Axe Quick-Scan (No API Key or Screen Reader Needed)

```bash
# English report (PDF + Markdown + JSON)
bun run axe https://example.com --max-pages 10

# German report
bun run axe https://example.com --max-pages 10 --lang de

# Include broken link checks (slower)
bun run axe https://example.com --max-pages 10 --check-links
```

Output is saved to `evidence/<domain>_axe_<timestamp>/`.

### 3. Configure & Run the AI VoiceOver Agent (macOS)

1. Copy `.env.example` to `.env` and set your LLM provider:

```bash
cp .env.example .env
```

```env
LLM_API_KEY=your_openrouter_or_provider_key
LLM_BASE_URL=https://openrouter.ai/api/v1
MODEL_ID=deepseek/deepseek-v4.1-flash
```

Any OpenAI-compatible chat completions endpoint works (OpenRouter, OpenAI, Cerebras, local vLLM/Ollama, etc.).

2. Grant Guidepup accessibility permissions and enable VoiceOver AppleScript control:

```bash
bun run setup:mac
```

Then open **VoiceOver Utility** (`Cmd+F5` to start VoiceOver, then `VO+F8`) → **General** → check **"Allow VoiceOver to be controlled with AppleScript"**, and restart VoiceOver (`Cmd+F5` twice).

3. Run an audit:

```bash
# General exploration audit
AUDIT_URL="https://example.com" MAX_STEPS="30" bun run audit

# Task-focused defense mode (complete a specific user journey)
AUDIT_URL="https://apple.com" AUDIT_MODE="defense" \
TASK="Add MacBook Pro to bag" MAX_STEPS="50" bun run audit
```

> **Keyboard layout note:** VoiceOver's repeat-last-phrase shortcut defaults to `VO_REPEAT_KEY="Control+Option+z"` (US QWERTY). On German QWERTZ keyboards, set `VO_REPEAT_KEY="Control+Option+y"`.

### 4. Optional: KeyShow Keystroke Overlay (macOS)

`KeyShow` renders live VoiceOver key combos on screen during recordings by intercepting Guidepup's `osascript` calls. A prebuilt Apple Silicon (`arm64`) binary is included, or recompile from `keyShow.swift`:

```bash
# Optional rebuild (required on Intel Macs)
swiftc keyShow.swift -o KeyShow

# Install osascript shim (the guidepup fork already invokes "osascript" from PATH)
chmod +x osascript-shim.sh
ln -sf "$(pwd)/osascript-shim.sh" /usr/local/bin/osascript

# Terminal 1: start overlay
./KeyShow

# Terminal 2: run audit
AUDIT_URL="https://example.com" bun run audit
```

For running VoiceOver on a headless Mac Mini with an HDMI dummy plug, see [docs/HEADLESS_MAC_SETUP.md](docs/HEADLESS_MAC_SETUP.md).

---

## Setup With Claude Code / Codex

If you want an AI coding agent to configure the environment, verify dependencies, or iterate on prompts with you, paste this into Claude Code or Codex in the repo root:

```text
Read AGENTS.md and help me set up and run i11y on this machine.
First verify bun, Playwright browsers, and .env (LLM_API_KEY / LLM_BASE_URL / MODEL_ID),
run a quick `bun run axe https://example.com --max-pages 2` smoke test,
and then walk me through any remaining macOS VoiceOver permissions needed for `bun run audit`.
```

---

## Environment Variables

| Variable | Description | Default |
|---|---|---|
| `LLM_API_KEY` | OpenAI-compatible API key (`OPENROUTER_API_KEY` also accepted) | Required for `audit` |
| `LLM_BASE_URL` | Chat completions API base URL | `https://openrouter.ai/api/v1` |
| `MODEL_ID` | Model slug | `deepseek/deepseek-v4.1-flash` |
| `LLM_PROVIDER` | Optional comma-separated OpenRouter provider pin (e.g. `coreweave/fp8`) | — |
| `AUDIT_URL` | Target URL | `https://example.com` |
| `AUDIT_MODE` | `audit` or `defense` (task-completion mode) | `audit` |
| `AUDIT_GOAL` | `explore`, `checkout`, `login`, `form`, `search`, `test_commands` | `explore` |
| `TASK` | Specific task to complete (required when `AUDIT_MODE=defense`) | — |
| `SITE_CONTEXT` | Optional plain-text context about the target site | — |
| `MAX_STEPS` | Step budget | `100` |
| `COMPRESS_VIDEO` | Set to `false` to keep uncompressed `.mov` screen recording | `true` |
| `VO_REPEAT_KEY` | Initial VoiceOver repeat-phrase key combo | `Control+Option+z` |

---

## License

Copyright (C) 2025–2026 Chris.

Licensed under the [GNU General Public License v3.0](LICENSE).
