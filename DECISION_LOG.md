# Decision Log
*Generated from transcript of Humza's Loom walkthrough*

## 1. Server-side SDK with API layer

Used the server-side SDK with a separate Node.js backend and Express API layer sitting between the frontend and LaunchDarkly. The frontend doesn't talk to LaunchDarkly directly — it calls the backend, which evaluates flags and sends results back as JSON.

The demo has feature flags tied to sensitive business logic like which customer tier gets which payment limit. A client-side SDK would put all of that in the browser where anyone can inspect it with dev tools. Server-side keeps evaluation hidden — the frontend only sees final values, never the rules behind them.

## 2. Guarded rollout for fraud detection

Originally planned a simple percentage rollout but upgraded to a guarded rollout tied to custom error metrics with automatic rollback.

Sitting across from a CTO or Head of Platform at Meridian, I don't want to say "we'll roll it out to 10% and hope for the best." I want to say "we'll roll it out to 10% and if payment approval errors increase, the rollout pauses itself." No one has to watch a dashboard. It links directly to the outcome the customer cares about — faster releases without increasing risk.

## 3. Incremental build with layer testing

Built the frontend first with a temporary dev panel to flip flags and verify UI components worked before the backend existed. Tested the backend independently against targeting rules. Then integrated with a debug panel showing selected user, fetch status, and raw API response. Tested observability independently too — caught 304 cache responses instead of expected 200s, fixed with no-cache headers.

Each layer validated before moving to the next.

## AI suggestions I rejected

Used Claude for backend, Lovable for frontend. Both generated working code individually, but when connected, the code looked correct but was silently failing. AI wasn't aware of this. I only caught it because of the debug panel.

**Requests never reaching the backend.** Debug panel showed "failed to fetch." Lovable's preview runs on HTTPS, backend on HTTP localhost — browser blocks that combination. Cloned the repo and ran both locally.

**Data arriving but UI not changing.** Flag values were right there in the response but the UI wasn't updating. Lovable had fetched the values and displayed them in the debug panel but hadn't connected them to the UI components. Had to explicitly wire each flag value to each piece of the UI.

**Key format mismatch.** Frontend expecting kebab-case, backend sending camelCase. Debug panel made it visible. Overrode the frontend to accept the camelCase format.

## Startup vs regulated bank

Largely dependent on the customer and their vertical. At a startup the conversation is typically speed and experimentation — client-side SDK, one environment, no approval gates, lead with Iterate. Same product, completely different conversation. What matters is understanding which conversation to have, which comes from discovery. Can't give a blanket statement — a FinTech startup still has regulatory considerations.

## Biggest production risk

Implementation side: no graceful degradation — if LaunchDarkly is unreachable, the app falls back to hardcoded defaults instead of last-known-good values.

Governance side (bigger issue): I'm the only person managing flags. In a real bank with 50 engineers you need change approval boards, flag ownership, and lifecycle policies. That governance layer is what separates this demo from a real deployment.

## What I'd build next

**Multi-context evaluation.** Currently every identity goes to LaunchDarkly as "user" — whether it's Sarah the bank employee or Apex the corporate client. These are fundamentally different things. The upgrade is sending corporate accounts as kind "organization" so you can write rules like "show bulk approval to senior ops staff, but only when handling premium corporate accounts." Backend already has the data ready — entity type and tier on every identity.

**Frontend observability.** The observability plugin sits on the backend and sees flag evaluations and API response times, but can't see what's happening in the browser. Adding frontend observability gives both sides and a full picture.
