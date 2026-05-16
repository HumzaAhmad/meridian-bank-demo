// ============================================================================
// ⚠️⚠️⚠️  CRITICAL: DO NOT REORDER THE TOP OF THIS FILE  ⚠️⚠️⚠️
// ============================================================================
//
//  The LaunchDarkly Observability plugin patches Node's built-in http/https
//  modules when the SDK client is CREATED with the plugin — not when the
//  Observability class is merely imported. That means init() must be called
//  with plugins: [new Observability()] BEFORE Express is require()'d,
//  because Express captures a reference to http at import time.
//
//  Correct order:
//    1. dotenv                       (load env vars so the SDK key is available)
//    2. LaunchDarkly SDK + Observability import
//    3. init(SDK_KEY, { plugins })   (creates client & patches http/https NOW)
//    4. Express + CORS               (see the already-patched modules)
//
//  If you move the Express require() above the init() call, or move init()
//  into an async function that runs after Express is imported, auto-
//  instrumentation of incoming HTTP requests will silently break.
//
//  You have been warned.
//
// ============================================================================

// ============================================================================
// Step 1 — Load environment variables so LAUNCHDARKLY_SDK_KEY is available
// ============================================================================
require('dotenv').config();

// ============================================================================
// Step 2 — Import the LaunchDarkly SDK and Observability plugin
// ============================================================================
const { init } = require('@launchdarkly/node-server-sdk');
const { Observability } = require('@launchdarkly/observability-node');

// ============================================================================
// Step 3 — Create the LaunchDarkly client with Observability IMMEDIATELY
// ============================================================================
// This MUST happen before Express is imported. The Observability plugin
// patches http/https during init(), and Express needs to see the patched
// modules when it is require()'d.
//
// If LAUNCHDARKLY_SDK_KEY is missing, we skip client creation entirely.
// The server will still start and return safe default flag values.
// ============================================================================

const SDK_KEY = process.env.LAUNCHDARKLY_SDK_KEY;

let ldClient = null;

if (SDK_KEY) {
  console.log('🚀 Creating LaunchDarkly client with Observability plugin...');
  ldClient = init(SDK_KEY, {
    plugins: [new Observability()],
  });
} else {
  console.warn(
    '⚠️  LAUNCHDARKLY_SDK_KEY is not set. The server will start but ' +
    'all flags will return safe default values. Set the key in your ' +
    '.env file and restart.'
  );
}

// ============================================================================
// Step 4 — NOW it's safe to import Express (http/https are already patched)
// ============================================================================
const express = require('express');
const cors = require('cors');

// ============================================================================
// Configuration
// ============================================================================

const PORT = 3001;

// How long to wait for LaunchDarkly to connect before starting the server
// anyway with safe defaults (in seconds).
const LD_INIT_TIMEOUT_SECONDS = 10;

// ============================================================================
// Demo user metadata map
// ============================================================================
// Each key maps to a set of attributes that will be attached to the
// LaunchDarkly context. These attributes power targeting rules in the
// LaunchDarkly dashboard (e.g. "show feature X only to staff" or
// "set a higher payment limit for premium-tier organisations").
//
// entityType distinguishes staff / organization / retail accounts.
// tier distinguishes internal / premium / standard / retail.
//
// NOTE: For now every identity uses kind: "user". The metadata is structured
// so that a future upgrade to multi-context evaluation (kind: "organization"
// for corporate entities) is straightforward — just change the kind and
// adjust the context builder in createLaunchDarklyContext().
// ============================================================================

