# Amplify Your Ideas - submission evidence

Captured: 2026-12-09 20:40 +05:30

## 1. Agent Toolkit - Amplify skill installed

```
- Universal (Codex, Devin, Gemini CLI, OpenCode, Windsurf) -> C:\Users\sanja/.agents\skills\aws-amplify\SKILL.md
- Claude Code -> C:\Users\sanja/.claude/skills\aws-amplify\SKILL.md
- Cline -> C:\Users\sanja/.cline/skills\aws-amplify\SKILL.md
- OpenClaw -> C:\Users\sanja/.openclaw/skills\aws-amplify\SKILL.md
```

Command: `aws agent-toolkit list-installed-skills --profile agent-toolkit`

## 2. Amplify deployment on the free tier

```
{
    "accountId": "181602559724",
    "accountPlanType": "FREE",
    "accountPlanStatus": "ACTIVE",
    "accountPlanRemainingCredits": {
        "amount": 119.999979,
        "unit": "USD"
    },
    "accountPlanExpirationDate": "2027-02-18T15:50:17.351000+00:00"
}
```

## 3. Live app

```
App overview
  App name:         bookbazaar
  ARN:              arn:aws:amplifygen3:ap-south-1:181602559724:app/bookbazaar
  Install command:  npm ci
  Build command:    npm run build
  Output dir:       dist
  CreatedAt:        2026-12-09 20:17 UTC+05:30
  UpdatedAt:        2026-12-09 20:17 UTC+05:30

Security
  Firewall:  Secured by default

Environments
  NAME        TYPE        URL
  preview     PREVIEW     https://preview-yvqj--bookbazaar.amplify.app
  production  PRODUCTION  https://bookbazaar.amplify.app
```

## 4. Production deployment record

```
DEPLOYMENT ID        ENVIRONMENT  STATUS     CREATED AT                  URL
6qsdxebbvw (ACTIVE)  production   SUCCEEDED  2026-12-09 20:21 UTC+05:30  https://6qsdxebbvw--bookbazaar.amplify.app
```

## 5. Backend: schema and row level security

Migration: `migrations/20261209152521_create_books_table.sql`
Verified on the local stack: 1 migration applied.

Policy checks run with three real callers (anonymous client, the seller, a second
signed-in user) against the Data API:

```
test user: check-a-...@example.com
test user: check-b-...@example.com
{
  anon_insert_refused: true,
  other_user_delete_no_rows: true,
  other_user_update_no_rows: true,
  row_survived_other_user: true,
  owner_delete_removed: true,
  row_gone: true
}
OK
```

Script: `scripts/check-rls.mjs`. Test users deleted afterwards.

## 6. Preview environment: backend READY and shared data

```
DeploymentID 5r3dl8xnr3 (preview)
Migrations applied in 22s (1 applied)
Backend READY on branch source-upload: 1 migration applied (20261209152521_create_books_table)
/health answers 200
https://preview-yvqj--bookbazaar.amplify.app answers 200
```

The built bundle inlined the backend:

```
backend host: https://source-upload-e21eb2--bookbazaar.backend.amplify.app
GET /rest/books?... -> 200
```

Checked in the browser on the preview URL:

- created account meera@bookbazaar-demo.com (Cognito), session stored in token mode
- posted "Sapiens" (450) and "Norwegian Wood" (280) through the deployed UI
- signed out, reloaded: both listings still visible to the signed-out visitor,
  badge "Listed", no Remove control
