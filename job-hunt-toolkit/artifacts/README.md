# Artifacts

Claude Artifacts are HTML pages published from Claude. They start private to you.

## job-tracker/

A five-column kanban (Backlog → To do → Active → Interviewing → Closed) backed by the
artifact's built-in database (`window.claude.use("db")`). Scheduled tasks write to it with the
ArtifactData tool; you edit status, notes and checkoffs on the page.

**Publish it:** ask Claude to "publish `artifacts/job-tracker/index.html` as an artifact", then
replace `{{TRACKER_URL}}` in the file (and in the scheduled-task prompts) with the URL it gets,
and republish.

Mobile: columns become tabs. Desktop: drag cards between columns.

### Data schema (collection `jobs`, one document per role; doc id = lowercase `company-reqid` slug)

| Field | Type | Notes |
|---|---|---|
| title, company | string | |
| pay | string | e.g. "$150K–$180K" or "" |
| status | enum | new, todo, applied, interviewing, offer, rejected, ghosted, withdrawn, ignored |
| fit | 0–100 | only for new/todo |
| link | url | posting |
| source | string | Dice, Indeed, ZipRecruiter, LinkedIn |
| appliedOn, statusChangedOn, lastResponse, followedUpOn, updatedOn | YYYY-MM-DD | |
| emailSubject, emailFrom, emailDate, emailSearch, emailUrl, contact | string | latest relevant email, findable by subject/search |
| notes | string | candidate's own; Claude only appends |
| resume | `{status: pending\|needs-info\|ready, url}` | |
| gapQuestions | `[{q, a}]` | exactly 5 when status is needs-info |
| interviews | `[{date, with, thankYouSent, draftUrl, draftSubject}]` | |
| tasks | `[{text, due, link, done, doneOn}]` | |
| updatedBy | "claude" \| "page" | |

Collection `meta`, doc `sync`: `{lastRun, summary}` shown in the header.

Arrays replace wholesale on update: always resend the full array.

## Other artifacts used during the search (not included)

These were one-off pages built from the workflows and contain personal details, so they stay private:

- **Interview study guide** — see `workflows/07-interview-prep.md` for the prompt.
- **Offer negotiation plan** — see `workflows/08-offer-negotiation.md`.
- **Master-resume bullet drafts** — see `workflows/09-master-resume-upkeep.md`.
