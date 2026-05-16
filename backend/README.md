# Meridian Bank — LaunchDarkly Flag Server

A Node.js/Express backend that connects to LaunchDarkly's server-side SDK and serves evaluated feature flag values to the Meridian Bank payments approval dashboard (React frontend).

## Quick start

```bash
# 1. Install dependencies
npm install

# 2. Create your .env file from the template
cp .env.example .env

# 3. Add your LaunchDarkly server-side SDK key to .env
#    (find it in the LD dashboard → Account Settings → Projects → Environments)

# 4. Start the server
npm start

# Or, for auto-restart on file changes during development:
npm run dev
```

The server starts on **http://localhost:3001**.

## API

### `GET /api/flags/:userKey`

Returns evaluated feature flags for a demo identity.

**Demo user keys:** `humza-admin`, `sarah-qa`, `james-ops`, `emma-junior`, `corp-premium-01`, `corp-standard-01`, `retail-01`

**Example:**

```
GET http://localhost:3001/api/flags/humza-admin
```

```json
{
  "enhancedFraudDetection": false,
  "bulkPaymentApproval": false,
  "paymentLimitThreshold": 10000,
  "dashboardTheme": "light",
  "newApprovalWorkflow": false
}
```

Any unrecognised `userKey` will still return flags evaluated against a minimal context with fallback attributes.

### `GET /health`

Returns the server status and LaunchDarkly connection state.

## Feature flags

| LaunchDarkly key             | Frontend key              | Type    | Default |
|------------------------------|---------------------------|---------|---------|
| `enhanced-fraud-detection`   | `enhancedFraudDetection`  | boolean | `false` |
| `bulk-payment-approval`      | `bulkPaymentApproval`     | boolean | `false` |
| `payment-limit-threshold`    | `paymentLimitThreshold`   | number  | `10000` |
| `dashboard-theme`            | `dashboardTheme`          | string  | `"light"` |
| `new-approval-workflow`      | `newApprovalWorkflow`     | boolean | `false` |

## Safe defaults

If LaunchDarkly is unavailable (no SDK key, network issues, timeout), the server returns the default values listed above. The React frontend has matching defaults, so the dashboard remains functional in a degraded state.

## Observability — initialisation order and SDK version

The `@launchdarkly/observability-node` plugin requires `@launchdarkly/node-server-sdk` **version 9.10 or later**. The `package.json` pins `^9.10.0` for this reason.

The Observability plugin patches Node's `http`/`https` modules when the SDK client is **created** with `init(sdkKey, { plugins: [new Observability()] })` — not when the `Observability` class is merely imported. Because Express captures a reference to `http` at `require()` time, the `init()` call must happen at the top of `server.js` before `require('express')`. The `waitForInitialization()` call that blocks until the client connects can safely happen later (inside `startServer()`), but client creation itself must come first. See the comment block at the top of `server.js` for the full explanation.

## Demo identities

| Key               | Name            | Role                       | Entity type   | Tier      |
|--------------------|-----------------|----------------------------|---------------|-----------|
| `humza-admin`      | Humza Ahmad     | Admin / Demo Presenter     | staff         | internal  |
| `sarah-qa`         | Sarah Chen      | QA Engineer                | staff         | internal  |
| `james-ops`        | James Okafor    | Senior Operations Manager  | staff         | internal  |
| `emma-junior`      | Emma Walsh      | Junior Operations Analyst  | staff         | internal  |
| `corp-premium-01`  | Apex Holdings   | Corporate Premium          | organization  | premium   |
| `corp-standard-01` | Bright & Co     | Corporate Standard         | organization  | standard  |
| `retail-01`        | Alex Morgan     | Retail Customer            | retail        | retail    |

## Environment variables and .gitignore

The `.gitignore` file prevents `.env` and `node_modules/` from being committed. Your real LaunchDarkly SDK key lives in `.env` and should **never** be pushed to GitHub. The `.env.example` template is safe to commit — it contains only a placeholder value.

## Project structure

```
├── server.js          # Express server + LaunchDarkly integration
├── package.json       # Dependencies and scripts
├── .env.example       # Template for environment variables (safe to commit)
├── .env               # Your actual SDK key (git-ignored, never commit this)
├── .gitignore         # Protects .env and node_modules from version control
└── README.md          # This file
```
