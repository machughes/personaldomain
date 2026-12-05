# Morning brief

**Schedule:** `CRON_TZ={{TIME_ZONE}} 47 7 * * 1-5` · **Model:** Opus · **Connectors:** Gmail, Google Calendar (others optional)

Uses the built-in `/morning` skill in Claude, which renders the brief as an artifact.

---

/morning
Render {{CANDIDATE_NAME}}'s morning brief for today. Write the brief in English. Home time zone: {{TIME_ZONE}}. This is an unattended scheduled run: just gather from the connected tools (Google Calendar, Gmail, and any other connected sources), render the brief, publish it, and send it to them.
