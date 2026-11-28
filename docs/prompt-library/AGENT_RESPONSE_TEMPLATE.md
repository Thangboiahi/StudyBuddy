# Coding Agent Response Template

**Template ID:** ASB-AGENT-RESPONSE  
**Version:** 1.0.0

The implementation agent must return one concise response in one fenced Markdown code block. Keep it brief, but include enough evidence for Gemini Chat to decide whether to accept the task or issue a corrective prompt.

## One-click-copyable response format

```text
TASK: [ID] — [short name]
STATUS: COMPLETE | PARTIAL | BLOCKED
MODEL / THINKING: [actual model and effort, or unavailable]
CHANGED: [files, comma-separated; include docs]
RESULT: [1–3 concise bullets describing what now works]
CHECKS: [exact commands with PASS/FAIL/NOT RUN]
RISKS: [none, or exact unresolved issue]
GIT: [branch] | [commit SHA] | PUSHED / NOT PUSHED (reason)
NEXT: [next logical task ID/objective, or NONE]
```

## Rules

- `COMPLETE` means all scoped acceptance criteria passed.
- `PARTIAL` means some scoped work is implemented but acceptance is incomplete.
- `BLOCKED` means work could not proceed safely or a required dependency/decision/access is missing.
- List real changed files; do not say “various files”.
- Name the actual model and effort used. If unavailable or unknown, say so.
- Include exact commands and whether they passed. `NOT RUN` is acceptable when explained; fabricated test success is not.
- `PUSHED` requires verification of the intended remote branch/commit. A local commit or pending sync is not a push.
- If Git push is blocked, retain the local commit and state the exact blocker.
- Include only material risks; say `none` only when there are none known.
- Keep the full response brief. Do not include a tutorial, project history or speculative claims.