const USER_METADATA = {
  'humza-admin': {
    name: 'Humza Ahmad',
    role: 'Admin / Demo Presenter',
    entityType: 'staff',
    tier: 'internal',
  },
  'sarah-qa': {
    name: 'Sarah Chen',
    role: 'QA Engineer',
    entityType: 'staff',
    tier: 'internal',
  },
  'james-ops': {
    name: 'James Okafor',
    role: 'Senior Operations Manager',
    entityType: 'staff',
    tier: 'internal',
  },
  'emma-junior': {
    name: 'Emma Walsh',
    role: 'Junior Operations Analyst',
    entityType: 'staff',
    tier: 'internal',
  },
  'corp-premium-01': {
    name: 'Apex Holdings',
    role: 'Corporate Premium',
    entityType: 'organization',
    tier: 'premium',
  },
  'corp-standard-01': {
    name: 'Bright & Co',
    role: 'Corporate Standard',
    entityType: 'organization',
    tier: 'standard',
  },
  'retail-01': {
    name: 'Alex Morgan',
    role: 'Retail Customer',
    entityType: 'retail',
    tier: 'retail',
  },
};

// ============================================================================
// Feature flag definitions
// ============================================================================
// Maps the kebab-case flag key used in LaunchDarkly to the camelCase key
// the React frontend expects, along with the safe default value.
// Both the frontend and backend agree on these defaults so the dashboard
// behaves predictably when LaunchDarkly is unreachable.
// ============================================================================

const FLAG_DEFINITIONS = [
  { ldKey: 'enhanced-fraud-detection', frontendKey: 'enhancedFraudDetection', defaultValue: false },
  { ldKey: 'bulk-payment-approval',    frontendKey: 'bulkPaymentApproval',    defaultValue: false },
  { ldKey: 'payment-limit-threshold',  frontendKey: 'paymentLimitThreshold',  defaultValue: 10000 },
  { ldKey: 'dashboard-theme',          frontendKey: 'dashboardTheme',         defaultValue: 'light' },
  { ldKey: 'new-approval-workflow',    frontendKey: 'newApprovalWorkflow',    defaultValue: false },
];

// ============================================================================
// LaunchDarkly context builder
// ============================================================================
// Creates a LaunchDarkly context object for the given userKey.
//
// Currently all identities use kind: "user". The entityType and tier custom
// attributes are preserved so targeting rules can distinguish between staff,
// corporate, and retail accounts.
//
// FUTURE: To support true multi-context evaluation, corporate entities
// (entityType === "organization") could be given kind: "organization" here.
// That would let you write targeting rules like:
//   context.organization.tier === "premium"
// For now, kind: "user" keeps the demo simple.
// ============================================================================

function createLaunchDarklyContext(userKey) {
  const metadata = USER_METADATA[userKey];

  if (metadata) {
    // Known demo identity — attach the full set of targeting attributes
    return {
      kind: 'user',
      key: userKey,
      name: metadata.name,
      // Custom attributes for targeting rules
      role: metadata.role,
      entityType: metadata.entityType,
      tier: metadata.tier,
    };
  }

  // Unknown user — create a minimal context with sensible fallback attributes.
  // LaunchDarkly will still evaluate flags; they'll just hit the default
  // targeting rule since there's nothing specific to match on.
  return {
    kind: 'user',
    key: userKey,
    name: 'Unknown User',
    role: 'unknown',
    entityType: 'unknown',
    tier: 'unknown',
  };
}

// ============================================================================
// Safe defaults helper
// ============================================================================
// Returns the default flag values as a camelCase object. Used when the
// LaunchDarkly client is unavailable or not yet initialised.
// ============================================================================

function getSafeDefaults() {
  const result = {};
  for (const flag of FLAG_DEFINITIONS) {
    result[flag.frontendKey] = flag.defaultValue;
  }
  return result;
}

// ============================================================================
// Flag evaluation helper
// ============================================================================
// Evaluates all five flags for a given context and returns the results
// as a camelCase object that the React frontend can consume directly.
//
// If the LaunchDarkly client isn't available, the safe defaults are returned.
// The variation() method works for all value types (boolean, number, string);
// the third argument is the fallback default if evaluation fails.
// ============================================================================

