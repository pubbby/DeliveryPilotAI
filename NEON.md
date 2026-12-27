# DeliveryPilot AI v4 on Neon and Vercel

This is a single-account app. Use a dedicated Neon database and restrict deployment access. Use a separate Neon branch or database for previews. Never put production credentials in untrusted preview builds.

## 1. Prepare Neon
Create a project at https://console.neon.tech or use the Neon integration in Vercel Storage. Choose a region near the Vercel functions. In Connect, select the pooled connection string for the target database. Use a role allowed to create tables in the public schema. Non-loopback connections use TLS with certificate verification. Keep the connection string out of GitHub, screenshots and chat.

The application creates dp_account, dp_sessions, dp_meetings, dp_preferences and dp_links automatically. Meetings include their tasks, insights and source transcripts in JSONB. PostgreSQL starts without sample meetings. OAuth data is encrypted using the active session and expires. Session and meeting records are shared across function instances.

## 2. Choose one setup path

### Keep existing Windows meetings and login
Migrate **before** creating a new account. Stop v3, back up pilot.sqlite, then download the latest main branch from GitHub and extract it into a new directory. Copy pilot.sqlite and .env.local from v3 into the folder containing package.json. Confirm DB_PATH points to the copy and add a quoted DATABASE_URL in .env.local using the Neon connection string. Use Node 24. From Command Prompt in that directory run

```cmd
npm ci
npm run migrate
```

The dry run checks the local source only. Confirm the meeting count and whether a login is present. When ready to send the stored meetings, transcripts, preferences and salted password hash to your selected Neon database, run

```cmd
npm run migrate -- --apply
```

This reads the source without writing to it and commits one PostgreSQL transaction. It refuses an occupied destination. Sessions, OAuth grants and environment secrets are excluded. A migrated account retains its password. If the source has no login, configure the setup key below. Sign in and compare meeting counts before retiring the backup. Local and cloud databases do not synchronize. To use Neon locally, leave DATABASE_URL set and run npm run dev. To use SQLite again locally, remove DATABASE_URL and restart.

### Start empty
Generate a one-time setup key with a password manager or this local command. Keep it private.

```cmd
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Set PILOT_SETUP_KEY to this value in Vercel. Use it with your chosen password on first sign-in. Once setup succeeds, remove the key from Vercel and redeploy. A fresh database without a valid key stays locked.

## 3. Deploy
Import pubbby/DeliveryPilotAI at https://vercel.com/new with framework Next.js, Node 24.x and root directory ./. Set these server-side production environment variables before deploying.

- DATABASE_URL holds the pooled Neon connection string. If automatically configured, check that it points to the intended database. No DB_PATH is needed on Vercel.
- PILOT_SETUP_KEY is required only for the first account on an empty database. Minimum 24 characters.
- PILOT_ORIGIN must equal your actual HTTPS production origin without a trailing slash for Teams and Zoom. After the URL is assigned, update this setting, register the matching /api/integrations callback at each provider, and redeploy. See INTEGRATIONS.md.
- OPENAI_API_KEY and provider credentials remain optional. Never use NEXT_PUBLIC_ for secrets.

Sign in as Shanmukh Praveen. Confirm Settings shows PostgreSQL. Save a test meeting, refresh, sign out, and sign back in. Vercel requests have platform size and duration limits. Use small audio files (under 4 MB) or exported text. Large meeting histories may exceed response limits. This version still returns the full meeting history per request.

## Failure handling
Without DATABASE_URL on Vercel the app shows a configuration message. A failed PostgreSQL connection does not switch storage. Check credentials, role permissions and the selected database. If migration reports an occupied destination, use a fresh database or branch. Do not erase a working database to retry.
