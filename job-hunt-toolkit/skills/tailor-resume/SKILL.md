---
name: tailor-resume
description: Tailor the candidate's resume to one job posting in their proven one-page format and save it to their Tailored Resumes folder in Google Drive. Use whenever the candidate or a scheduled task asks to tailor, write, update or rebuild a resume for a job.
---

# Tailor Resume

> **Setup:** fill in every `{{PLACEHOLDER}}` from [`config/profile.example.md`](../../config/profile.example.md) before installing this skill. Keep your filled-in copy private if it contains contact details or Drive IDs.

Goal: a one-page resume {{CANDIDATE_FIRST_NAME}} can send today without editing a word. It is short, specific, truthful, and sounds like a person wrote it. Tailoring means choosing, ordering and lightly rewording real bullets for this job, not rewriting the candidate into someone new.

The candidate should never have to restate these rules. If something here conflicts with an older tailored resume, this skill wins. If the candidate gives a new instruction in the conversation, follow it, and mention at the end that the skill could be updated to match.

## Inputs
- The posting: a URL, pasted text, or screenshots. If only a URL is given, read it (job-board tools first, then WebFetch; for a long redirect URL such as ZipRecruiter, search the title and company instead). If you still can't read the full description, ask the candidate to paste it (in a scheduled run, return status "error" with the reason instead). Never tailor from a title alone.
- Optional: answers the candidate gave to gap questions for this job. Treat them as true facts they supplied.
- Optional: an existing tailored resume they ask you to update. Still rebuild from the master (below); use the old one only to keep their manual edits.

## Source of truth
- **Master resume:** Google Doc "{{MASTER_RESUME_TITLE}}", id `{{MASTER_RESUME_DOC_ID}}`. Read it fresh every time with Drive `read_file_content` (includeComments: true). Every fact on the page must come from it or from the candidate's answers in this conversation.
- Its sections: Contact, Headline proof points, bullets per employer, Skills, Community, Education and certifications, **Limits**, Gap answers.
- Text in [brackets] after a master bullet is a tag for you. Never copy it into a resume.
- Obey every line in **Limits**. Typical examples: never name a consulting employer's clients ("a regional power grid operator", "a global professional services firm"); a proof of concept stays a proof of concept; a redesign "now in implementation" is never "migrated"; an estimate that hasn't closed isn't revenue; a certification in progress is only "in progress".
- Never invent numbers, tools, titles, employers, dates, audiences or outcomes. Never round up or upgrade a fact (a POC is not "in production", "multiple tenants" is not a count they gave). If a requirement isn't supported, leave it off and ask about it.

## Step 1: Read the posting
Note for yourself:
1. Company and exact job title.
2. The 5–8 most important requirements, in the posting's own words. Priority: listed as required, repeated, or listed first.
3. **Keywords:** 8–12 terms a non-technical recruiter would search for or check off, in the posting's exact wording. A keyword is a named tool or platform, a credential, a job function (pre-sales, solution architecture, workshops, governance, adoption), or any phrase the posting repeats or marks as required. Not keywords: soft phrases ("proven track record", "trusted advisor"), boilerplate, benefits, generic verbs. Mark each **required** or **nice-to-have**.
4. **Hard filters and fit risks:** clearance, travel, on-site requirements, location, required degree or certification, years of experience, required tools they don't have, and pay. Targets: {{SALARY_FLOOR}} base minimum; {{LOCATION_RULE}}; no relocation.
5. Ignore garbled text in the posting (e.g. run-together words). Use the clean wording.

## Step 2: Choose the content
**Format (fixed): the one-page layout that has already earned the candidate interviews.** Header, Summary, Professional Experience, Skills, Education and Certifications. One page. Never two. ATS-safe: one column, no tables, text boxes, images, icons, headers or footers; section headings exactly SUMMARY, PROFESSIONAL EXPERIENCE, SKILLS, EDUCATION AND CERTIFICATIONS; dates as "Mon YYYY – Mon YYYY" or "Present".

- **Summary:** 3–4 sentences, under 70 words. Open with "{{HEADLINE_CREDENTIAL}}". Then the years and platforms that match this posting, how they work (e.g. "from the first client conversation through production"), and one differentiator when it helps. The summary must not restate any bullet or number that appears below it.
- **Bullets per role (ceilings; fewer is fine if the page is stronger):** {{BULLET_CAPS}} (e.g. current role 9, previous role 4, earlier role 2). Never pad. Earlier roles with several titles keep role prefixes ("Administrator (2021–2022): …").
- **Pick bullets that prove the top requirements and required keywords.** Most relevant first within each role.
- **What the candidate values (learned from their own edits):**
  - A builder and technical lead, not a coordinator. Prefer architecture, data, governance, integration, AI and build bullets over process paperwork (RACI, status reporting).
  - Shaping what gets built (pre-sales, roadmaps, prototypes, scoping) over maintaining it (hypercare, support). Use support bullets only when the posting asks for that work.
  - Core project work over side projects and internal scripts.
  - Every bullet earns its spot with a concrete output and a number. A bullet that describes a habit, a meeting count, or a single session gets cut or rescoped to the whole outcome they own.
  - No niche detail a recruiter won't care about (internal project code names, framework dependencies).
  - Trailing qualifiers that repeat the point get trimmed.