async function evaluateAllFlags(client, context) {
  // If the client is unavailable, return the safe defaults immediately
  if (!client) {
    return getSafeDefaults();
  }

  const result = {};

  for (const flag of FLAG_DEFINITIONS) {
    try {
      result[flag.frontendKey] = await client.variation(
        flag.ldKey,
        context,
        flag.defaultValue
      );
    } catch (err) {
      // If a single flag evaluation fails, fall back to its default
      console.error(`Error evaluating flag "${flag.ldKey}":`, err.message);
      result[flag.frontendKey] = flag.defaultValue;
    }
  }

  return result;
}

// ============================================================================
// Application bootstrap
// ============================================================================

async function startServer() {
  // --- Wait for LaunchDarkly to be ready ---------------------------------
  // The client was already created at the top of this file (before Express
  // was imported). Here we just wait for it to finish connecting.
  // If it fails or times out, we null out ldClient so the flag endpoint
  // returns safe defaults instead.
  // -----------------------------------------------------------------------

  if (ldClient) {
    try {
      await ldClient.waitForInitialization({ timeout: LD_INIT_TIMEOUT_SECONDS });
      console.log('✅ LaunchDarkly client initialised successfully.');
    } catch (err) {
      // Connection failed — log the error but keep going with defaults.
      // This is intentional: the server should always be able to serve
      // the payments dashboard, even if feature flags are unavailable.
      console.error(
        '❌ LaunchDarkly failed to initialise within ' +
        `${LD_INIT_TIMEOUT_SECONDS}s. Flags will return safe defaults.`,
        err.message
      );
      ldClient = null;
    }
  }

  // --- Set up Express ----------------------------------------------------
  const app = express();

  // Enable CORS so the React frontend (typically on port 3000 or 5173)
  // can call this API without cross-origin issues.
  app.use(cors());

  // Parse JSON request bodies (not strictly needed for this GET endpoint,
  // but included for future extensibility).
  app.use(express.json());

  // --- API endpoint: GET /api/flags/:userKey ------------------------------
  // Returns the evaluated feature flags for the specified demo user.
  //
  // Example:  GET http://localhost:3001/api/flags/humza-admin
  //
  // Response (values depend on LaunchDarkly targeting rules):
  // {
  //   "enhancedFraudDetection": true,
  //   "bulkPaymentApproval": false,
  //   "paymentLimitThreshold": 50000,
  //   "dashboardTheme": "dark",
  //   "newApprovalWorkflow": true
  // }
  // -----------------------------------------------------------------------
  app.get('/api/flags/:userKey', async (req, res) => {
    const { userKey } = req.params;

    // Prevent the browser from caching flag responses. Without these headers,
    // Express's default ETag behaviour can produce 304 Not Modified responses,
    // which makes Observability traces harder to read during a live demo.
    res.set({
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
      'Surrogate-Control': 'no-store',
    });

    // Build the LaunchDarkly context from the demo metadata map
    const context = createLaunchDarklyContext(userKey);

    // Evaluate all flags (returns safe defaults if LD is unavailable)
    const flags = await evaluateAllFlags(ldClient, context);

    // Log the evaluation for demo visibility
    console.log(`🏁 Flags evaluated for "${userKey}":`, JSON.stringify(flags));

    res.json(flags);
  });

  // --- Health check endpoint (handy for monitoring / load balancers) ------
  app.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      launchDarkly: ldClient ? 'connected' : 'disconnected',
    });
  });

  // --- Start listening ---------------------------------------------------
  app.listen(PORT, () => {
    console.log(`\n🏦 Meridian Bank flag server running on http://localhost:${PORT}`);
    console.log(`   Try: http://localhost:${PORT}/api/flags/humza-admin\n`);
  });

  // --- Graceful shutdown -------------------------------------------------
  // Flush any pending analytics events and close the LD client cleanly.
  process.on('SIGINT', async () => {
    console.log('\n🛑 Shutting down...');
    if (ldClient) {
      await ldClient.close();
      console.log('   LaunchDarkly client closed.');
    }
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    if (ldClient) {
      await ldClient.close();
    }
    process.exit(0);
  });
}

// Kick everything off
startServer();
