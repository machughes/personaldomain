# 04 · Apply

## Prompt
> My resume for <company> <role> is ready. Build me an application checklist and, if the posting accepts one, a one-page cover letter dated today. Save both to `<company>-<role>/`.

## Output
- `application-checklist.md` (see `templates/application-checklist.md`): apply link and job ID, deadline, what's already done, numbered steps for the candidate (upload resume, cover letter, screening questions with suggested answers, voluntary self-ID, submit, save confirmation, align LinkedIn), and the work history exactly as it appears on the resume so auto-filled forms can be checked.
- Optional `job-breakdown.md`: what the role really is, team, level, and how the candidate's experience maps.
- Cover letter PDF/DOCX if requested.

## Rules
- Claude never submits an application. The candidate presses Submit.
- After submitting, move the tracker card to Active (or let the morning update catch the confirmation email).
