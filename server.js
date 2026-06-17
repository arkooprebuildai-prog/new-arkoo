/**
 * ARKOO PRE-BUILD PVT. LTD. — Lead Management System (LMS)
 * Premium Mock Server & State Machine Backend Handler
 * Native Node.js Implementation — ZERO DEPENDENCIES (Immune to npm sync issues)
 * Runs on Port 3005
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
require('dotenv').config();
const nodemailer = require('nodemailer');
const PDFDocument = require('pdfkit');

const PORT = 3005;

// ============================================================
// EMAIL TRANSPORTER CONFIGURATION
// ============================================================
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: process.env.SMTP_PORT || 587,
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

async function sendEmail(to, subject, htmlBody) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn(`[Mock Email] To: ${to} | Subject: ${subject}`);
    return;
  }
  try {
    await transporter.sendMail({
      from: `"Arkoo Automation" <${process.env.SMTP_USER}>`,
      to: to,
      subject: subject,
      html: htmlBody,
    });
    console.log(`[Email Sent] To: ${to} | Subject: ${subject}`);
  } catch (err) {
    console.error(`[Email Failed] To: ${to} | Error: ${err.message}`);
  }
}


// ============================================================
// SYSTEM STATE & IN-MEMORY DATABASE
// ============================================================
let leads = [];
let logs = [];
let virtualTimeMultiplier = 1; // 1 = Real time, 3600 = 1 sec is 1 hour
let systemVirtualClockOffset = 0; // Elapsed virtual ms added via manual time travel

// Configuration
const GRACE_WINDOW_MS = 12 * 60 * 60 * 1000; // 12 Hours in ms
const COLD_FALLBACK_MS = 24 * 60 * 60 * 1000; // 24 Hours total in ms

// ============================================================
// 11-PARAMETER ALGORITHMIC CALCULATOR
// ============================================================
const PARAMETER_METADATA = {
  timeline: {
    name: "Timeline",
    3: "Immediate (0-3 Months)",
    2: "Mid-Term (3-9 Months)",
    1: "Flexible/Long-Term (9+ Months/Unknown)"
  },
  budget: {
    name: "Budget Status",
    3: "Sanctioned & Approved",
    2: "Ongoing / Under Discussion",
    1: "Unallocated / Unknown"
  },
  decisionMaker: {
    name: "Decision-Maker Level",
    3: "CMD / MD / Director / Plant Head",
    2: "Project Manager / Procurement Head",
    1: "Junior Engineer / Executive / Unknown"
  },
  landStatus: {
    name: "Land/Site Status",
    3: "Acquired & Geotechnical Study Done",
    2: "Under Active Negotiation / Finalizing Plot",
    1: "No Site Identified / Speculative Search"
  },
  inquiryStage: {
    name: "Inquiry Stage",
    3: "Formal RFQ / BOQ Submitted",
    2: "General Inquiry / Catalog Request",
    1: "Speculative Benchmarking / Price Check"
  },
  projectType: {
    name: "Project Type & Size",
    3: "Industrial/Logistics (>2,000 sqm or >₹50L)",
    2: "Mid-size commercial / Target sector",
    1: "Small scale / Residential / Out of Scope"
  },
  vendorShortlist: {
    name: "Vendor Shortlist Status",
    3: "Final 2-3 vendors being evaluated",
    2: "Exploring 4-6 bidders broadly",
    1: "Early stage / No vendor list formulated"
  },
  responsiveness: {
    name: "Prospect Responsiveness",
    3: "High (Replies within hours)",
    2: "Medium (Replies within days)",
    1: "Low (No response 30+ days / Hard to reach)"
  },
  urgencyDriver: {
    name: "Urgency Driver",
    3: "Regulatory deadline / Govt Scheme / Penalty",
    2: "Business goal expansion / Market demand",
    1: "Speculative research / No immediate pressure"
  },
  relationship: {
    name: "Relationship & Trust",
    3: "Repeat client / Strong direct referral",
    2: "Indirect network connection / Partner lead",
    1: "Cold digital outreach / Web search"
  },
  geography: {
    name: "Geography & Feasibility",
    3: "Active Pan-India Core Industrial Zone",
    2: "Feasible Nearby State / Border District",
    1: "Outside active coverage zone / Remote hills"
  }
};

const PARAM_SCORE_DESCS = {
  timeline: { 3: "Immediate (0-3 mos)", 2: "Mid-Term (3-9 mos)", 1: "Long-Term (9+ mos/Unknown)" },
  budget: { 3: "Sanctioned & Approved", 2: "Ongoing discussions", 1: "Unallocated/Unknown" },
  decisionMaker: { 3: "Executive (MD/CMD/Plant Head)", 2: "Management (PM/Procurement)", 1: "Junior Staff/Unknown" },
  landStatus: { 3: "Acquired & Soil Study Done", 2: "Plot Active Negotiations", 1: "No Site Identified" },
  inquiryStage: { 3: "Formal RFQ/BOQ submitted", 2: "General Feasibility Inquiry", 1: "Price Check Benchmarks" },
  projectType: { 3: "Heavy Industrial (>2k sqm / >50L)", 2: "Commercial Mid-size target", 1: "Small scale/Residential" },
  vendorShortlist: { 3: "Downselected: Top 2-3 bidders", 2: "Exploring broadly (4-6 bids)", 1: "Early search / No listing" },
  responsiveness: { 3: "Replies within hours", 2: "Replies within days", 1: "Unresponsive (30+ days)" },
  urgencyDriver: { 3: "Regulatory deadline/Penalties", 2: "Business expansion target", 1: "Speculative price check" },
  relationship: { 3: "Repeat Client / Direct referral", 2: "Network referral / Associate", 1: "Cold digital / Web lead" },
  geography: { 3: "Core Industrial Hub active", 2: "Feasible Border District", 1: "Outside Delivery Coverage" }
};

function calculateScoreDetails(params, name) {
  const completedParams = {};
  const dataNeeded = [];
  const strengths = [];
  const risks = [];

  for (const key in PARAMETER_METADATA) {
    const val = Number(params[key]);
    if (isNaN(val) || val === undefined || val === null || val === 0) {
      completedParams[key] = 1;
      dataNeeded.push(PARAMETER_METADATA[key].name);
      risks.push(PARAMETER_METADATA[key].name); 
    } else {
      completedParams[key] = val;
      if (val === 3) {
        strengths.push(PARAMETER_METADATA[key].name);
      } else if (val === 1) {
        risks.push(PARAMETER_METADATA[key].name);
      }
    }
  }

  let totalScore = 0;
  for (const key in completedParams) {
    totalScore += completedParams[key];
  }

  let category = "COLD";
  let badge = "❄️ COLD";
  if (totalScore >= 26) {
    category = "HOT";
    badge = "🔥 HOT";
  } else if (totalScore >= 16) {
    category = "WARM";
    badge = "🌡️ WARM";
  }

  const actions = [];
  
  if (completedParams.timeline === 3) {
    actions.push("Fast-track structural PEB layout drawing. Schedule draft design within 48 hours.");
  } else if (completedParams.timeline === 1) {
    actions.push("Put on weekly automated nurture email queue. Focus sales bandwidth elsewhere.");
  }

  if (completedParams.budget === 1) {
    actions.push("Schedule strict financial qualification check before dispatching senior engineers to site.");
  } else if (completedParams.budget === 3) {
    actions.push("Pre-approve custom technical quotation with 5% flexible pricing margin.");
  }

  if (completedParams.decisionMaker === 3) {
    actions.push("Assign Principal PEB Engineer to lead the next presentation; executive buyer detected.");
  } else {
    actions.push("Request DM referral: Ask prospect for contact details of the Director or Plant Head.");
  }

  if (completedParams.landStatus === 1) {
    actions.push("Send Arkoo PEB site-readiness guide. Postpone engineering layouts until land deal completes.");
  }

  if (completedParams.vendorShortlist === 3) {
    actions.push("Final evaluation phase! Send cost-benefit comparisons against primary competitors immediately.");
  }

  if (dataNeeded.length > 0) {
    actions.push(`Initiate outreach to capture missing data parameters: ${dataNeeded.join(', ')}.`);
  } else {
    actions.push("All 11 data parameters captured. Complete structural model & release final commercial BOQ.");
  }

  return {
    parameters: completedParams,
    totalScore,
    category,
    badge,
    strengths,
    risks,
    dataNeeded,
    recommendedActions: actions,
    evaluatedAt: new Date().toISOString()
  };
}

// ============================================================
// SYSTEM TIME MACHINE (STATE TIMERS SIMULATOR)
// ============================================================
function getLeadVirtualAge(lead) {
  const realElapsedMs = Date.now() - lead.createdAt;
  const baseVirtualMs = realElapsedMs * virtualTimeMultiplier;
  return baseVirtualMs + lead.virtualAgeOffset + systemVirtualClockOffset;
}

function updateStateTransitions() {
  let changed = false;

  leads.forEach(lead => {
    if (lead.formSubmitted) return;

    const virtualAge = getLeadVirtualAge(lead);

    if (virtualAge >= COLD_FALLBACK_MS && lead.status !== "COLD LEAD") {
      lead.status = "COLD LEAD";
      changed = true;
      
      const logMsg = `⏱️ 24-Hour Final Fallback triggered for ${lead.fullName}. Lead state transitioned to COLD LEAD on all dashboards.`;
      logs.push({ timestamp: new Date().toISOString(), message: logMsg, type: "alert" });
      
      lead.emails.push({
        id: `EM-FL-COLD-${Date.now()}`,
        from: "arkooprebuildai@gmail.com",
        to: "newleadnotification001@gmail.com",
        subject: `❄️ WORKFLOW FINAL FALLBACK: ${lead.fullName} is now COLD`,
        body: `<strong>24-Hour Final Fallback Triggered</strong><br>No inputs or updates have been received for prospect <strong>${lead.fullName}</strong> after 24 hours of ingestion.<br><br>The LMS has shifted this lead to <strong>COLD LEAD</strong> status in tracking grids automatically.`,
        timestamp: new Date().toISOString()
      });
      logs.push({ timestamp: new Date().toISOString(), message: `Automated 24h Cold-State Email Alert routed to newleadnotification001@gmail.com for ${lead.fullName}.`, type: "email" });

    } else if (virtualAge >= GRACE_WINDOW_MS && virtualAge < COLD_FALLBACK_MS && lead.status !== "WARM LEAD") {
      lead.status = "WARM LEAD";
      changed = true;

      const logMsg = `⏰ 12-Hour Grace Period EXPIRED for ${lead.fullName}. Automatically downgrading dashboard state to WARM LEAD.`;
      logs.push({ timestamp: new Date().toISOString(), message: logMsg, type: "transition" });

      lead.emails.push({
        id: `EM-FL-WARM-${Date.now()}`,
        from: "arkooprebuildai@gmail.com",
        to: "newleadnotification001@gmail.com",
        subject: `⚠️ HIGH-PRIORITY WORKFLOW TIMEOUT: ${lead.fullName} (12h Grace Expired)`,
        body: `<strong>12-Hour Grace Window Expired</strong><br>Customer <strong>${lead.fullName}</strong> has not submitted the Detailed Project Input Form.<br><br><strong>Action Required:</strong> "Customer has not filled the structural input form. Initiate immediate direct outreach to capture engineering requirements."<br><br>The live dashboard state display has been downgraded to a <strong>WARM LEAD</strong>.`,
        timestamp: new Date().toISOString()
      });
      logs.push({ timestamp: new Date().toISOString(), message: `Automated High-Priority 12h Outreach Alert routed to newleadnotification001@gmail.com for ${lead.fullName}.`, type: "email" });
    }
  });

  return changed;
}

// Background tick every 3 seconds to auto-update transitions
setInterval(() => {
  updateStateTransitions();
}, 3000);

// ============================================================
// SEED INITIAL DATABASE DATA
// ============================================================
function seedData() {
  if (leads.length > 0) return;
  
  const now = Date.now();
  
  leads.push({
    id: "ARK-LD-001",
    fullName: "Rohan Deshmukh",
    email: "rohan.deshmukh@infraindia.com",
    phone: "+91 9820012345",
    source: "Instagram",
    requirements: "Need a 12,000 sqft PEB manufacturing shed in Chakan, Pune. Looking for immediate construction. Budget approx 65 Lakhs.",
    createdAt: now - (2 * 60 * 60 * 1000), 
    virtualAgeOffset: 0,
    status: "HOT LEAD (Awaiting Inputs)",
    formSubmitted: false,
    parameters: null,
    qualification: null,
    emails: [
      {
        id: "EM-001A",
        from: "arkooprebuildai@gmail.com",
        to: "newleadnotification001@gmail.com",
        subject: "🚨 NEW INGESTION: Rohan Deshmukh (Instagram)",
        body: "<strong>Raw Ingestion Alert</strong><br>A new lead has been captured from Instagram.<br><br><strong>Name:</strong> Rohan Deshmukh<br><strong>Contact:</strong> +91 9820012345 | rohan.deshmukh@infraindia.com<br><strong>Requirements:</strong> Need a 12,000 sqft PEB manufacturing shed in Chakan, Pune. Looking for immediate construction. Budget approx 65 Lakhs.<br><br><em>Status: HOT LEAD (Awaiting Inputs - 12h Grace Period Locked)</em>",
        timestamp: new Date(now - (2 * 60 * 60 * 1000)).toISOString()
      },
      {
        id: "EM-001B",
        from: "arkooprebuildai@gmail.com",
        to: "rohan.deshmukh@infraindia.com",
        subject: "Arkoo Prebuild — Detailed Project Specification Form Link",
        body: "Dear Rohan Deshmukh,<br><br>Thank you for expressing interest in Arkoo Pre-Build Pvt. Ltd. We have received your inquiry regarding your PEB manufacturing shed project.<br><br>To fast-track our engineering feasibility check and prepare a preliminary design layout, please complete our secure <strong>Detailed Project Specification Form</strong>:<br><br><a href='http://localhost:3005/index.html?leadId=ARK-LD-001&fill=true' style='background:#f59e0b;color:#fff;padding:10px 20px;text-decoration:none;border-radius:4px;font-weight:bold;display:inline-block;'>Open Technical Input Form</a><br><br>Regards,<br><strong>Arkoo Engineering Division</strong>",
        timestamp: new Date(now - (2 * 60 * 60 * 1000)).toISOString()
      }
    ]
  });

  leads.push({
    id: "ARK-LD-002",
    fullName: "Amit Singhal",
    email: "a.singhal@singhalwarehousing.com",
    phone: "+91 9110293847",
    source: "Website",
    requirements: "Planning a large PEB logistics park in Nagpur. 45,000 sqft warehouse framework.",
    createdAt: now - (15 * 60 * 60 * 1000), 
    virtualAgeOffset: 0,
    status: "WARM LEAD",
    formSubmitted: false,
    parameters: null,
    qualification: null,
    emails: [
      {
        id: "EM-002A",
        from: "arkooprebuildai@gmail.com",
        to: "newleadnotification001@gmail.com",
        subject: "🚨 NEW INGESTION: Amit Singhal (Website)",
        body: "<strong>Raw Ingestion Alert</strong><br>A new lead has been captured from website.<br><br><strong>Name:</strong> Amit Singhal<br><strong>Contact:</strong> +91 9110293847 | a.singhal@singhalwarehousing.com<br><br><em>Status: HOT LEAD (Awaiting Inputs - 12h Grace Period Locked)</em>",
        timestamp: new Date(now - (15 * 60 * 60 * 1000)).toISOString()
      },
      {
        id: "EM-002B",
        from: "arkooprebuildai@gmail.com",
        to: "a.singhal@singhalwarehousing.com",
        subject: "Arkoo Prebuild — Detailed Project Specification Form Link",
        body: "Dear Amit Singhal,<br><br>Thank you for expressing interest in Arkoo Pre-Build Pvt. Ltd... Please complete the form: <a href='http://localhost:3005/index.html?leadId=ARK-LD-002&fill=true'>Open Input Form</a>",
        timestamp: new Date(now - (15 * 60 * 60 * 1000)).toISOString()
      },
      {
        id: "EM-002C",
        from: "arkooprebuildai@gmail.com",
        to: "newleadnotification001@gmail.com",
        subject: "⚠️ URGENT WORKFLOW ALERT: 12-Hour Grace Expired",
        body: "<strong>System Grace Window Expired</strong><br>Customer <strong>Amit Singhal</strong> has not filled the structural input form within the 12-hour window.<br><br><strong>Action:</strong> Initiate immediate direct outreach to capture engineering requirements.<br><strong>Status:</strong> Lead downgraded to WARM LEAD.",
        timestamp: new Date(now - (3 * 60 * 60 * 1000)).toISOString() 
      }
    ]
  });

  const lead3Params = {
    timeline: 3,        
    budget: 3,          
    decisionMaker: 3,   
    landStatus: 3,      
    inquiryStage: 3,    
    projectType: 3,     
    vendorShortlist: 2, 
    responsiveness: 3,  
    urgencyDriver: 3,   
    relationship: 2,    
    geography: 3        
  };
  const lead3Qual = calculateScoreDetails(lead3Params, "Vikram Nair");

  leads.push({
    id: "ARK-LD-003",
    fullName: "Vikram Nair",
    email: "vikram.nair@tata.com",
    phone: "+91 8800177221",
    source: "LinkedIn",
    requirements: "Interested in PEB solutions for a new logistics park near Nagpur. Approx 50,000 sqft industrial complex.",
    createdAt: now - (3 * 60 * 60 * 1000),
    virtualAgeOffset: 0,
    status: "SCORED",
    formSubmitted: true,
    parameters: lead3Params,
    qualification: lead3Qual,
    emails: [
      {
        id: "EM-003A",
        from: "arkooprebuildai@gmail.com",
        to: "newleadnotification001@gmail.com",
        subject: "🚨 NEW INGESTION: Vikram Nair (LinkedIn)",
        body: "A new lead has been captured from LinkedIn.",
        timestamp: new Date(now - (3 * 60 * 60 * 1000)).toISOString()
      },
      {
        id: "EM-003B",
        from: "arkooprebuildai@gmail.com",
        to: "vikram.nair@tata.com",
        subject: "Arkoo Prebuild — Detailed Project Specification Form Link",
        body: "Form link sent.",
        timestamp: new Date(now - (3 * 60 * 60 * 1000)).toISOString()
      }
    ]
  });

  logs.push({ timestamp: new Date(now - 15 * 60 * 60 * 1000).toISOString(), message: "System initialized. Seeding initial test database.", type: "info" });
  logs.push({ timestamp: new Date(now - 15 * 60 * 60 * 1000).toISOString(), message: "Lead captured: Amit Singhal (Website) → Ingested raw.", type: "info" });
  logs.push({ timestamp: new Date(now - 15 * 60 * 60 * 1000).toISOString(), message: "Ingestion Alert Email sent to sales desk for Amit Singhal.", type: "email" });
  logs.push({ timestamp: new Date(now - 15 * 60 * 60 * 1000).toISOString(), message: "Prospect Form Link Email sent to Amit Singhal.", type: "email" });
  logs.push({ timestamp: new Date(now - 3 * 60 * 60 * 1000).toISOString(), message: "⏰ Grace window (12h) EXPIRED for Amit Singhal. Prospect did not submit form.", type: "transition" });
  logs.push({ timestamp: new Date(now - 3 * 60 * 60 * 1000).toISOString(), message: "High-Priority Fallback Alert Email sent to sales desk for Amit Singhal. Downgrading to WARM.", type: "alert" });
  logs.push({ timestamp: new Date(now - 2 * 60 * 60 * 1000).toISOString(), message: "Lead captured: Rohan Deshmukh (Instagram) → Ingested raw.", type: "info" });
  logs.push({ timestamp: new Date(now - 2 * 60 * 60 * 1000).toISOString(), message: "Ingestion Alert Email sent to sales desk for Rohan Deshmukh.", type: "email" });
  logs.push({ timestamp: new Date(now - 2 * 60 * 60 * 1000).toISOString(), message: "Prospect Form Link Email sent to Rohan Deshmukh.", type: "email" });
  logs.push({ timestamp: new Date(now - 3 * 60 * 1000 * 60).toISOString(), message: "Lead captured: Vikram Nair (LinkedIn) → Ingested raw.", type: "info" });
  logs.push({ timestamp: new Date(now - 3 * 60 * 1000 * 60).toISOString(), message: "Detailed Project Input Form submitted by prospect Vikram Nair. Calculating algorithmic score.", type: "info" });
  logs.push({ timestamp: new Date(now - 3 * 60 * 1000 * 60).toISOString(), message: "AI lead-scoring complete. Total: 31/33. Classified as HOT (🔥).", type: "transition" });
}

// seedData();

const LEDGER_PATH = path.join(__dirname, 'arkoo_leads.json');

function syncLeadsWithLedger() {
  try {
    let ledgerLeads = [];
    if (fs.existsSync(LEDGER_PATH)) {
      const raw = fs.readFileSync(LEDGER_PATH, 'utf-8');
      if (raw) {
        ledgerLeads = JSON.parse(raw);
      }
    }

    if (!Array.isArray(ledgerLeads)) ledgerLeads = [];

    let memoryUpdated = false;

    // 1. Merge external ledger leads into our in-memory array
    ledgerLeads.forEach(ledgerLead => {
      const inMemoryIndex = leads.findIndex(l => l.id === ledgerLead.id);
      
      const contact = ledgerLead.contactInfo || {};
      const email = contact.email || ledgerLead.email || "";
      const phone = contact.phone || ledgerLead.phone || "";
      
      let status = ledgerLead.status || "HOT LEAD (Awaiting Inputs)";
      let formSubmitted = ledgerLead.formSubmitted !== undefined ? ledgerLead.formSubmitted : false;
      let parameters = ledgerLead.parameters || null;
      let qualification = ledgerLead.qualification || null;

      // If scored in the ledger but not in memory
      if ((ledgerLead.aiCategory && ledgerLead.aiScore) || ledgerLead.aiScore > 0) {
        status = "SCORED";
        formSubmitted = true;
        if (!qualification) {
          qualification = {
            totalScore: ledgerLead.aiScore,
            category: ledgerLead.aiCategory || "HOT",
            badge: ledgerLead.aiCategory === 'HOT' ? '🔥 HOT' : ledgerLead.aiCategory === 'WARM' ? '🌡️ WARM' : '❄️ COLD',
            strengths: [],
            risks: [],
            dataNeeded: [],
            recommendedActions: ["Scored by Admin CRM System."],
            evaluatedAt: ledgerLead.timestamp || new Date().toISOString()
          };
        }
      }

      if (inMemoryIndex === -1) {
        // Lead is brand new from the external webhook!
        const newLead = {
          id: ledgerLead.id,
          fullName: ledgerLead.fullName || "Unnamed Lead",
          email: email,
          phone: phone,
          source: ledgerLead.leadSource || "Website",
          requirements: ledgerLead.message || "No requirements submitted.",
          createdAt: ledgerLead.timestamp ? new Date(ledgerLead.timestamp).getTime() : Date.now(),
          virtualAgeOffset: 0,
          status: status,
          formSubmitted: formSubmitted,
          parameters: parameters,
          qualification: qualification,
          emails: ledgerLead.emails || []
        };
        
        leads.push(newLead);
        memoryUpdated = true;
      } else {
        const memoryLead = leads[inMemoryIndex];
        // If ledger got qualified but memory isn't
        if (formSubmitted && !memoryLead.formSubmitted) {
          memoryLead.formSubmitted = true;
          memoryLead.status = "SCORED";
          memoryLead.parameters = parameters || memoryLead.parameters;
          memoryLead.qualification = qualification || memoryLead.qualification;
          memoryUpdated = true;
        }
      }
    });

    // 2. Sync our in-memory list back into the ledger file so both are connected
    let ledgerUpdated = false;
    leads.forEach(memLead => {
      const idx = ledgerLeads.findIndex(l => l.id === memLead.id);
      
      const ledgerEntry = {
        id: memLead.id,
        fullName: memLead.fullName,
        leadSource: memLead.source,
        contactInfo: {
          phone: memLead.phone,
          email: memLead.email
        },
        message: memLead.requirements,
        projectType: (memLead.qualification && memLead.qualification.parameters) ? (memLead.qualification.parameters.projectType === 3 ? "PEB Warehouse" : "Industrial Shed") : (memLead.parameters ? (memLead.parameters.projectType === 3 ? "PEB Warehouse" : "Industrial Shed") : "PEB Structure"),
        projectLocation: "Not Specified",
        projectAreaSqft: 2000,
        estimatedBudget: (memLead.qualification && memLead.qualification.parameters) ? "50 Lakhs" : (memLead.qualification ? "50 Lakhs" : (memLead.parameters ? "50 Lakhs" : "Not Specified")),
        aiScore: memLead.qualification ? memLead.qualification.totalScore : 0,
        aiCategory: memLead.qualification ? memLead.qualification.category : (memLead.status.includes("HOT") ? "HOT" : memLead.status.includes("WARM") ? "WARM" : "COLD"),
        timestamp: new Date(memLead.createdAt).toISOString(),
        rawPayload: memLead.rawPayload || {
          "Customer Name": memLead.fullName,
          "Phone Number": memLead.phone,
          "Email Address": memLead.email,
          "Customer Requirements": memLead.requirements,
          "source": memLead.source
        },
        // Preserve our specific rich schema fields inside the JSON ledger
        status: memLead.status,
        formSubmitted: memLead.formSubmitted,
        parameters: memLead.parameters,
        qualification: memLead.qualification,
        emails: memLead.emails
      };

      if (idx === -1) {
        ledgerLeads.push(ledgerEntry);
        ledgerUpdated = true;
      } else {
        const ledgerItem = ledgerLeads[idx];
        if (memLead.formSubmitted && !ledgerItem.formSubmitted) {
          ledgerLeads[idx] = ledgerEntry;
          ledgerUpdated = true;
        } else if (memLead.status !== ledgerItem.status) {
          ledgerLeads[idx].status = memLead.status;
          ledgerLeads[idx].aiCategory = ledgerEntry.aiCategory;
          ledgerLeads[idx].emails = memLead.emails;
          ledgerUpdated = true;
        }
      }
    });

    if (ledgerUpdated) {
      fs.writeFileSync(LEDGER_PATH, JSON.stringify(ledgerLeads, null, 2), 'utf-8');
    }
  } catch (err) {
    console.error("Ledger synchronization error in server.js:", err.message);
  }
}

// Perform initial boot synchronization
syncLeadsWithLedger();

// ============================================================
// NATIVE HTTP HANDLERS
// ============================================================
function getJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
  });
}

function sendJsonResponse(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization',
    'Access-Control-Allow-Private-Network': 'true'
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  // Global CORS handling for Preflights (file:// loading support)
  if (req.method === 'OPTIONS') {
    res.writeHead(200, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization',
      'Access-Control-Allow-Private-Network': 'true'
    });
    res.end();
    return;
  }

  const reqUrl = req.url.split('?')[0];

  // ────────────────────────────────────────────────────────
  // REST API ROUTING
  // ────────────────────────────────────────────────────────

  if (reqUrl === '/api/gemini-score' && req.method === 'POST') {
    try {
      const data = await getJsonBody(req);
      const prompt = `Classify this lead as HOT, WARM, or COLD.
Client: ${data.name}
Budget: ${data.budget_range}
Project Type: ${data.project_type}
Location: ${data.location}
Timeline: ${data.timeline}
Contact: ${data.phone} / ${data.email}

Rules:
- HOT: High budget, immediate timeline, complete info.
- WARM: Medium budget/timeline or missing some info.
- COLD: Low budget, long timeline, exploring.

Respond ONLY with a JSON object: {"category": "HOT|WARM|COLD", "reason": "Short 1-2 sentence reason."}`;

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${data.apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      });

      if (!response.ok) throw new Error(`Gemini API Error: ${response.statusText}`);

      const result = await response.json();
      let text = result.candidates[0].content.parts[0].text;
      text = text.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(text);

      sendJsonResponse(res, 200, { success: true, category: parsed.category, reason: parsed.reason });
    } catch (err) {
      console.error("Gemini Scoring Error:", err);
      sendJsonResponse(res, 500, { success: false, error: err.message });
    }
    return;
  }

  if (reqUrl === '/api/generate-apbpl-quote' && req.method === 'POST') {
    try {
      const data = await getJsonBody(req);
      const prompt = `Generate a quotation for an Arkoo Pre Build Pvt Ltd (APBPL) project based on these specs:
Client: ${data.clientName}
Project: ${data.projectName}
Location: ${data.location}
Type: ${data.buildingType}
Size: L=${data.length}m, W=${data.width}m, H=${data.height}m
Tonnage: ${data.tonnage} MT
Mezzanine Area: ${data.mezzanineArea} SQM
Skylight %: ${data.skylightPercent}%
Insulation Area: ${data.insulationArea} SQM
Louvers: ${data.louvers} SQM
Lifeline: ${data.lifeline} RMT
Crane Requirement: ${data.craneReq}
Scope: ${data.scope}

Calculate standard APBPL estimated rates (in INR) for:
1. PEB Supply (Rate per MT)
2. Erection charges (Rate per MT) - only if scope includes erection
3. Skylight (Rate per SQM)
4. Insulation (Rate per SQM)
5. Louvers (Rate per SQM)
6. Lifeline (Rate per RMT)

Return ONLY a JSON array of line items:
[
  {"item": "PEB Supply", "qty": "XX MT", "rate": "YY", "amount": "ZZ"},
  ...
]
Do not return any markdown or other text.`;

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${data.apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      });

      if (!response.ok) throw new Error(`Gemini API Error: ${response.statusText}`);

      const result = await response.json();
      let text = result.candidates[0].content.parts[0].text;
      text = text.replace(/```json/g, '').replace(/```/g, '').trim();
      let lineItems = JSON.parse(text);

      const doc = new PDFDocument({ margin: 50 });
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="Quotation_${data.clientName.replace(/\s+/g, '_')}.pdf"`,
        'Access-Control-Allow-Origin': '*'
      });
      doc.pipe(res);

      doc.fontSize(24).fillColor('#2c3e50').text('ARKOO PRE BUILD PVT LTD', { align: 'center' });
      doc.fontSize(10).fillColor('#7f8c8d').text('Sr. No-404(B), Gatha Mandir New Bypass Road, Dehugaon Pune-412109', { align: 'center' });
      doc.text('Email: info@arkooprebuild.com', { align: 'center' });
      doc.moveDown(2);

      doc.fontSize(14).fillColor('#000').text('QUOTATION', { align: 'center', underline: true });
      doc.moveDown();

      doc.fontSize(11).text(`Client: ${data.clientName}`);
      doc.text(`Project: ${data.projectName}`);
      doc.text(`Location: ${data.location}`);
      doc.text(`Date: ${new Date().toLocaleDateString()}`);
      doc.moveDown();

      doc.fontSize(14).fillColor('#2980b9').text('Part 1: Technical Details');
      doc.fontSize(10).fillColor('#000');
      doc.text(`Building Size: ${data.length}m (L) x ${data.width}m (W) x ${data.height}m (H)`);
      doc.text(`Building Type: ${data.buildingType.toUpperCase()}`);
      doc.text(`Tonnage: ${data.tonnage} MT`);
      doc.text(`Crane Requirement: ${data.craneReq.toUpperCase()}`);
      doc.moveDown();
      doc.text('Design Loads:');
      doc.text('- Dead Load: 0.25 KN/m2');
      doc.text('- Live Load: 0.57 KN/m2');
      doc.text('- Wind Speed: 39 m/sec');
      doc.text('- Seismic Zone: III');
      doc.moveDown();
      doc.text('Material Specs:');
      doc.text('- Primary steel: ASTM A572 Grade 50');
      doc.text('- GI Purlins: 275 GSM');
      doc.text('- Standing seam roof: 0.65 TCT');
      doc.moveDown();

      doc.fontSize(14).fillColor('#2980b9').text('Part 2: Commercial Summary');
      doc.fontSize(10).fillColor('#000');
      let startY = doc.y + 10;
      doc.text('Item', 50, startY);
      doc.text('Qty', 250, startY);
      doc.text('Rate (INR)', 350, startY);
      doc.text('Amount (INR)', 450, startY);
      doc.moveTo(50, startY + 15).lineTo(550, startY + 15).stroke();
      
      let currentY = startY + 25;
      let subTotal = 0;
      lineItems.forEach(item => {
        doc.text(item.item, 50, currentY);
        doc.text(item.qty, 250, currentY);
        doc.text(item.rate, 350, currentY);
        doc.text(item.amount, 450, currentY);
        
        let amt = parseFloat(String(item.amount).replace(/,/g, ''));
        if(!isNaN(amt)) subTotal += amt;
        currentY += 20;
      });
      
      doc.moveTo(50, currentY).lineTo(550, currentY).stroke();
      currentY += 10;
      let gst = subTotal * 0.18;
      let grandTotal = subTotal + gst;
      
      doc.font('Helvetica-Bold');
      doc.text('Sub-total:', 350, currentY);
      doc.text(subTotal.toLocaleString('en-IN', {style: 'currency', currency: 'INR'}), 450, currentY);
      currentY += 20;
      doc.text('GST 18%:', 350, currentY);
      doc.text(gst.toLocaleString('en-IN', {style: 'currency', currency: 'INR'}), 450, currentY);
      currentY += 20;
      doc.text('Grand Total:', 350, currentY);
      doc.text(grandTotal.toLocaleString('en-IN', {style: 'currency', currency: 'INR'}), 450, currentY);
      doc.font('Helvetica');
      doc.moveDown(2);

      currentY = doc.y;
      doc.text('Payment Terms:', 50, currentY);
      doc.text('20% advance, 20% on GA drawings, 20% after foundation bolt dispatch, 40% before dispatch.', 50, currentY + 15);
      doc.moveDown(3);

      doc.fontSize(14).fillColor('#2980b9').text('Part 3: Standard Terms and Conditions', 50, doc.y);
      doc.fontSize(10).fillColor('#000');
      doc.text('1. Warranty: 20 years structural, 10 years roof leakage.');
      doc.text('2. Validity: Quotation valid for 15 days.');
      doc.text('3. Governing Law: Subject to Vadodara jurisdiction.');

      doc.end();
      return;
    } catch (err) {
      console.error("Quote Gen Error:", err);
      sendJsonResponse(res, 500, { success: false, error: err.message });
      return;
    }
  }

  if (reqUrl === '/api/pif/generate' && req.method === 'POST') {
    try {
      const data = await getJsonBody(req);
      const { manualData, fileData, fileName } = data;
      
      // 1. Ingestion Pipeline & Simulated AI Parsing
      let extractedData = {
        project_meta: {},
        structural_dimensions: {},
        operational_framework: {},
        environmental_constraints: {}
      };
      
      if (fileData) {
        const buffer = Buffer.from(fileData.split(',')[1] || fileData, 'base64');
        const ext = path.extname(fileName || "").toLowerCase();
        let textContent = "";
        
        if (ext === '.pdf') {
          const pdfParse = require('pdf-parse');
          const pdfData = await pdfParse(buffer);
          textContent = pdfData.text;
        } else if (ext === '.xlsx') {
          const xlsx = require('xlsx');
          const workbook = xlsx.read(buffer, { type: 'buffer' });
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          textContent = xlsx.utils.sheet_to_txt(firstSheet);
        } else {
          textContent = buffer.toString('utf-8');
        }

        // Simulate abstract LLM prompt extraction logic
        // E.g. finding numbers matching a regex, or picking up boolean keywords
        if (textContent.toLowerCase().includes("crane")) {
           extractedData.operational_framework.has_crane = true;
           extractedData.operational_framework.crane_capacity_tons = 10;
        }
        if (textContent.toLowerCase().includes("mezzanine")) {
           extractedData.operational_framework.has_mezzanine = true;
        }
      }
      
      // 2. Merging & Data Collision Strategy
      const mergedPIFData = {
        projectName: manualData.projectName || extractedData.project_meta.project_name || "Generated Project",
        clientName: manualData.clientName || extractedData.project_meta.client_name || "Generated Client",
        buildingType: manualData.buildingType || extractedData.project_meta.building_type || "PEB Warehouse",
        dimensions: {
          width: manualData.width || extractedData.structural_dimensions.width_clear_span_ft || "",
          length: manualData.length || extractedData.structural_dimensions.length_ft || "",
          eaveHeight: manualData.eaveHeight || extractedData.structural_dimensions.clear_height_ft || "",
          roofSlope: manualData.roofSlope || extractedData.structural_dimensions.roof_slope || "1:10"
        },
        crane: {
          hasCrane: manualData.hasCrane === "Yes" || extractedData.operational_framework.has_crane ? "Yes" : "No",
          capacity: manualData.craneCapacity || extractedData.operational_framework.crane_capacity_tons || "",
          hookHeight: manualData.craneHookHeight || extractedData.operational_framework.crane_hook_height_ft || ""
        },
        mezzanine: {
          hasMezzanine: manualData.hasMezzanine === "Yes" || extractedData.operational_framework.has_mezzanine ? "Yes" : "No",
          area: manualData.mezzanineArea || extractedData.operational_framework.mezzanine_area_sqft || ""
        },
        environmental: {
          pinCode: manualData.pinCode || extractedData.environmental_constraints.pin_code || "",
          windSpeed: manualData.windSpeed || extractedData.environmental_constraints.design_wind_speed_kmh || "",
          seismicZone: manualData.seismicZone || extractedData.environmental_constraints.seismic_zone || "Zone III"
        }
      };
      
      // 3. Output Generation using xlsx
      const xlsx = require('xlsx');
      const wb = xlsx.utils.book_new();
      
      // Clean vertical layout mapping the JSON Schema to Excel rows
      const wsData = [
        ["ARKOO LMS - FINAL PRODUCT INFORMATION FORM (PIF)", ""],
        ["", ""],
        ["--- PROJECT META ---", ""],
        ["Project Name", mergedPIFData.projectName],
        ["Client Name", mergedPIFData.clientName],
        ["Building Type", mergedPIFData.buildingType],
        ["", ""],
        ["--- STRUCTURAL DIMENSIONS ---", ""],
        ["Width / Clear Span (Ft)", mergedPIFData.dimensions.width],
        ["Length (Ft)", mergedPIFData.dimensions.length],
        ["Eave / Clear Height (Ft)", mergedPIFData.dimensions.eaveHeight],
        ["Roof Slope", mergedPIFData.dimensions.roofSlope],
        ["", ""],
        ["--- OPERATIONAL FRAMEWORK ---", ""],
        ["Crane Support Required", mergedPIFData.crane.hasCrane],
        ...(mergedPIFData.crane.hasCrane === "Yes" ? [
          ["Crane Capacity (Tons)", mergedPIFData.crane.capacity],
          ["Crane Hook Height (Ft)", mergedPIFData.crane.hookHeight]
        ] : []),
        ["Mezzanine Required", mergedPIFData.mezzanine.hasMezzanine],
        ...(mergedPIFData.mezzanine.hasMezzanine === "Yes" ? [
          ["Mezzanine Area (Sq. Ft.)", mergedPIFData.mezzanine.area]
        ] : []),
        ["", ""],
        ["--- ENVIRONMENTAL CONSTRAINTS ---", ""],
        ["Pin / Postal Code", mergedPIFData.environmental.pinCode],
        ["Design Wind Speed (km/h)", mergedPIFData.environmental.windSpeed],
        ["Seismic Zone", mergedPIFData.environmental.seismicZone]
      ];
      
      const ws = xlsx.utils.aoa_to_sheet(wsData);
      ws['!cols'] = [{ wch: 35 }, { wch: 30 }]; // basic width styling
      
      xlsx.utils.book_append_sheet(wb, ws, "Unified PIF");
      const outputBuffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
      
      res.writeHead(200, {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="Final_Unified_PIF.xlsx"',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization',
      });
      res.end(outputBuffer);
      return;
    } catch (err) {
      console.error("PIF Generation Error:", err);
      sendJsonResponse(res, 500, { error: err.message });
      return;
    }
  }

  if (reqUrl === '/api/leads/export-excel' && req.method === 'GET') {
    try {
      syncLeadsWithLedger();
      const xlsx = require('xlsx');
      const wb = xlsx.utils.book_new();
      
      const wsData = [
        [
          "Lead ID", 
          "Full Name", 
          "Ingest Source", 
          "Contact Phone", 
          "Corporate Email", 
          "Project Type", 
          "Project Location", 
          "Project Area (Sq. Ft.)", 
          "Estimated Budget", 
          "Completion Timeline", 
          "Additional Comments", 
          "Ingested Timestamp"
        ]
      ];
      
      leads.forEach(lead => {
        // Filter: only include leads that came from Landing Page or Website
        const isLandingLead = lead.source === "Landing Page" || lead.source === "Website";
        if (!isLandingLead) return;

        const raw = lead.rawPayload || {};
        
        let type = lead.projectType || raw.projectType || (raw.project && raw.project.type) || "PEB Structure";
        let location = lead.projectLocation || raw.projectLocation || (raw.project && raw.project.location) || "Not Specified";
        let area = lead.projectAreaSqft || raw.projectAreaSqft || (raw.project && raw.project.area) || "";
        let budget = lead.estimatedBudget || raw.estimatedBudget || (raw.project && raw.project.budget) || "";
        let timeline = lead.completionTimeline || raw.completionTimeline || (raw.project && raw.project.completionTime) || "";
        
        if (lead.parameters) {
          if (lead.parameters.projectType) type = lead.parameters.projectType;
          if (lead.parameters.projectLocation) location = lead.parameters.projectLocation;
          if (lead.parameters.projectAreaSqft) area = lead.parameters.projectAreaSqft;
          if (lead.parameters.estimatedBudget) budget = lead.parameters.estimatedBudget;
          if (lead.parameters.completionTimeline) timeline = lead.parameters.completionTimeline;
        }

        let comments = lead.requirements || raw.message || raw.inquiry || "";
        if (comments.includes("Additional Comments:")) {
          comments = comments.split("Additional Comments:")[1].trim();
        } else if (comments.includes("Additional Comments :")) {
          comments = comments.split("Additional Comments :")[1].trim();
        }

        wsData.push([
          lead.id,
          lead.fullName,
          lead.source,
          lead.phone,
          lead.email,
          type,
          location,
          area,
          budget,
          timeline,
          comments,
          lead.createdAt ? new Date(lead.createdAt).toLocaleString() : ""
        ]);
      });
      
      const ws = xlsx.utils.aoa_to_sheet(wsData);
      
      ws['!cols'] = [
        { wch: 15 }, // ID
        { wch: 20 }, // Name
        { wch: 15 }, // Source
        { wch: 18 }, // Phone
        { wch: 25 }, // Email
        { wch: 20 }, // Type
        { wch: 20 }, // Location
        { wch: 20 }, // Area
        { wch: 18 }, // Budget
        { wch: 20 }, // Timeline
        { wch: 40 }, // Comments
        { wch: 22 }  // Timestamp
      ];
      
      xlsx.utils.book_append_sheet(wb, ws, "Landing Page Leads");
      const outputBuffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
      
      res.writeHead(200, {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="Arkoo_Landing_Page_Leads.xlsx"',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization',
      });
      res.end(outputBuffer);
      return;
    } catch (err) {
      console.error("Excel Export Error:", err);
      sendJsonResponse(res, 500, { error: err.message });
      return;
    }
  }

  if (reqUrl === '/api/leads' && req.method === 'GET') {
    // Perform dynamic two-way synchronization
    syncLeadsWithLedger();
    updateStateTransitions();
    const leadsWithTimers = leads.map(lead => {
      const virtualAge = getLeadVirtualAge(lead);
      let timeRemainingMs = 0;
      let timerLabel = "";
      if (!lead.formSubmitted) {
        if (virtualAge < GRACE_WINDOW_MS) {
          timeRemainingMs = GRACE_WINDOW_MS - virtualAge;
          timerLabel = "Grace Window (12h)";
        } else if (virtualAge < COLD_FALLBACK_MS) {
          timeRemainingMs = COLD_FALLBACK_MS - virtualAge;
          timerLabel = "Cold Fallback (24h)";
        } else {
          timeRemainingMs = 0;
          timerLabel = "Lapsed (Cold)";
        }
      }
      return { ...lead, virtualAge, timeRemainingMs, timerLabel };
    });
    sendJsonResponse(res, 200, {
      leads: leadsWithTimers,
      systemConfig: { virtualTimeMultiplier, systemVirtualClockOffset, graceMs: GRACE_WINDOW_MS, fallbackMs: COLD_FALLBACK_MS }
    });
    return;
  }
  if (reqUrl === '/api/v1/leads' && req.method === 'POST') {
    try {
      const data = await getJsonBody(req);
      const fullName = data.fullName || "Unnamed Lead";
      const email = data.email || "";
      const phone = data.phone || "";
      const requirements = data.requirements || "No requirements submitted.";

      const leadId = `ARK-LD-0${leads.length + 1}`;
      const now = Date.now();

      const newLead = {
        id: leadId,
        fullName,
        email,
        phone,
        source: "Landing Page",
        requirements,
        createdAt: now,
        virtualAgeOffset: 0,
        status: "New Lead",
        formSubmitted: false,
        parameters: null,
        qualification: null,
        emails: []
      };

      leads.push(newLead);
      syncLeadsWithLedger();

      // Trigger Asynchronous Emails (Flow 3)
      const salesEmail = process.env.SALES_EMAIL || "sales@arkooprebuild.com";
      const googleFormUrl = process.env.GOOGLE_FORM_URL || "https://docs.google.com/forms/";

      const salesBody = `
        <h2>🚨 New Lead Alert - Arkoo LMS</h2>
        <p><strong>Name:</strong> ${fullName}</p>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Phone:</strong> ${phone}</p>
        <p><strong>Requirement:</strong> ${requirements}</p>
        <p><a href="http://localhost:3000">View LMS Dashboard</a></p>
      `;
      sendEmail(salesEmail, '🚨 New Lead Alert - Arkoo LMS', salesBody);

      const leadBody = `
        <h2>Welcome to Arkoo!</h2>
        <p>Dear ${fullName},</p>
        <p>Thank you for your interest. To help us provide the best technical layout and quotation, please fill out our Project Requirement Form:</p>
        <p><a href="${googleFormUrl}" style="background:#f59e0b; color:#fff; padding:10px 20px; text-decoration:none;">Complete Project Requirements</a></p>
      `;
      if (email) {
        sendEmail(email, 'Next Steps: Tell us about your project requirement', leadBody);
      }

      sendJsonResponse(res, 200, { success: true, lead: newLead });
    } catch (e) {
      sendJsonResponse(res, 400, { success: false, error: e.message });
    }
    return;
  }

  if (reqUrl === '/api/v1/google-form-submit' && req.method === 'POST') {
    try {
      const data = await getJsonBody(req);
      const leadEmail = data.email || data.Email;
      
      if (!leadEmail) {
        sendJsonResponse(res, 400, { success: false, message: "Missing email address in form data." });
        return;
      }

      const leadIndex = leads.findIndex(l => l.email.toLowerCase() === leadEmail.toLowerCase());
      if (leadIndex === -1) {
        sendJsonResponse(res, 404, { success: false, message: "Lead not found for this email." });
        return;
      }

      const lead = leads[leadIndex];
      lead.status = "Requirement Form Submitted";
      lead.formSubmitted = true;
      lead.parameters = data; // Embed form answers
      
      syncLeadsWithLedger();

      // Trigger Final Asynchronous Emails (Flow 4)
      const salesEmail = process.env.SALES_EMAIL || "sales@arkooprebuild.com";
      
      const salesBody = `
        <h2>✅ Project Requirement Submitted</h2>
        <p>Lead <strong>${lead.fullName}</strong> has submitted the detailed requirement form.</p>
        <p>Please proceed with the next step/further processing.</p>
      `;
      sendEmail(salesEmail, `✅ Project Requirement Submitted by ${lead.fullName}`, salesBody);

      const leadBody = `
        <h2>Thank You!</h2>
        <p>Dear ${lead.fullName},</p>
        <p>Thank you for submitting your Project Requirements! Our team is reviewing your data and will get back to you shortly.</p>
      `;
      sendEmail(lead.email, 'Thank you for submitting your Project Requirements!', leadBody);

      sendJsonResponse(res, 200, { success: true, lead });
    } catch (e) {
      sendJsonResponse(res, 400, { success: false, error: e.message });
    }
    return;
  }


  if (reqUrl === '/api/leads/ingest' && req.method === 'POST') {
    try {
      const data = await getJsonBody(req);
      const source = data.leadSource || data.source || "Instagram";
      const fullName = data.fullName || data.name || (data.firstName && data.lastName ? `${data.firstName} ${data.lastName}` : "Unnamed Raw Lead");
      const email = data.emailAddress || data.email || "";
      const phone = data.phoneNumber || data.phone || data.phone_number || "";
      const requirements = data.requirements || data.message || data.inquiry || "No requirements submitted yet.";

      const leadId = `ARK-LD-0${leads.length + 1}`;
      const now = Date.now();

      const alertEmail = {
        id: `EM-ING-AL-${Date.now()}`,
        from: "arkooprebuildai@gmail.com",
        to: "newleadnotification001@gmail.com",
        subject: `🚨 NEW INGESTION: ${fullName} (${source})`,
        body: `
          <h3>Raw Ingestion Log Alert</h3>
          <p>A raw lead has been successfully registered in the LMS. The AI classifier is currently bypassed until detailed parameters are captured.</p>
          <table style="border-collapse:collapse; width:100%; border:1px solid #e2e8f0; font-family:sans-serif;">
            <tr style="background:#f8fafc;"><td style="padding:8px; border:1px solid #e2e8f0;"><strong>Lead Source</strong></td><td style="padding:8px; border:1px solid #e2e8f0;">${source}</td></tr>
            <tr><td style="padding:8px; border:1px solid #e2e8f0;"><strong>Full Name</strong></td><td style="padding:8px; border:1px solid #e2e8f0;">${fullName}</td></tr>
            <tr style="background:#f8fafc;"><td style="padding:8px; border:1px solid #e2e8f0;"><strong>Contact Phone</strong></td><td style="padding:8px; border:1px solid #e2e8f0;">${phone}</td></tr>
            <tr><td style="padding:8px; border:1px solid #e2e8f0;"><strong>Corporate Email</strong></td><td style="padding:8px; border:1px solid #e2e8f0;">${email}</td></tr>
            <tr style="background:#f8fafc;"><td style="padding:8px; border:1px solid #e2e8f0;"><strong>Ingested Requirements</strong></td><td style="padding:8px; border:1px solid #e2e8f0; font-style:italic;">"${requirements}"</td></tr>
          </table>
          <p style="margin-top:15px; color:#d97706; font-weight:bold;">⚠️ Status Locked: "HOT LEAD (Awaiting Inputs)" for 12 Hours grace period.</p>
        `,
        timestamp: new Date().toISOString()
      };

      const prospectFormUrl = `http://localhost:3005/index.html?leadId=${leadId}&fill=true`;
      const prospectEmail = {
        id: `EM-ING-PR-${Date.now()}`,
        from: "arkooprebuildai@gmail.com",
        to: email || "prospect@example.com",
        subject: "Arkoo Prebuild — Action Required: Complete Detailed PEB Structural Specification Form",
        body: `
          <div style="font-family:sans-serif; color:#1e293b; max-width:600px; margin:0 auto; padding:20px; border:1px solid #cbd5e1; border-radius:8px;">
            <h2 style="color:#f59e0b; margin-top:0;">ARKOO PREBUILD PVT. LTD.</h2>
            <p>Dear ${fullName},</p>
            <p>We have successfully received your initial project interest from ${source} regarding technical PEB layouts.</p>
            <p>To prepare a bespoke engineering feasibility assessment and coordinate with our structural drawing team, we require detailed technical inputs. Please click the button below to fill out the <strong>Detailed Project Input Form</strong>:</p>
            <div style="text-align:center; margin:30px 0;">
              <a href="${prospectFormUrl}" style="background:#f59e0b; color:#ffffff; padding:12px 24px; text-decoration:none; border-radius:4px; font-weight:bold; font-size:16px; display:inline-block; box-shadow:0 4px 6px rgba(245,158,11,0.2);">Provide Technical Specifications</a>
            </div>
            <p style="font-size:12px; color:#64748b; border-top:1px solid #e2e8f0; padding-top:15px;">Note: This is a secure unique link bound to Lead ID ${leadId}. Do not share this email.</p>
          </div>
        `,
        timestamp: new Date().toISOString()
      };

      const newLead = {
        id: leadId,
        fullName,
        email,
        phone,
        source,
        requirements,
        createdAt: now,
        virtualAgeOffset: 0,
        status: "HOT LEAD (Awaiting Inputs)",
        formSubmitted: false,
        parameters: null,
        qualification: null,
        emails: [alertEmail, prospectEmail]
      };

      leads.push(newLead);
      logs.push({ timestamp: new Date().toISOString(), message: `Raw Lead #${leadId} Captured: ${fullName} via ${source}`, type: "info" });
      logs.push({ timestamp: new Date().toISOString(), message: `Automated alert email dispatched from arkooprebuildai@gmail.com to newleadnotification001@gmail.com`, type: "email" });
      logs.push({ timestamp: new Date().toISOString(), message: `Automated form link email dispatched from arkooprebuildai@gmail.com to prospect ${email}`, type: "email" });

      syncLeadsWithLedger();
      sendJsonResponse(res, 200, { success: true, lead: newLead });
    } catch (e) {
      sendJsonResponse(res, 400, { success: false, error: "Invalid JSON Body payload." });
    }
    return;
  }

  if (reqUrl === '/api/leads/submit-form' && req.method === 'POST') {
    try {
      const { leadId, parameters } = await getJsonBody(req);
      const leadIndex = leads.findIndex(l => l.id === leadId);
      if (leadIndex === -1) {
        sendJsonResponse(res, 404, { success: false, message: "Lead ID not found." });
        return;
      }

      const lead = leads[leadIndex];
      const qualResult = calculateScoreDetails(parameters, lead.fullName);

      lead.formSubmitted = true;
      lead.parameters = qualResult.parameters;
      lead.qualification = qualResult;
      lead.status = "SCORED";

      logs.push({ timestamp: new Date().toISOString(), message: `Detailed Project Input Form submitted by prospect ${lead.fullName}. Calculating AI scores.`, type: "info" });
      logs.push({ timestamp: new Date().toISOString(), message: `AI Scoring Completed: ${qualResult.totalScore}/33. Classification: ${qualResult.badge}.`, type: "transition" });

      const notificationEmail = {
        id: `EM-SCORE-${Date.now()}`,
        from: "arkooprebuildai@gmail.com",
        to: "newleadnotification001@gmail.com",
        subject: `🔥 AI SCORED LEAD: ${lead.fullName} (${qualResult.category})`,
        body: `
          <h3>Technical Specification & Algorithmic Qualification Report</h3>
          <p>Customer <strong>${lead.fullName}</strong> has submitted detailed structural inputs.</p>
          
          <div style="padding:15px; background:#f1f5f9; border-left:5px solid #f59e0b; margin:15px 0;">
            <span style="font-size:18px; font-weight:bold; color:#1e293b;">Overall AI Status: <span style="color:#d97706;">${qualResult.badge}</span> (Score: ${qualResult.totalScore}/33)</span>
          </div>

          <h4>Granular Score Breakdown:</h4>
          <ul>
            ${Object.keys(qualResult.parameters).map(k => `<li><strong>${PARAMETER_METADATA[k].name}:</strong> Score ${qualResult.parameters[k]} - <em>${PARAMETER_METADATA[k][qualResult.parameters[k]]}</em></li>`).join('')}
          </ul>

          <h4 style="color:#10b981; margin-bottom:5px;">Key Strengths:</h4>
          <p>${qualResult.strengths.join(', ') || 'None identified'}</p>

          <h4 style="color:#ef4444; margin-bottom:5px;">Key Risks:</h4>
          <p>${qualResult.risks.join(', ') || 'None identified'}</p>

          <h4 style="color:#f59e0b; margin-bottom:5px;">Recommended Sales Strategy Actions:</h4>
          <ol>
            ${qualResult.recommendedActions.map(a => `<li>${a}</li>`).join('')}
          </ol>
        `,
        timestamp: new Date().toISOString()
      };

      lead.emails.push(notificationEmail);
      logs.push({ timestamp: new Date().toISOString(), message: `LMS Scored Qualification Email routed to newleadnotification001@gmail.com for ${lead.fullName}.`, type: "email" });

      syncLeadsWithLedger();
      sendJsonResponse(res, 200, { success: true, lead });
    } catch (e) {
      sendJsonResponse(res, 400, { success: false, error: e.message });
    }
    return;
  }

  if (reqUrl === '/api/leads/sales-update' && req.method === 'POST') {
    try {
      const { leadId, parameters } = await getJsonBody(req);
      const leadIndex = leads.findIndex(l => l.id === leadId);
      if (leadIndex === -1) {
        sendJsonResponse(res, 404, { success: false, message: "Lead ID not found." });
        return;
      }

      const lead = leads[leadIndex];
      const qualResult = calculateScoreDetails(parameters, lead.fullName);

      lead.formSubmitted = true;
      lead.parameters = qualResult.parameters;
      lead.qualification = qualResult;
      lead.status = "SCORED";

      logs.push({ timestamp: new Date().toISOString(), message: `Sales Rep recorded manual Cold Call update for ${lead.fullName}. Triggering AI scoring engine.`, type: "info" });
      logs.push({ timestamp: new Date().toISOString(), message: `AI Scoring Completed: ${qualResult.totalScore}/33. Classification: ${qualResult.badge}.`, type: "transition" });

      syncLeadsWithLedger();
      sendJsonResponse(res, 200, { success: true, lead });
    } catch (e) {
      sendJsonResponse(res, 400, { success: false, error: e.message });
    }
    return;
  }

  if (reqUrl === '/api/leads/admin-override' && req.method === 'POST') {
    try {
      const { leadId, overrideStatus, overrideCategory } = await getJsonBody(req);
      const leadIndex = leads.findIndex(l => l.id === leadId);
      if (leadIndex === -1) {
        sendJsonResponse(res, 404, { success: false, message: "Lead not found." });
        return;
      }

      const lead = leads[leadIndex];
      if (overrideStatus) {
        lead.status = overrideStatus;
      }
      if (overrideCategory && lead.qualification) {
        lead.qualification.category = overrideCategory;
        lead.qualification.badge = overrideCategory === 'HOT' ? '🔥 HOT' : overrideCategory === 'WARM' ? '🌡️ WARM' : '❄️ COLD';
      }

      logs.push({ timestamp: new Date().toISOString(), message: `🛡️ ADMIN ACTION: Manual status override executed for ${lead.fullName} (Status: ${lead.status}).`, type: "alert" });
      
      syncLeadsWithLedger();
      sendJsonResponse(res, 200, { success: true, lead });
    } catch (e) {
      sendJsonResponse(res, 400, { success: false, error: e.message });
    }
    return;
  }

  if (reqUrl === '/api/system/time-travel' && req.method === 'POST') {
    try {
      const { hours, speed } = await getJsonBody(req);
      if (hours !== undefined) {
        const elapsedMs = Number(hours) * 60 * 60 * 1000;
        leads.forEach(lead => {
          if (!lead.formSubmitted) {
            lead.virtualAgeOffset += elapsedMs;
          }
        });
        logs.push({ timestamp: new Date().toISOString(), message: `⏩ TIME MACHINE: Administrative manual time skip executed! Clock advanced by ${hours} hours.`, type: "alert" });
      }

      if (speed !== undefined) {
        virtualTimeMultiplier = Number(speed);
        logs.push({ timestamp: new Date().toISOString(), message: `⚡ TIME MACHINE: Clock speed multiplier adjusted to ${virtualTimeMultiplier}x.`, type: "info" });
      }

      const stateChanged = updateStateTransitions();
      sendJsonResponse(res, 200, { success: true, stateChanged, systemConfig: { virtualTimeMultiplier, systemVirtualClockOffset } });
    } catch (e) {
      sendJsonResponse(res, 400, { success: false, error: e.message });
    }
    return;
  }

  if (reqUrl === '/api/system/logs' && req.method === 'GET') {
    sendJsonResponse(res, 200, { logs: logs.slice().reverse() });
    return;
  }

  if (reqUrl === '/api/system/reset' && req.method === 'POST') {
    leads = [];
    logs = [];
    virtualTimeMultiplier = 1;
    systemVirtualClockOffset = 0;
    seedData();
    sendJsonResponse(res, 200, { success: true, message: "Simulation database successfully reset." });
    return;
  }

  // ────────────────────────────────────────────────────────
  // STATIC DASHBOARD WEB SERVING
  // ────────────────────────────────────────────────────────
  if (req.method === 'GET') {
    let filePath = path.join(__dirname, reqUrl);
    
    // Default mapping for routing roots
    if (reqUrl === '/' || reqUrl === '/index.html') {
      filePath = path.join(__dirname, 'index.html');
    }

    const extname = path.extname(filePath);
    let contentType = 'text/html';
    
    switch (extname) {
      case '.js':
        contentType = 'application/javascript';
        break;
      case '.css':
        contentType = 'text/css';
        break;
      case '.json':
        contentType = 'application/json';
        break;
      case '.png':
        contentType = 'image/png';
        break;
      case '.jpg':
        contentType = 'image/jpg';
        break;
      case '.ico':
        contentType = 'image/x-icon';
        break;
    }

    fs.readFile(filePath, (error, content) => {
      if (error) {
        if (error.code === 'ENOENT') {
          res.writeHead(404, { 'Content-Type': 'text/html' });
          res.end('<h1>404 File Not Found</h1>', 'utf-8');
        } else {
          res.writeHead(500);
          res.end(`Server Error: ${error.code} ..\n`);
        }
      } else {
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(content, 'utf-8');
      }
    });
    return;
  }

  // Fallback 404
  res.writeHead(404);
  res.end();
});

server.listen(PORT, () => {
  console.log(`\n============================================================`);
  console.log(`🌐 ARKOO LMS PROTOTYPE SERVER RUNNING (ZERO-DEPENDENCY HTTP)`);
  console.log(`   Admin Dashboard: http://localhost:${PORT}/index.html`);
  console.log(`   Sales Dashboard: http://localhost:${PORT}/sales.html`);
  console.log(`   Port           : ${PORT}`);
  console.log(`   Status         : Mock Ingest Webhook Ready (Self-contained)`);
  console.log(`============================================================\n`);
});
