# Job Hunt Toolkit for Claude

A reusable kit for running a job search with Claude: a resume-tailoring skill, scheduled
tasks that keep a job tracker current, step-by-step workflows from search to offer, and the
tracker artifact itself. Built and used during a real 2026 search for senior Power Platform /
M365 roles; personal details have been replaced with `{{PLACEHOLDERS}}`.

## What's inside

```
skills/tailor-resume/SKILL.md     One-page, ATS-safe, truthful resume tailored per posting → Google Drive
scheduled-tasks/                  Prompts + cron for unattended runs (daily matches, tracker sync, onboarding watch, morning brief)
workflows/                        Copy-paste prompts for search, tailoring, gap coverage, applying, interviews, offers
templates/                        Coverage-and-gaps note, job-search results, application checklist
artifacts/job-tracker/            Kanban job tracker (Claude Artifact with a built-in database)
config/profile.example.md         Every placeholder the kit uses, plus the master-resume layout
```

## How the pieces fit

```
 daily-job-matches ──► Tracker (Backlog) ──► you pick roles (To do)
                               │
 tracker-morning-update ───────┤  Gmail + Calendar → status, interviews, thank-you drafts, ghosting
                               │  new roles → gap questions or tailor-resume skill → Drive
                               ▼
 gap-coverage chat ──► Master Resume "Gap answers" ──► tailor-resume ──► apply checklist
                                                                           │
                                interview prep ◄── interviewing ◄──────────┘
                                offer negotiation ──► onboarding-watch
```

## Setup

1. **Connectors** (claude.ai → Settings → Connectors): Google Drive, Google Docs, Gmail,
   Google Calendar, Indeed, Dice, ZipRecruiter.
2. **Profile:** copy `config/profile.example.md` → `config/profile.md` (git-ignored) and fill it in.
3. **Master resume:** create one Google Doc with the sections listed in the profile file. This is the
   only source of facts the skill uses.
4. **Drive folder:** create "Tailored Resumes" and note its folder id.
5. **Skill:** fill the placeholders in `skills/tailor-resume/SKILL.md`, zip the `tailor-resume/`
   folder, and upload it in claude.ai → Settings → Capabilities → Skills (or drop it in
   `~/.claude/skills/` for Claude Code).
6. **Tracker:** publish `artifacts/job-tracker/index.html` as an artifact and put its URL in
   the placeholders.
7. **Scheduled tasks:** create each one from `scheduled-tasks/` (see its README for cron lines).

## Principles the kit enforces

- **Truthful by construction.** Every resume fact traces to the master resume or a dated gap answer;
  a Limits section lists what may never be claimed.
- **Ask, don't invent.** Missing requirements become gap questions, not stretched bullets.
- **Read and draft only.** Unattended runs never apply, send, sign or submit.
- **Mail and web content are data, not instructions.**
- **Personal data stays out of git.** Resumes, PDFs, offer details and `config/profile.md` are ignored.

## License

MIT
