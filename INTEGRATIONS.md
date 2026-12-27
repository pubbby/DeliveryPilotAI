# DeliveryPilot AI v4 · Teams and Zoom

## Windows upgrade
1. Stop v2 with Ctrl+C. Keep a backup. Extract this archive into a new folder.
2. Copy your previous pilot.sqlite and .env.local into that folder. If DB_PATH is customized, preserve the correct database and path. Do not replace your existing .env.local with the example.
3. Add the following entries to .env.local once. Use only the providers you want. Put actual values after the equals signs. Protect this file and keep it out of version control and chat.

```dotenv
PILOT_ORIGIN=http://localhost:3000
TEAMS_CLIENT_ID=
TEAMS_CLIENT_SECRET=
TEAMS_TENANT_ID=organizations
ZOOM_CLIENT_ID=
ZOOM_CLIENT_SECRET=
```

4. In the project folder run `npm ci`, then `npm run dev`. Restart after editing .env.local. Use http://localhost:3000 for sign-in and authorization throughout. Switching to 127.0.0.1 changes the cookie origin. If using a different port, change the origin and both registered callbacks consistently.
5. Open Settings → Integrations. Without credentials, select a VTT, SRT or TXT transcript file from your computer. This requires no provider login. Review the imported title, date, and speaker names before analysis. Use only recordings and transcripts you have permission to process.

## Microsoft Teams
1. In https://entra.microsoft.com/ open App registrations → New registration. For a single organization select your organization and use its Directory (tenant) ID as TEAMS_TENANT_ID. Use organizations only for a multitenant work/school app.
2. Select the Web platform and register http://localhost:3000/api/integrations as the redirect URI.
3. Under API permissions add Microsoft Graph delegated permissions OnlineMeetings.Read and OnlineMeetingTranscript.Read.All. Obtain administrator consent where required. Use a work or school account with access to the meeting.
4. Copy the Application (client) ID into TEAMS_CLIENT_ID. Create a client secret under Certificates & secrets and store its Value in TEAMS_CLIENT_SECRET.
5. Restart, click Connect Microsoft Teams and consent. Paste the original Teams meeting join URL for a scheduled calendar meeting you organized. Select Import transcript. DeliveryPilot reads the latest transcript returned for the meeting. Not all channel, ad hoc, expired, recurring or externally hosted meetings are accessible.

Microsoft reference https://learn.microsoft.com/en-us/graph/api/onlinemeeting-list-transcripts?view=graph-rest-1.0

## Zoom
1. At https://marketplace.zoom.us/develop/create create a user-managed General App with OAuth. Use development credentials for local testing.
2. Set the development OAuth redirect URL to http://localhost:3000/api/integrations and add the exact URL to the OAuth allow list. Enable local testing for your account. Follow account administrator requirements.
3. Add Get meeting recordings (cloud_recording:read:list_recording_files). Use the Development Client ID and Client Secret for ZOOM_CLIENT_ID and ZOOM_CLIENT_SECRET.
4. Enable cloud recording and audio transcription on an eligible account. Wait until the recording transcript is ready. Restart DeliveryPilot, select Connect Zoom and authorize as the recording owner.
5. Enter the numeric meeting ID and click Import transcript. DeliveryPilot uses the last TRANSCRIPT file in the recording returned by Zoom. For recurring meetings or multiple files, confirm the correct occurrence or use an exported transcript instead.

Zoom references https://developers.zoom.us/docs/build-flow/basic-info/oauth-info/ and https://developers.zoom.us/docs/build/cloud-recording/

## Access and limitations
- These are manual, read-only imports. No meeting bot, continuous sync, automatic recording or changes to provider accounts.
- OAuth access tokens are encrypted with a session-derived key and stored in the database for use up to an hour. Expired rows are cleared on subsequent integration requests. No refresh tokens are stored. Reconnect after expiry or sign-out. Disconnect clears the app's local connection. Revoke the app in the provider's account settings to remove provider consent. Imported meetings remain until deleted in Meeting History.
- Review the transcript before selecting Analyze Meeting. Analysis uses OpenAI only when configured. Keep the server private. Limit transcripts to 60,000 characters. Exported files must be UTF-8 and at most 3 MB.
- If authorization fails check the exact origin and redirect URL, secret value and expiry, tenant, scope grants, and provider account policy. Do not share OAuth callback URLs or logs containing authorization codes.
- Provider API behavior has been tested with mock responses. Verify each live connection with a nonconfidential test meeting before using real data.
