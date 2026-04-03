# ER Agent Flow Board

Small browser-based prototype that shows one fictional ER patient moving through a toy multi-agent workflow:

- Triage Nurse Agent
- ED Doctor Agent
- Optional Specialist Agent
- Auditor Agent

This is an educational orchestration demo only. It is not for clinical use.

## Run locally

Because the app is plain static HTML/CSS/JS, you can run it with any simple local server.

### Option 1

```bash
python3 -m http.server 8000
```

Then open `http://127.0.0.1:8000`.

### Option 2

Open `index.html` directly in a browser.

## What is included

- 3 mocked cases: chest pain, psych hold / agitation, ankle injury
- Deterministic rule-based agent behavior
- Step mode and auto-play mode
- Flow board with visible optional specialist branch
- Trace log with structured per-step detail
- Auditor verdict badge and workflow stats

## Files

- `index.html`: page structure
- `styles.css`: UI styling and motion
- `workflow.js`: mock data and pure workflow logic
- `app.js`: browser state, rendering, and interactions

## Swapping mock agents for real LLM/tool agents later

Keep the front-end state model and replace the deterministic functions in `workflow.js` with async agent calls.

Suggested path:

1. Replace `triageDecision`, `doctorDecision`, `specialistDecision`, and `auditorDecision` with async wrappers.
2. Keep the same structured step shape so the UI does not need to change.
3. Add guardrails and schema validation before anything reaches the renderer.
4. Preserve the disclaimer and keep simulated logic clearly separated from real clinical workflows.
