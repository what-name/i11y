# AGENTS.md

Guide for coding agents (Claude Code, Codex, etc.) and contributors working on `i11y`.

## What i11y Is

`i11y` is an accessibility testing toolkit with two modes:

1. **AI Screen-Reader Agent (`bun run audit`)** — Playwright WebKit + real macOS VoiceOver (via `@guidepup/guidepup` fork) driven by an OpenAI-compatible LLM. The agent perceives **only** VoiceOver announcements (`spokenPhraseLog`) and acts **only** through keyboard commands. No DOM inspection in the agent loop.
2. **Axe Quick-Scan (`bun run axe <url>`)** — Playwright Chromium BFS crawler (sitemap + DOM links) running `@axe-core/playwright` plus duplicate-title, redundant-adjacent-link, and optional broken-link checks, generating English/German `report.pdf` (core sections) plus English `report.md` and `report.json`.

## First-Principles Design Rules

1. **No DOM shortcuts in the agent loop.** The agent is simulating a blind user on a screen reader. If VoiceOver does not announce something, it does not exist to the agent.
2. **Debug from thoughts, not just actions.** Read `evidence/<domain>_<timestamp>/interaction_log.md` and `full_llm_context.json` to see `(VoiceOver heard -> agent thinking -> action)` before changing prompts.
3. **Principles over site-specific patches.** Teach the agent general screen-reader and web patterns (containers, overlays, carousels, backtracking) rather than hardcoding site-specific rules.
4. **Never truncate LLM context or evidence logs.** Keep full announcements and reasoning intact in memory and logs so behavior stays debuggable.
5. **Avoid blind find-and-replace on VoiceOver commands.** Commands like `jumpToTop`, `interact`, and `stopInteracting` behave differently depending on where focus sits in the VoiceOver accessibility tree (see `.claude/skills/voiceover-macos-behavior/SKILL.md`).

## Key Files

### AI Agent (`bun run audit`)
- `src/audit.spec.ts` — Playwright Test entry point, VoiceOver setup, two-phase Thinking -> Executor loop, recovery logic
- `src/lib/prompts.ts` — System prompts (`HARNESS_BASE`, `DEFENSE_NAVIGATION_PRINCIPLES`, `AUDIT_NAVIGATION_STRATEGY`), memory cleaning, stuck-pattern detection, `parseDecision()`
- `src/lib/tools.ts` — LLM tool schemas (`navigate`, `type_text`, `report_finding`, `finish_audit`)
- `src/lib/preciseMemory.ts` — Full action/result history tracker
- `src/lib/evidence.ts` — Evidence folder creation and result serialization (`interaction_log.md`, `findings.json`, `audit_state.json`)
- `src/lib/screenRecorder.ts` — macOS `screencapture` + `ffmpeg` VideoToolbox/x264 post-processing (no-op on non-macOS)
- `playwright.config.ts` — WebKit / Chromium Playwright config with `@guidepup/playwright` fixture
- `keyShow.swift`, `KeyShow`, `osascript-shim.sh` — Optional macOS floating keystroke overlay for screen recordings

### Axe Static Scanner (`bun run axe`)
- `src/axeAudit.js` — CLI entry point (`--max-pages`, `--lang en|de`, `--headed`, `--check-links`)
- `src/lib/crawler.js` — Sitemap + BFS crawler and optional HEAD-based broken link checker
- `src/lib/axeRunner.js` — Per-page cookie-banner dismissal and `axe-core` execution
- `src/lib/report.js` — JSON + Markdown aggregation (WCAG violations, best practices, duplicate titles, redundant links)
- `src/lib/pdfGenerator.js` — HTML-to-PDF rendering via Playwright
- `src/lib/issueTemplates.js` — Human-readable WCAG 2.1 AA rule descriptions
- `src/lib/i18n.js` & `src/locales/{en,de}.json` — Report localization

### Reference Skills & Docs
- `.claude/skills/voiceover-macos-behavior/SKILL.md` — macOS VoiceOver tree hierarchy and context-dependent command behavior
- `.claude/skills/blind-user-experience/` — Screen-reader mental models, command references, and WCAG user impact notes
- `docs/HEADLESS_MAC_SETUP.md` — Notes for running macOS VoiceOver automation on a headless Mac Mini

## Commands

```bash
# Install dependencies + Playwright browsers
bun install
bunx playwright install chromium webkit

# Static Axe scan (cross-platform, no VoiceOver or LLM key required)
bun run axe https://example.com --max-pages 10
bun run axe https://example.com --max-pages 10 --lang de
bun run axe https://example.com --max-pages 10 --check-links

# AI VoiceOver agent (macOS with VoiceOver + AppleScript control enabled)
AUDIT_URL="https://example.com" bun run audit

# Task-focused defense mode (requires TASK)
AUDIT_URL="https://apple.com" AUDIT_MODE="defense" TASK="Add MacBook Pro to bag" MAX_STEPS="50" bun run audit

# One-time macOS Guidepup accessibility permission setup
bun run setup:mac
```

## Environment Variables

| Variable | Description | Default |
|---|---|---|
| `LLM_API_KEY` | API key for any OpenAI-compatible chat completions endpoint (also accepts `OPENROUTER_API_KEY`) | Required for `bun run audit` |
| `LLM_BASE_URL` | OpenAI-compatible API base URL | `https://openrouter.ai/api/v1` |
| `MODEL_ID` | Model slug at the configured endpoint | `deepseek/deepseek-v4.1-flash` |
| `LLM_PROVIDER` | Optional comma-separated OpenRouter provider pin (disables fallbacks) | — |
| `AUDIT_URL` | Target URL to test | `https://example.com` |
| `AUDIT_MODE` | `audit` (general exploration) or `defense` (complete a specific `TASK`) | `audit` |
| `AUDIT_GOAL` | `explore`, `checkout`, `login`, `form`, `search`, `test_commands` (ignored in `defense` mode) | `explore` |
| `TASK` | Specific user journey to complete (required when `AUDIT_MODE=defense`) | — |
| `SITE_CONTEXT` | Optional plain-text site context for the agent | — |
| `MAX_STEPS` | Maximum navigation steps | `100` |
| `VO_REPEAT_KEY` | Key combo used to trigger initial VoiceOver phrase logging (`Control+Option+y` on QWERTZ keyboards) | `Control+Option+z` |

## Agent Loop Architecture

Each step in `src/audit.spec.ts` runs two LLM calls:
1. **Thinking call** (`temperature: 0.7`, `max_tokens: 1500` via `MAX_TOKENS`, no tools) — receives the system prompt, current VoiceOver announcement, and cleaned action history; outputs reasoning ending with `DECISION: [action]`.
2. **Executor call** (`temperature: 0.1`, `tool_choice: "required"` with `"auto"` fallback) — maps the parsed decision to a single tool call (`navigate`, `type_text`, `report_finding`, or `finish_audit`).

## Known Limitations (Development Preview)

- VoiceOver automation is macOS-only and requires GUI focus + VoiceOver AppleScript control enabled.
- VoiceOver Rotor (`VO+U`) and landmark jump commands are not implemented.
- Complex JS widgets, modals, and browser-toolbar focus escapes can still stall the agent over long runs.
- Text input uses `page.keyboard.type()` directly because `voiceOver.type()` is unreliable in WebKit.
- Never run destructive TCC/privacy resets (`tccutil reset ...`) or disable Remote Management / Screen Sharing while configuring macOS permissions.
