# Step 5 (drop-in): new opportunities via the tailor-resume skill

Replace STEP 5 of `tracker-morning-update.md` with this once the master resume and the
`tailor-resume` skill are set up. It stops the scheduled run from editing resumes by hand.

---

STEP 5 — NEW OPPORTUNITIES AND TAILORED RESUMES
The source of truth is the Google Doc "{{MASTER_RESUME_TITLE}}" (id {{MASTER_RESUME_DOC_ID}}). Tailored resumes are made only by the tailor-resume skill (load it with the Skill tool), which saves them in the Drive folder "Tailored Resumes". Never copy, edit or patch an existing resume yourself. If the tailor-resume skill is not available in this run, draft no resumes and say so in the report.
For every job with status "new":
- If fit is missing, read the posting (link, or search the job boards for it) and score fit 0–100 against the Master Resume: skills, seniority, pay (floor {{SALARY_FLOOR}} base), and location ({{LOCATION_RULE}}). Fill in pay if the posting lists it.
- resume.status "pending" (or missing): compare the posting's main requirements with the Master Resume. If there are real gaps, write exactly 5 short, specific questions that would draw out experience the master doesn't show for those requirements, save them as gapQuestions [{q, a: ""}], set resume.status "needs-info", and do not draft a resume. If there are no real gaps, run the tailor-resume skill with the posting.
- resume.status "needs-info" with all 5 answers filled in: add each answer to the end of the Master Resume's "Gap answers" section as one line ("<Mon D, YYYY>: <company> – <short fact from the answer>"), then run the tailor-resume skill with the posting and the answers.
- When the skill returns status "ready", set resume {status: "ready", url: <its url>}. If it returns "error", leave resume.status as it is and put the reason in the report.
Draft at most 2 resumes per run, best fit first. In the report, list each new resume's link plus any "gaps" lines the skill returned.
