# 02 · Tailor a resume to a posting

**Needs:** the `tailor-resume` skill, Google Drive + Docs connectors, the master resume.

## Prompt
> Tailor my resume for this posting: <URL or pasted text or screenshots>. Put the PDF and a coverage-and-gaps note in `<company>-<role>/`.

## Output (per posting folder)
- `<Name> Resume - <Company> <Role>.pdf` (and the Google Doc in Tailored Resumes)
- `coverage-and-gaps.md` from `templates/coverage-and-gaps.md`:
  1. **Fit risks first**: on-site, pay unknown or below floor, title level, clearance, travel.
  2. **Coverage table**: each requirement → Strong / Met / Partial / Not shown → where on the page.
  3. **Up to 5 gap questions** that would strengthen the resume if true.

## Rules
- Every fact comes from the master resume or the candidate's answers. No invented numbers.
- One page, ATS-safe, required keywords in bullets in the posting's own wording.
- When answers come back, log them to the master's "Gap answers" and rebuild from the master (see `03-gap-coverage.md`).
