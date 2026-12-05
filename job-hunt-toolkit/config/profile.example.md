# Candidate profile (template)

Copy this file to `config/profile.md` (git-ignored) and fill it in. Every skill and
scheduled-task prompt in this repo uses these placeholders.

| Placeholder | Meaning | Example |
|---|---|---|
| `{{CANDIDATE_NAME}}` | Full name as it appears on the resume | Jane Q. Doe |
| `{{CANDIDATE_FIRST_NAME}}` | What Claude calls you | Jane |
| `{{CITY_STATE_ZIP}}` | Resume header location | Anytown, ST 00000 |
| `{{PHONE}}` / `{{EMAIL}}` / `{{LINKEDIN}}` | Resume header contact line | (555) 555-0100 • jane@example.com • linkedin.com/in/janedoe |
| `{{TIME_ZONE}}` | IANA time zone for scheduled runs | America/New_York |
| `{{SALARY_FLOOR}}` | Minimum base salary | $155K |
| `{{CONTRACT_RATE_FLOOR}}` | Minimum hourly rate for contracts | $75/hr |
| `{{LOCATION_RULE}}` | Where you will work | remote anywhere in the US, or hybrid within ~45 minutes of Home City |
| `{{NEARBY_CITIES}}` | Cities inside the commute radius | City A, City B, City C |
| `{{TARGET_TITLES}}` | Titles to search for | Power Platform Architect; Senior Power Apps Developer; M365 Solutions Engineer |
| `{{SEARCH_KEYWORDS}}` | Job-board keyword variants | "Power Platform", "Power Apps", "Copilot Studio" |
| `{{SKILLS_PROFILE}}` | One-paragraph skills summary used to rank matches | ... |
| `{{HEADLINE_CREDENTIAL}}` | First words of every resume summary | Microsoft Certified Power Platform Solution Architect Expert |
| `{{BULLET_CAPS}}` | Max bullets per employer | Current 9, previous 4, earlier 2 |
| `{{MASTER_RESUME_TITLE}}` | Google Doc title of the master resume | Jane Doe – Master Resume |
| `{{MASTER_RESUME_DOC_ID}}` | Its Google Doc id | 1AbC... |
| `{{TAILORED_RESUMES_FOLDER_ID}}` | Drive folder id for tailored resumes | 1XyZ... |
| `{{TRACKER_URL}}` | URL of your published job-tracker artifact | https://claude.ai/artifact/... |
| `{{EMAIL_APP}}` | Where you read mail (affects link vs. subject-line output) | Gmail iPhone app |

## Master resume layout

The tailor-resume skill expects one Google Doc with these sections:

1. **Contact**
2. **Headline proof points**: your 4–6 strongest numbers.
3. **Bullets per employer**: every true bullet you might ever use, with optional `[tags]` for Claude.
4. **Skills**
5. **Community**: talks, webinars, articles, knowledge-sharing sessions.
6. **Education and certifications**
7. **Limits**: hard rules about what may never be claimed (client names, POC vs. production, deals not closed, certs in progress).
8. **Gap answers**: dated one-line facts you supplied when Claude asked gap questions. Grows over time.