- **Keyword placement (mirror the posting without stuffing):**
  - Every **required** keyword the candidate can truthfully prove appears in at least one bullet. **Nice-to-have** keywords may live in Skills only.
  - Use the posting's exact wording, early in the bullet where a skimmer sees it.
  - Swap a keyword in only when the bullet already describes that work (e.g. "Azure API Management integration" → "integration with enterprise systems via APIs"). At most 2 inserted keywords per bullet.
  - A required keyword no true bullet can carry stays off the page and becomes a gap question.
- **Skills (no repeats):** list only items that appear nowhere else on the page, posting terms first, taken from the master's Skills section. One line labeled "Additional skills:" or up to 3 grouped labeled lines. Then a **Community:** line built from the master's Community section, most relevant first, kept to one line.
- **Education and certifications:** exactly as in the master.

## Step 3: Writing rules (check every line)
- Bullet = action verb + what they did + result or scale. 25 words maximum; aim for one or two printed lines.
- Every bullet has a number a stranger can anchor on (users, hours, dollars, apps, releases, steps, %), and makes sense to someone outside the project.
- Scope each bullet to the body of work or outcome they own, never one meeting or event.
- **Deduplicate the whole page.** Each fact, number, tool and keyword appears once, in the place it has the most impact. The one allowed repeat: the headline certification in the Summary and the certifications line. No two bullets make the same point. No phrase is repeated. No two bullets in a row start with the same verb, and no verb opens more than two bullets.
- Tense: present tense for ongoing work in the current role, past tense for finished wins and earlier roles.
- Banned: "thrives", "passionate", "results-driven", "dynamic", "leverage/leveraging", "spearheaded", "synergy", "cutting-edge", "robust", "seamless", "secure, scalable" or other stacked adjectives, "in order to", "various", "responsible for", "proven track record".
- Numbers as digits with plain characters: "200+", "80%", "$40K–$1.2M", "$1.5M+".
- Plain words. If a line reads like marketing copy, cut it.

## Step 4: Ask, don't invent
When a required item isn't in the master, don't stretch an existing bullet to cover it. Write up to 5 targeted gap questions, each specific and answerable in a sentence, asking for the number or status that would make a bullet (e.g. "Have you built a Copilot Studio agent, even as a prototype? Is it in production, and how many emails a week does it handle?"). If the posting uses a term the candidate may not know, explain it in one line.

When the candidate answers:
- Add each answer to the master's "Gap answers" section as "Mon D, YYYY: Company – fact", and fold it into the right master bullet (or a new one). Update Limits if the answer sets a boundary (e.g. "POC only, not in production").
- Rebuild the resume from the master. Word the new fact exactly as true as they said it.

## Step 5: Build and save (output always goes to Tailored Resumes)
Output folder: Google Drive folder **"Tailored Resumes"**, id `{{TAILORED_RESUMES_FOLDER_ID}}`. Every tailored resume goes there, every time. Never save a resume to another Drive folder, and never edit the master or an older tailored resume in place.

File name: `{{CANDIDATE_NAME}} Resume - <Company> <Short Role Title>`. If that name already exists in the folder, add " (v2)", " (v3)", and so on.

Build a fresh Google Doc from HTML every time. In-place edits are what spread bold and broke dollar signs before.

1. Fill this HTML (repeat `<li>` and employer blocks as needed). Write every `$` as `{{USD}}`: Google's HTML import treats text between two `$` signs as an equation and the dollar signs vanish. Escape `&` as `&amp;`.

