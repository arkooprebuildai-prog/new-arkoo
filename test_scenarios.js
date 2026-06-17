// ============================================================
// ARKOO PREBUILD — Unified Lead Capture Test Scenarios
// ============================================================
// This automated execution script tests all three official lead
// sources: Arkooprebuild Website, Instagram, and LinkedIn.
//
// Run with: node test_scenarios.js
// Requires: API server running on http://localhost:3000
// ============================================================

const BASE_URL = "http://localhost:3002/api/webhooks/arkoo-lead";

const COLORS = {
  reset: "\x1b[0m",
  cyan: "\x1b[36m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  magenta: "\x1b[35m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
};

const C = (color, text) => `${COLORS[color]}${text}${COLORS.reset}`;

function printHeader(title) {
  console.log("\n" + C("cyan", "═".repeat(65)));
  console.log(C("bold", `  ${title}`));
  console.log(C("cyan", "═".repeat(65)));
}

function printResult(scenario, status, response, duration) {
  const icon = status === "PASS" ? "✅" : status === "DUP" ? "🔄" : "❌";
  const color = status === "PASS" ? "green" : status === "DUP" ? "yellow" : "red";
  console.log(`\n  ${icon} ${C(color, C("bold", `[${status}]`))} ${scenario}`);
  console.log(`  ${C("dim", `HTTP ${response.statusCode} — ${duration}ms`)}`);
  if (response.body) {
    console.log(`  ${C("dim", "Response:")} ${JSON.stringify(response.body)}`);
  }
}

async function sendPayload(label, payload) {
  const start = Date.now();
  try {
    const res = await fetch(BASE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await res.json();
    const duration = Date.now() - start;

    const isDuplicate = body.message && body.message.includes("already exists");
    const isSuccess = res.status === 200 && (body.success || isDuplicate);
    const status = isDuplicate ? "DUP" : isSuccess ? "PASS" : "FAIL";

    printResult(label, status, { statusCode: res.status, body }, duration);
    return { status, statusCode: res.status, body };
  } catch (err) {
    const duration = Date.now() - start;
    printResult(label, "FAIL", { statusCode: 0, body: { error: err.message } }, duration);
    return { status: "FAIL", error: err.message };
  }
}

// ─────────────────────────────────────────────
// SCENARIO PAYLOADS
// ─────────────────────────────────────────────
const rand = Math.floor(Math.random() * 90000 + 10000);

// Scenario 1: Official Website Form Submission
// Simulates a contact form POST from https://www.arkooprebuild.com/
const websitePayload = {
  leadSource: "Website",                         // from website contact form field
  fullName: "Ramesh Agarwal " + rand,
  emailAddress: `ramesh.agarwal.${rand}@gmail.com`,
  phoneNumber: "+91 90123" + rand,
  requirements: "Looking to construct a 20,000 sqft PEB warehouse in Navi Mumbai. Budget around 1 Crore. Want to start within 2 months.",
  projectType: "PEB Warehouse",
  projectLocation: "Navi Mumbai",
  projectAreaSqft: 20000,
  estimatedBudget: "1 Cr",
  completionTimeline: "2 Months",
};

// Scenario 2: Instagram Meta Graph API Webhook
// Simulates a lead payload from Meta Business Suite (Lead Ads or DM form)
// Reference: https://www.instagram.com/arkooprebuild
const instagramPayload = {
  leadSource: "Instagram",                       // normalized to "Instagram"
  // Meta Graph API sends these field names:
  name: "Sneha Kulkarni " + rand,
  phone_number: "+91 98654" + rand,
  email: `sneha.kulkarni.${rand}@hotmail.com`,
  message: "Saw your reel about industrial sheds! Need a 5000 sqft factory shed in Pune Chakan ASAP. Budget is around 45 Lakhs.",
  retailer_item_id: "meta_ad_" + rand,            // Meta ad tracking ID
  channel: "instagram",
  campaign: "PEB Awareness May 2026",
  page_id: "arkooprebuild",
};

// Scenario 3: LinkedIn Lead Gen Forms API Payload
// Simulates webhook from LinkedIn Campaign Manager → Lead Gen Form
// Reference: https://www.linkedin.com/company/arkoo-infra-trade-pvt-ltd/
const linkedInPayload = {
  leadSource: "LinkedIn Lead Gen",               // normalized to "LinkedIn"
  // LinkedIn sends split first/last names:
  firstName: "Vikram " + rand,
  lastName: "Nair",
  emailAddresses: [`vikram.nair.${rand}@tata.com`],      // LinkedIn uses array
  phoneNumbers: [`+91 88001${rand}`],             // LinkedIn uses array
  inquiry: "Interested in PEB solutions for a new logistics park near Nagpur. Approx 50,000 sqft industrial complex. Timeline: 6 months. Budget: 4 Crores.",
  projectLocation: "Nagpur",
  projectAreaSqft: 50000,
  estimatedBudget: "4 Cr",
  // LinkedIn-specific fields:
  companyName: "Tata Logistics Solutions",
  jobTitle: "Head of Infrastructure",
  linkedInCampaignId: "li_camp_2026_" + rand,
  formName: "Arkoo PEB Enquiry Form",
};

// ─────────────────────────────────────────────
// VALIDATION TEST PAYLOADS
// ─────────────────────────────────────────────

// Scenario 4: Duplicate Detection Test (same phone as Scenario 1)
const duplicatePayload = {
  leadSource: "Website",
  fullName: "Ramesh Agarwal " + rand + " (Retry)",
  emailAddress: `ramesh.retry.${rand}@gmail.com`,
  phoneNumber: "+91 90123" + rand,               // same phone → should be blocked
  requirements: "Re-submitting my inquiry",
};

// Scenario 5: Validation Error Test — missing name
const missingNamePayload = {
  leadSource: "Website",
  phoneNumber: "+91 77700 11111",
  requirements: "No name provided — should fail validation",
};

// Scenario 6: Validation Error Test — missing all contact info
const missingContactPayload = {
  leadSource: "Instagram",
  fullName: "Ghost Lead",
  // no phone, no email → should fail
  message: "I have no contact details",
};

// ─────────────────────────────────────────────
// MAIN EXECUTION
// ─────────────────────────────────────────────

async function runAllScenarios() {
  console.clear();
  printHeader("ARKOO PREBUILD — UNIFIED LEAD CAPTURE TEST SCENARIOS");
  console.log(`\n  ${C("dim", "Target:")} ${C("cyan", BASE_URL)}`);
  console.log(`  ${C("dim", "Time  :")} ${new Date().toISOString()}`);
  console.log(`  ${C("dim", "Local Ledger: arkoo_leads.json")}`);

  const results = [];

  // ── PRODUCTION SCENARIOS ──────────────────────
  printHeader("PRODUCTION SCENARIOS (Live Ingestion)");

  console.log(`\n  ${C("magenta", "▸ Scenario 1/3")} — Arkooprebuild Website Form Submission`);
  console.log(`    Source: https://www.arkooprebuild.com/`);
  results.push(await sendPayload("Website Form — Ramesh Agarwal", websitePayload));

  await new Promise(r => setTimeout(r, 1500));

  console.log(`\n  ${C("magenta", "▸ Scenario 2/3")} — Instagram Meta Graph API Webhook`);
  console.log(`    Source: https://www.instagram.com/arkooprebuild`);
  results.push(await sendPayload("Instagram Lead — Sneha Kulkarni", instagramPayload));

  await new Promise(r => setTimeout(r, 1500));

  console.log(`\n  ${C("magenta", "▸ Scenario 3/3")} — LinkedIn Lead Gen Forms API`);
  console.log(`    Source: https://www.linkedin.com/company/arkoo-infra-trade-pvt-ltd/`);
  results.push(await sendPayload("LinkedIn Lead — Vikram Nair", linkedInPayload));

  await new Promise(r => setTimeout(r, 1500));

  // ── VALIDATION & ERROR HANDLING ───────────────
  printHeader("VALIDATION & ERROR HANDLING SCENARIOS");

  console.log(`\n  ${C("yellow", "▸ Test 4/6")} — Duplicate Lead Detection (same phone)`);
  results.push(await sendPayload("Duplicate Check — Ramesh Agarwal (retry)", duplicatePayload));

  await new Promise(r => setTimeout(r, 1000));

  console.log(`\n  ${C("yellow", "▸ Test 5/6")} — Missing Name Validation`);
  results.push(await sendPayload("Validation Error — Missing Name", missingNamePayload));

  await new Promise(r => setTimeout(r, 1000));

  console.log(`\n  ${C("yellow", "▸ Test 6/6")} — Missing Contact Info Validation`);
  results.push(await sendPayload("Validation Error — No Phone or Email", missingContactPayload));

  // ── SUMMARY ───────────────────────────────────
  printHeader("TEST RUN SUMMARY");

  const pass = results.filter(r => r.status === "PASS").length;
  const dup  = results.filter(r => r.status === "DUP").length;
  const fail = results.filter(r => r.status === "FAIL").length;

  // For validation tests, FAIL is actually EXPECTED (server returns 400)
  const expected400 = results.slice(4).filter(r => r.statusCode === 400).length;

  console.log(`\n  ${C("green", `✅ PASS`)} : ${pass} lead(s) ingested and saved to DB + ledger`);
  console.log(`  ${C("yellow", `🔄 DUP`)}  : ${dup} duplicate(s) correctly blocked`);
  console.log(`  ${C("cyan", `🛡  VAL`)}  : ${expected400} validation error(s) correctly rejected (400)`);
  console.log(`  ${C("red", `❌ FAIL`)} : ${fail - expected400} unexpected failure(s)`);

  console.log(`\n  ${C("bold", "Local Ledger Check:")}`);
  try {
    const fs = await import("fs");
    const ledgerPath = "./arkoo_leads.json";
    if (fs.existsSync(ledgerPath)) {
      const ledger = JSON.parse(fs.readFileSync(ledgerPath, "utf-8"));
      console.log(`  ${C("green", "✅")} arkoo_leads.json — ${ledger.length} lead(s) recorded`);
      ledger.slice(-3).forEach((l, i) => {
        console.log(`     ${C("dim", `[${ledger.length - (2 - i)}]`)} ${l.fullName} via ${l.leadSource} — ${l.timestamp}`);
      });
    } else {
      console.log(`  ${C("red", "❌")} arkoo_leads.json not found`);
    }
  } catch (e) {
    console.log(`  ${C("yellow", "⚠")} Could not read local ledger: ${e.message}`);
  }

  console.log("\n" + C("cyan", "═".repeat(65)));
  console.log(C("bold", "  All scenarios completed."));
  console.log(C("cyan", "═".repeat(65)) + "\n");
}

runAllScenarios();
