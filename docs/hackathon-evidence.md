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
