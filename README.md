# Meridian Bank — LaunchDarkly Demo

A payments approval dashboard for a fictional regulated bank (Meridian Bank), built to demonstrate LaunchDarkly feature flag management, targeting, observability, and guarded rollouts.

## Architecture

- **Frontend**: React/TypeScript (built with Lovable), calls the backend API for flag state
- **Backend**: Node.js/Express with LaunchDarkly Node (server-side) SDK
- **Flag evaluation**: Server-side only — sensitive targeting rules never reach the browser

## Prerequisites

- Node.js 18+
- A LaunchDarkly account with the Meridian-Bank-Demo project configured
- An SDK key (server-side) set in `backend/.env`

## Setup

### Backend
```bash
cd backend
npm install
cp .env.example .env
# Add your LaunchDarkly SDK key to .env
node server.js
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Open the frontend URL and use the user dropdown to switch between the seven demo users.

## Demo Users

| User | Role | Key Features |
|------|------|-------------|
| Sarah Chen | Head of Payments | All features ON, dark theme |
| James Martinez | Senior Analyst | Bulk approval, enhanced fraud |
| Emma Walsh | Junior Analyst | Baseline experience only |
| Raj Patel | Compliance Officer | Enhanced fraud detection |
| Lisa Thompson | Operations Manager | Bulk approval |
| David Kim | IT Administrator | Dark theme |
| Michael O'Brien | External Auditor | Read-only, minimal features |

## Feature Flags

1. **enhanced-fraud-detection** — Fraud alert banner (boolean)
2. **bulk-payment-approval** — Multi-select approve workflow (boolean)
3. **payment-limit-threshold** — Dynamic payment limit (number)
4. **dashboard-theme** — Light/dark theme (string)
5. **new-approval-workflow** — Enhanced approval UI (boolean)

## Decision Log

See [DECISION_LOG.md](./DECISION_LOG.md) for design decisions, AI trade-offs, and production risk analysis.
