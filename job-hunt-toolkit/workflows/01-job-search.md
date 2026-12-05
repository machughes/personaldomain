# 01 · Job search

**Connectors:** Indeed, Dice, ZipRecruiter (Gmail for LinkedIn alerts)

## Prompt
> Find {{TARGET_TITLES}} roles posted in the last 7 days that are {{LOCATION_RULE}} and pay at least {{SALARY_FLOOR}}. Search Indeed, Dice and ZipRecruiter with several keyword variants ({{SEARCH_KEYWORDS}}). Convert hourly rates at 2,080 hrs/yr. Write the results to `<topic>/<topic>-<month-year>.md` using `templates/job-search-results.md`, and add the top picks to my tracker as status "new".

## Output
- **Top picks** table: role (linked), company, where, pay, why it fits.
- **Worth a look**: under target pay or off-center roles, with a one-line note.
- **Skipped**: categories filtered out (admin-only, low-rate contracts, keyword false positives, non-US).

## Rules
- Verify listings with the employer before applying; job-board data from AI-assisted search can be stale.
- Flag clearance, travel percentage, on-site requirements and contract vs. full-time in the row.
- To run daily, use `scheduled-tasks/daily-job-matches.md`.
