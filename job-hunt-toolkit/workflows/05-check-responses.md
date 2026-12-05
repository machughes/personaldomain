# 05 · Check application responses

**Connectors:** Gmail (Google Calendar optional)

## Prompt
> Check my Gmail for the last <N> days for application confirmations, rejections, interview invitations, scheduling requests and recruiter replies. Skip job-alert newsletters. Update my tracker, and tell me what needs action with exact subject lines.

## Output
A short message: action items first (reply to X, pick an interview slot, send thank-you), then status changes. Exact subject lines, not links, so they can be found in a phone mail app.

## Rules
- Read and draft only. Never send, reply or apply.
- To run it every weekday, use `scheduled-tasks/tracker-morning-update.md`.