```html
<html><body>
<h1 style="font-family:Calibri;font-size:18pt;margin:0;text-align:center">{{CANDIDATE_NAME}}</h1>
<p style="font-family:Calibri;font-size:10.5pt;margin:0 0 4pt 0;text-align:center">{{CITY_STATE_ZIP}} • {{PHONE}} • {{EMAIL}} • {{LINKEDIN}}</p>
<h2 style="font-family:Calibri;font-size:12pt;margin:6pt 0 2pt 0">SUMMARY</h2>
<p style="font-family:Calibri;font-size:10.5pt;margin:0 0 2pt 0">SUMMARY TEXT</p>
<h2 style="font-family:Calibri;font-size:12pt;margin:6pt 0 2pt 0">PROFESSIONAL EXPERIENCE</h2>
<p style="font-family:Calibri;font-size:10.5pt;margin:0 0 1pt 0"><b>Employer | Title</b> — Location • Mon YYYY – Present</p>
<ul style="margin:0 0 3pt 0">
<li style="font-family:Calibri;font-size:10.5pt;margin:0">BULLET</li>
</ul>
<h2 style="font-family:Calibri;font-size:12pt;margin:6pt 0 2pt 0">SKILLS</h2>
<p style="font-family:Calibri;font-size:10.5pt;margin:0 0 1pt 0"><b>Additional skills:</b> skill, skill, skill</p>
<p style="font-family:Calibri;font-size:10.5pt;margin:0 0 1pt 0"><b>Community:</b> COMMUNITY TEXT</p>
<h2 style="font-family:Calibri;font-size:12pt;margin:6pt 0 2pt 0">EDUCATION AND CERTIFICATIONS</h2>
<p style="font-family:Calibri;font-size:10.5pt;margin:0 0 1pt 0"><b>School | Degree</b> — City, ST • Mon YYYY</p>
<p style="font-family:Calibri;font-size:10.5pt;margin:0">CERTIFICATIONS LINE</p>
</body></html>
```

2. Create it with Drive `create_file`: `contentMimeType: "text/html"`, `parentId: "{{TAILORED_RESUMES_FOLDER_ID}}"`, title as above.
3. Read it with Docs `read_doc` to get the `revisionId`, then send one `update_doc` batch with `writeControl.requiredRevisionId` set to it:
   - `updateDocumentStyle` (tabId "t.0"): marginTop and marginBottom 36 PT, marginLeft and marginRight 43.2 PT; fields `"marginTop,marginBottom,marginLeft,marginRight"`.
   - **Font:** the import sometimes ignores Calibri and uses Arial. Check every textRun's `weightedFontFamily.fontFamily`. If any is not Calibri, add one `updateTextStyle` per textRun (before the `replaceAllText`, since its index shifts would move them): `{fontFamily: "Calibri", weight: 700}` plus `bold: true` for runs that were bold and for HEADING_1/HEADING_2 paragraphs; `{fontFamily: "Calibri", weight: 400}` for all other runs; fields `"bold,weightedFontFamily"`. Never apply one weight-400 style to the whole body: it strips the bold from headings, employer lines and skill labels.
   - `replaceAllText` `{{USD}}` → `$` (matchCase true, tabsCriteria t.0).
4. **PDF copy:** export the doc with Drive `download_file_content` (`exportMimeType: "application/pdf"`) and save it to the same Tailored Resumes folder under the same name, if the tools allow uploading a file.
5. If Drive refuses the write (for example, storage full), don't save the resume anywhere else in Drive. Build the PDF and Word file locally if you can, hand them over, and say plainly that Drive failed and why.
6. In a Claude project that has a shared files folder, you may also attach the PDF there for convenience. The Drive folder stays the home copy.

## Step 6: Verify (fix and re-verify on any failure)
- Read the doc back with Drive `read_file_content`: no `{{USD}}` or other placeholder left; every `$` present.
- **Garbled characters:** check the exported PDF's text (e.g. `pdftotext`) as well as the doc. Dollar ranges must read exactly as written; en dashes, bullets and "&" intact; no "?" or empty-box replacement characters, no "{{", stray "$" pairs, broken ligatures or run-together words.
- **Exactly one page.** If you can run code, render the PDF and look at it. If anything spills, cut the weakest bullet (earliest roles first, then the lowest-value current-role bullet) and rebuild. Never shrink the font below 10.5pt or margins below the template.
- Calibri throughout (bullet glyphs may differ); name, section headings, employer lines and skill labels bold; nothing else bold.
- Bullet counts within caps; every bullet 25 words or fewer and has a number.

## Step 7: Self-review before returning
Fix and recheck on any "no":
- Could the candidate send this today without editing a word?
- Does the page follow the format: Summary first, one page, Skills with no repeats, Community line?
- Does every required keyword they can prove appear in a bullet, in the posting's wording?
- Is anything said twice anywhere on the page (fact, number, keyword, phrase)? Cut it to the one place with the most impact.
- Is every claim traceable to the master or the candidate's answers, and within Limits?
- Does every bullet show a whole outcome with a number, not a meeting or a habit?
- Would a hiring manager reading for 2 minutes find any line generic or AI-sounding? Rewrite or cut it.

## Return
Report (to the candidate or the calling task) in a few short lines, leading with the result:
- status: "ready" or "error" (with the reason)
- the Google Doc link and the PDF link in Tailored Resumes
- the 2–3 strongest matches the resume leads with
- **fit risks** from Step 1 (clearance, travel, on-site, required tools, years, degree, pay vs. floor), only those that apply
- gap questions (up to 5, specific; these get logged to the master when answered)
- any change to a master fact you'd recommend (e.g. a status that's now outdated)

Don't include a keyword-by-keyword match list unless asked for one.
