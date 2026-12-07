# Phase 24 — Real-Browser QA: Study Buddy AI Companion, Live Graded Exam Lockout & 4-Viewport Audit (`P24-02`)

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Date:** 7 December 2026  
**Target Environment:** `http://localhost:3000` (`STUDY_BUDDY_DEMO_MODE=true`, `NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE=true`)  
**Browser Auditor:** Antigravity `browser` subagent (`df026fcc-7bbb-422d-a08b-9d3238bdd184`, host-verified origin `http://localhost:3000`, `0` blocked origins)

---

## 1. End-to-End Companion Workflows (`Maya Sen` on `/app`, `1440x900`)

| Workflow | Measured Browser Result | Notes |
|---|---|---|
| Topbar Trigger & Grounded Context Strip | **PASS** | `[data-tour="ai-companion-trigger"]` (`106.5x44` on `1440x900`) opened `Study Buddy Companion` drawer (`512x900`, `x=928, y=0`); counts displayed `Syllabuses: 1`, `Today Tasks: 1`, `Weak Topics: 2`, `Errors Open: 2` |
| External-AI Copilot (`0 Credits`) | **PASS** | Clicking `"Generate Grounded Prompt"` generated a schema-`1.0.0` prompt (`0 Credits Used`, `contextSummary` pills); `"Copy Prompt"` rendered `"Prompt copied to clipboard (0 credits consumed)."`; `"Download .txt"` & `"Open in Import Centre"` (`/app/imports?artifact=syllabus`) rendered cleanly |
| Integrated Tutor Chat, Citations & Quota | **PASS** | Initial quota `39 / 40 credits left` (`98%`); sending `"Help me drill my weakest topic"` produced grounded reply (`Study Buddy Demo Tutor (Deterministic)`, `1 credit`) with `Weak Topic`, `Error Notebook`, `Today Task`, and `Syllabus` citations, non-destructive `Suggested Plan Action` (`Approval Required — Personal Schedule Never Overwritten`, `/app/planner` link), and decremented quota to `38 / 40 credits left` while External Copilot remained `0 Credits` |
| `Ctrl+K` Command Palette Launch & Fix Re-Verification | **PASS (after fix)** | Initial QA pass caught `onOpenCompanion` missing from `CommandPalette`'s prop forwarding in `src/components/layout/CommandPalette.tsx` (`0` results for `"companion"`). Fixed forwarding in `CommandPalette.tsx` + added SSR assertion in `tests/unit/ai-companion-ui.test.ts`; re-verified `Ctrl+K` -> `"companion"` (rank #1 `"Open Study Buddy AI Companion"`) -> `Enter` (`1` drawer dialog in `Integrated Tutor` tab, `0` Command Palette dialogs) -> `Escape` (`0` dialogs), and `Ctrl+K` -> `"copilot"` (rank #1 `"Open Zero-Credit External-AI Copilot"`) -> `Enter` (`External Copilot` tab `aria-selected="true"`) -> `Escape` (`0` dialogs) |

---

## 2. Live Server-Authoritative Graded Exam Lockout E2E (`Maya Sen` on `/app/exams`)

1. Selected `Examination Mode (Official Timed)` on `UPSC Prelims Polity & CSAT Mock #1`, entered Waiting Lobby, and started Attempt #2 (`status: in_progress`).
2. Clicked topbar `"Companion"` while `in_progress` -> **`Graded Examination Lockout Active`** shield rendered live with test title `UPSC Prelims Polity & CSAT Mock #1` and `Assessment Integrity Guard` notice, hiding/blocking both Copilot & Tutor tabs/composers (`copilotTabCount: 0`, `tutorTabCount: 0`, `genPromptCount: 0`, `askInputCount: 0`).
3. Closed drawer (`Escape`), submitted graded attempt (`Attempt Finalized & Submitted`), and re-opened `"Companion"` -> Lockout Shield disappeared immediately (`hasLockoutShield: false`, `unlockedImmediately: true`) and both tabs restored.

---

## 3. Guardian Privacy Isolation (`Sunita Verma` on `/app`)

Switched persona to `Sunita Verma` (`Guardian Observer`):
- Grounded Context Strip: `Syllabuses: 0`, `Today Tasks: 0`, `Weak Topics: 0`, `Errors Open: 0`.
- Integrated Tutor displays clean consent gate (`40 / 40 credits left`); External Copilot uses starter structure only.
- Verified **`0` occurrences** across context strip, prompt preview, and Integrated Tutor of any private Arjun Verma records (`Wave Optics Phase Difference Revision`, `Gauss Law Symmetry Numericals`, `note_arjun_private_1`, `Sign-error habit`).

---

## 4. 4-Viewport & Light/Dark Theme Matrix (`Maya Sen` on `/app`)

| Viewport & Theme | Overflow (`horizontalOverflowPx`) | Measured Layout & Accessibility Observations |
|---|---|---|
| Desktop `1440x900` (Light) | `0px` | Trigger `{x: 1052.6, y: 55, w: 106.5, h: 44}`; Drawer `{x: 928, y: 0, w: 512, h: 900}`; Footer `Close` `{x: 1352.2, y: 844, w: 67.8, h: 44}` |
| Desktop `1440x900` (Dark) | `0px` | `html.dark` toggled cleanly; `Switch to light theme` active; Drawer `{x: 928, y: 0, w: 512, h: 900}` |
| Tablet `768x1024` (Dark) | `0px` | `bodyWidth: 768`, `headerWidth: 768`, Drawer `{x: 256, y: 0, w: 512, h: 1024}`, tabs `{x: 276.8, y: 287.7, w: 460.8, h: 53.6}`, zero clipping |
| Phone Portrait `390x844` (Dark) | `0px` | Closed topbar icons single-row (`Search` `44x44`, `Guide` `44x44`, `Companion` `44x44`); open renders bottom sheet (`rounded-t-2xl`, `max-h-[85dvh]`, `390.4x717.4` at `y=126.6`), header `Close` & footer `Close` inside viewport |
| Phone Landscape `844x390` (Dark) | `0px` | Side drawer `{x: 332, y: 0, w: 512, h: 390.4}`; inner `.sb-scroll-surface` scrolls cleanly to `Ask Study Buddy` (`{x: 367.6, y: 152.8, w: 431.2, h: 96}`) while keeping header `Close` (`y=16`) & footer controls (`y=334.4`) pinned inside viewport (`closeHeaderInViewport: true`, `closeFooterInViewport: true`) |

**Console Errors / Hydration Warnings / HTTP >= 400:** `0` across both the full 4-viewport/lockout sweep and `CommandPalette` re-verification.
