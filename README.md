# DeliveryPilot AI

**Vercel and Neon PostgreSQL** · [Deployment and migration guide](NEON.md)

From meeting conversations to accountable commitments.

A private single-user meeting review and action tracker. Built with Next.js App Router, React, TypeScript, Inter, Lucide, Neon PostgreSQL (pg), optional local SQLite (node:sqlite), Zod, OpenAI SDK and ExcelJS.

## Start
Use Node.js 24 and npm. Run these commands in the project directory.

```
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. For production builds use `npm run build` then `npm start`. Both bind to loopback. Keep the server private. One local account protects the workspace. The SQLite file is not encrypted. Protect it and its backups.

## Configuration
- OPENAI_API_KEY enables OpenAI structured extraction and Whisper transcription. Keep it in .env.local on the server and restart after changing it. Provider usage can incur charges. With no key, the app displays local rules mode and disables audio.
- OPENAI_MODEL defaults to gpt-4.1-mini. Use a model supporting structured Responses. Analysis sends the title, participants, date, method and transcript to OpenAI with store disabled. Audio selection immediately sends the file for transcription. Provider retention policies apply. Only upload content you are authorized to share.
- DB_PATH defaults to pilot.sqlite. SQLite creates tables on first use. Use a writable persistent local volume on one server. The meetings table stores validated JSON documents keyed by UUID, including timestamped actions and evidence-backed insights. Preferences stores theme. Browser local storage holds row density. Back up the database with the server stopped. Deletion removes logical records, without secure erasure of backups.
- DEMO=0 skips the six synthetic meetings on first initialization. Settings can remove them later, including edits to those records.

## Walkthrough
1. Select New Meeting, Use sample meeting, then Analyze Meeting. The March 15, 2027 sample is processed from text. In local mode expect four actions. Michael and David have March 19 and March 18 deadlines respectively. The infrastructure team lacks a deadline. The report lacks both an owner and deadline.
2. Review the summary, transcript, decisions, dependencies and Needs Attention. Select a task, inspect its evidence, enter missing details, then Apply changes. Mark individual insights reviewed. Approve & save commits the draft. Unsaved drafts are lost on reload.
3. Reopen via Meeting History. Use Action Center to search and filter, change a status, or download filtered actions as CSV or XLSX. Meeting XLSX includes a summary sheet. Check the changed open count on Dashboard. Delete meetings in History.
4. With a key, try an MP3, WAV or M4A up to 24 MB. Correct the transcript before analysis. Audio is processed in memory and excluded from saved records.

## Verification
Run npm run lint, npm run typecheck, npm test and npm run build. Tests cover local extraction, SQLite, mocked OpenAI responses, evidence rejection, upload validation and Windows line endings. Live provider accuracy and file decoding require a real account and authorized recordings.

For a browser smoke test use a separate fresh demo database with no API key. Run the following in separate shells after building. Change CHROME for your Chromium executable. The test creates and edits synthetic data.

```
DB_PATH=smoke.sqlite npm start -- -p 3100
TEST_URL=http://127.0.0.1:3100 CHROME=/usr/bin/chromium node smoke.mjs
```

## Limits and next steps
English rules recognize simple speaker commitments, explicit calendar dates and keywords. They can miss, misclassify or oversimplify complex statements. AI output also needs human review. Validation checks structure and excerpts, not whether each conclusion follows from them. Relative deadlines may remain empty. Input limit is 60,000 characters. Saved records are fetched together and concurrent edits can overwrite each other. See INTEGRATIONS.md for Teams and Zoom setup. Future work includes multi-user access, conflict handling, provider evaluation and integration testing.

## Upgrading on Windows
Stop the old server with Ctrl+C. Back up your existing folder, including pilot.sqlite and .env.local. Extract this ZIP into a new folder. Copy the old pilot.sqlite and .env.local into the new folder before starting it. If DB_PATH is customized, use the corresponding database file. Run npm ci then npm run dev from the folder containing package.json. Open http://localhost:3000.

For local SQLite only, the first visitor sets the password for Shanmukh Praveen. Keep the server private and complete setup immediately. Choose 12 to 128 characters and save the password securely. There is no email recovery. The account and salted scrypt password hash are stored in the same SQLite file as your meetings. Sessions last eight hours and Sign out revokes the current session. Five unsuccessful password attempts trigger a one-minute cooldown. Keep old builds offline.
