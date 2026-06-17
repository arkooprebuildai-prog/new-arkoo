/**
 * ARKOO PRE-BUILD PVT. LTD. — Lead Management System (LMS)
 * Unified Frontend Controller for Admin & Sales Dashboards
 */

const API_BASE = "http://localhost:3005/api";

// Determine dashboard role based on current filename
const isAdmin = !window.location.pathname.includes('sales.html');

// Global State
let leads = [];
let selectedLeadId = null;
let systemConfig = {};
let activeClockTimers = {}; // Store timer references to prevent overlapping

// ============================================================
// SYSTEM UTILITIES & TEXT WRAPPERS
// ============================================================
const PARAMETER_NAMES = {
  timeline: "Timeline",
  budget: "Budget Status",
  decisionMaker: "Decision-Maker Level",
  landStatus: "Land/Site Status",
  inquiryStage: "Inquiry Stage",
  projectType: "Project Type & Size",
  vendorShortlist: "Vendor Shortlist Status",
  responsiveness: "Responsiveness",
  urgencyDriver: "Urgency Driver",
  relationship: "Relationship & Trust",
  geography: "Geography & Logistics"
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

function formatTime(ms) {
  if (ms <= 0) return "00h : 00m : 00s";
  
  const totalSecs = Math.floor(ms / 1000);
  const hours = Math.floor(totalSecs / 3600);
  const minutes = Math.floor((totalSecs % 3600) / 60);
  const seconds = totalSecs % 60;
  
  return `${String(hours).padStart(2, '0')}h : ${String(minutes).padStart(2, '0')}m : ${String(seconds).padStart(2, '0')}s`;
}

// Copy link utility
function copyToClipboard(text, elementId) {
  navigator.clipboard.writeText(text).then(() => {
    const btn = document.getElementById(elementId);
    const origText = btn.innerHTML;
    btn.innerHTML = "✓ Link Copied!";
    btn.style.borderColor = "#10b981";
    btn.style.color = "#10b981";
    setTimeout(() => {
      btn.innerHTML = origText;
      btn.style.borderColor = "";
      btn.style.color = "";
    }, 2000);
  });
}

// ============================================================
// CORE DATA FETCHERS
// ============================================================
async function fetchLeads(initialLoad = false) {
  // If Sales and not logged in, bypass API calls to maintain absolute session security
  if (!isAdmin && localStorage.getItem('sales_logged_in') !== 'true') {
    return;
  }
  try {
    const response = await fetch(`${API_BASE}/leads`);
    const data = await response.json();
    leads = data.leads;
    systemConfig = data.systemConfig;

    // Seeding clock labels in UI
    const multiplier = systemConfig.virtualTimeMultiplier;
    const speedLabel = multiplier === 1 ? "Real-Time" : `${multiplier}x Speed`;
    
    const timeDisplayEl = document.getElementById(isAdmin ? 'sim-clock-display' : 'sales-clock-display');
    if (timeDisplayEl) {
      const nowStr = new Date().toLocaleTimeString();
      timeDisplayEl.innerHTML = `${nowStr} (${speedLabel})`;
    }

    renderLeadsGrid();
    renderLandingLeadsGrid();
    
    // Auto-select first lead on initial load if none selected
    if (initialLoad && leads.length > 0) {
      selectedLeadId = leads[0].id;
    }
    
    renderLeadInspector();
    
    if (isAdmin) {
      fetchLogs();
    }
  } catch (err) {
    console.error("Error fetching leads from API backend:", err);
  }
}

async function fetchLogs() {
  try {
    const response = await fetch(`${API_BASE}/system/logs`);
    const data = await response.json();
    
    const terminal = document.getElementById('admin-server-terminal');
    if (!terminal) return;

    let terminalHtml = "";
    data.logs.forEach(log => {
      const date = new Date(log.timestamp);
      const timeStr = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`;
      terminalHtml += `
        <div class="terminal-line ${log.type}">
          <span class="timestamp">[${timeStr}]</span> ${log.message}
        </div>
      `;
    });
    
    terminal.innerHTML = terminalHtml;
  } catch (err) {
    console.error("Error syncing system logs:", err);
  }
}

// ============================================================
// COUNTDOWN TICKING LOGIC (Smooth 1s UI update)
// ============================================================
function runLocalCountdownTick() {
  setInterval(() => {
    leads.forEach(lead => {
      if (lead.formSubmitted) return;

      // Deduct 1 second locally based on speed multiplier
      const elapsedMs = 1000 * systemConfig.virtualTimeMultiplier;
      lead.timeRemainingMs = Math.max(0, lead.timeRemainingMs - elapsedMs);

      // Refresh corresponding grid elements
      const timerCell = document.getElementById(`grid-timer-${lead.id}`);
      if (timerCell) {
        timerCell.innerHTML = formatTime(lead.timeRemainingMs);
        
        // Add flashing danger warning if less than 2 virtual hours remaining
        const warningThreshold = 2 * 60 * 60 * 1000;
        if (lead.timeRemainingMs > 0 && lead.timeRemainingMs <= warningThreshold) {
          timerCell.classList.add('warning-alert');
        } else {
          timerCell.classList.remove('warning-alert');
        }
      }

      // Also refresh inspector timers if matches active lead
      if (lead.id === selectedLeadId) {
        const insTimer = document.getElementById('ins-countdown-display');
        if (insTimer) {
          insTimer.innerHTML = formatTime(lead.timeRemainingMs);
          if (lead.timeRemainingMs > 0 && lead.timeRemainingMs <= 2 * 60 * 60 * 1000) {
            insTimer.classList.add('warning-alert');
          } else {
            insTimer.classList.remove('warning-alert');
          }
        }
      }
    });
  }, 1000);
}

// ============================================================
// GRID RENDERING & SELECTION CONTROLLERS
// ============================================================
function renderLeadsGrid() {
  const tbody = document.getElementById(isAdmin ? 'admin-leads-tbody' : 'sales-leads-tbody');
  if (!tbody) return;

  if (leads.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${isAdmin ? 6 : 5}" style="text-align:center; padding:2rem; color:#64748b;">No leads currently registered. Use spawner buttons to capture test templates.</td></tr>`;
    return;
  }

  let rowsHtml = "";
  leads.forEach(lead => {
    const isActive = lead.id === selectedLeadId;
    const activeClass = isActive ? (isAdmin ? 'active-lead' : 'active-lead-sales') : '';
    
    // Status formatting
    let statusClass = "cold";
    let statusText = lead.status;
    
    if (lead.status.includes("HOT")) statusClass = "hot";
    else if (lead.status.includes("WARM")) statusClass = "warm";
    else if (lead.status.includes("COLD")) statusClass = "cold";
    else if (lead.status === "SCORED" && lead.qualification) {
      statusClass = "scored";
      statusText = `AI: ${lead.qualification.badge}`;
    }

    const sourceBadge = `<span class="source-badge">${lead.source}</span>`;
    
    if (isAdmin) {
      // Admin columns: ID | Lead Profile | Source | State | Timer | Score
      const scoreText = lead.qualification ? `<strong style="color:var(--color-scored);">${lead.qualification.totalScore}</strong>/33` : `<span style="color:#64748b;">Awaiting</span>`;
      const timerDisplay = lead.formSubmitted ? `<span style="color:#64748b; font-size:0.75rem;">Form Submitted</span>` : `<span class="countdown-clock" id="grid-timer-${lead.id}">${formatTime(lead.timeRemainingMs)}</span>`;
      
      rowsHtml += `
        <tr class="${activeClass}" onclick="selectLead('${lead.id}')">
          <td style="font-family:var(--font-mono); font-weight:700;">${lead.id}</td>
          <td>
            <div style="font-weight:600; color:#fff;">${lead.fullName}</div>
            <div style="font-size:0.75rem; color:#94a3b8;">${lead.email}</div>
          </td>
          <td>${sourceBadge}</td>
          <td><span class="status-pill ${statusClass}">${statusText}</span></td>
          <td>${timerDisplay}</td>
          <td style="font-family:var(--font-mono); font-size:0.8rem;">${scoreText}</td>
        </tr>
      `;
    } else {
      // Sales columns: Profile | Source | Pipeline Status | Time Remaining | Action btn
      const timerDisplay = lead.formSubmitted ? `<span style="color:#64748b; font-size:0.75rem;">Scored Locked</span>` : `<span class="countdown-clock" id="grid-timer-${lead.id}">${formatTime(lead.timeRemainingMs)}</span>`;
      const actionButton = lead.formSubmitted 
        ? `<button class="btn-industrial" style="padding:0.25rem 0.5rem; font-size:0.7rem;" disabled>Scored</button>`
        : `<button class="btn-industrial sales-primary" style="padding:0.25rem 0.5rem; font-size:0.7rem;" onclick="event.stopPropagation(); openSalesCallDrawer('${lead.id}', '${lead.fullName}')">Log Call</button>`;

      rowsHtml += `
        <tr class="${activeClass}" onclick="selectLead('${lead.id}')">
          <td>
            <div style="font-weight:600; color:#fff;">${lead.fullName}</div>
            <div style="font-size:0.75rem; color:#94a3b8;">${lead.phone}</div>
          </td>
          <td>${sourceBadge}</td>
          <td><span class="status-pill ${statusClass}">${statusText}</span></td>
          <td>${timerDisplay}</td>
          <td>${actionButton}</td>
        </tr>
      `;
    }
  });

  tbody.innerHTML = rowsHtml;
}

function renderLandingLeadsGrid() {
  const tbody = document.getElementById('landing-leads-tbody');
  if (!tbody) return;

  const landingLeads = leads.filter(lead => lead.source === "Landing Page" || lead.source === "Website");

  if (landingLeads.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:2rem; color:#64748b;">No landing page submissions recorded yet.</td></tr>`;
    return;
  }

  let rowsHtml = "";
  landingLeads.forEach(lead => {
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

    const specificationsText = `
      <div style="font-size:0.75rem; color:#94a3b8; line-height:1.4;">
        <div><strong>Type:</strong> ${type}</div>
        <div><strong>Location:</strong> ${location}</div>
        <div><strong>Area:</strong> ${area ? Number(area).toLocaleString() + ' Sq. Ft.' : 'N/A'}</div>
        <div><strong>Budget:</strong> ${budget || 'N/A'}</div>
        <div><strong>Timeline:</strong> ${timeline || 'N/A'}</div>
      </div>
    `;

    const profileText = `
      <div style="font-weight:600; color:#fff;">${lead.fullName}</div>
      <div style="font-size:0.75rem; color:#94a3b8;">📞 ${lead.phone}</div>
      <div style="font-size:0.75rem; color:#94a3b8;">✉️ ${lead.email}</div>
    `;

    const commentsText = `
      <div style="max-width: 250px; font-size: 0.75rem; color:#cbd5e1; word-break: break-word; font-style: italic; white-space: pre-wrap;">
        ${comments ? `"${comments}"` : '<span style="color:#64748b;">None</span>'}
      </div>
    `;

    const dateStr = lead.createdAt ? new Date(lead.createdAt).toLocaleDateString() + ' ' + new Date(lead.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : "N/A";

    rowsHtml += `
      <tr>
        <td>${profileText}</td>
        <td>${specificationsText}</td>
        <td>${commentsText}</td>
        <td style="font-size:0.75rem; color:#94a3b8;">${dateStr}</td>
      </tr>
    `;
  });

  tbody.innerHTML = rowsHtml;
}

function selectLead(leadId) {
  selectedLeadId = leadId;
  renderLeadsGrid();
  renderLandingLeadsGrid();
  renderLeadInspector();
}

// ============================================================
// INSPECTOR DETAIL DRAW PANEL
// ============================================================
function renderLeadInspector() {
  const container = document.getElementById(isAdmin ? 'inspector-content' : 'sales-inspector-content');
  const headerStatus = document.getElementById(isAdmin ? 'inspector-overall-status' : 'sales-inspector-status');
  
  if (!container) return;

  const lead = leads.find(l => l.id === selectedLeadId);
  if (!lead) {
    container.innerHTML = `
      <div style="text-align:center; padding:4rem 1rem; color:#64748b;">
        <p>No lead selected. Choose a grid entry to examine metrics.</p>
      </div>`;
    headerStatus.innerHTML = "Select Profile";
    headerStatus.className = "";
    return;
  }

  // Draw header status indicator
  let headerClass = "cold";
  let headerText = lead.status;
  if (lead.status.includes("HOT")) headerClass = "hot";
  else if (lead.status.includes("WARM")) headerClass = "warm";
  else if (lead.status.includes("COLD")) headerClass = "cold";
  else if (lead.status === "SCORED" && lead.qualification) {
    headerClass = "scored";
    headerText = `AI Classified: ${lead.qualification.badge}`;
  }
  
  headerStatus.innerHTML = `<span class="status-pill ${headerClass}">${headerText}</span>`;

  // Draw Inspector content body based on state (SCORED vs AWAITING FORM)
  if (lead.formSubmitted && lead.qualification) {
    const qual = lead.qualification;
    
    if (isAdmin) {
      // ==================== ADMIN: SCORED VIEW ====================
      container.innerHTML = `
        <div class="inspector-header">
          <div class="inspector-name">${lead.fullName}</div>
          <div class="inspector-meta">
            <span>📞 ${lead.phone}</span>
            <span>✉️ ${lead.email}</span>
          </div>
          <div class="inspector-meta" style="margin-top:0.4rem; padding-top:0.4rem; border-top:1px dashed rgba(148,163,184,0.1);">
            <span><strong>Ingest Source:</strong> ${lead.source}</span>
            <span><strong>Ingest Time:</strong> ${new Date(lead.createdAt).toLocaleTimeString()}</span>
          </div>
        </div>

        <!-- Dynamic Circular Score Gauge -->
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(30,41,59,0.5); padding:1rem; border:1px solid var(--border-slate); border-radius:8px;">
          <div style="display:flex; flex-direction:column;">
            <span style="font-size:0.75rem; color:#94a3b8; font-weight:600; text-transform:uppercase;">Overall Algorithm Score</span>
            <span style="font-family:var(--font-display); font-weight:900; font-size:2rem; color:#fff;">
              <span style="color:var(--color-amber);">${qual.totalScore}</span> <span style="font-size:1rem; color:#64748b;">/ 33</span>
            </span>
          </div>
          
          <div style="display:flex; flex-direction:column; align-items:flex-end;">
            <span style="font-size:0.75rem; color:#94a3b8; font-weight:600; text-transform:uppercase;">Priority Category</span>
            <span class="status-pill scored ${qual.category === 'HOT' ? 'prospect-hot' : qual.category === 'WARM' ? 'prospect-warm' : 'prospect-cold'}" style="font-size:1.1rem; padding:0.4rem 0.8rem; margin-top:0.25rem;">
              ${qual.badge}
            </span>
          </div>
        </div>

        <!-- 11-Parameter Score Grid -->
        <div style="display:flex; flex-direction:column; gap:0.5rem;">
          <h4 class="sim-label">11-Parameter Algorithmic breakdown</h4>
          <div class="parameters-list">
            ${Object.keys(qual.parameters).map(key => {
              const score = qual.parameters[key];
              const scoreClass = score === 3 ? 'param-score-3' : score === 2 ? 'param-score-2' : 'param-score-1';
              const widthPct = score === 3 ? '100%' : score === 2 ? '66%' : '33%';
              const scoreDesc = PARAM_SCORE_DESCS[key][score];
              const isDefaulted = lead.qualification.dataNeeded.includes(PARAMETER_NAMES[key]);
              const defaultAlert = isDefaulted ? `<span style="color:#f59e0b; font-size:0.65rem; margin-left:0.5rem; font-weight:bold;">[⚠️ Data Needed]</span>` : '';

              return `
                <div class="parameter-row">
                  <div class="param-title-row">
                    <span style="color:#ffffff; font-weight:600;">${PARAMETER_NAMES[key]} ${defaultAlert}</span>
                    <span class="score-badge-circle score-${score}">${score}</span>
                  </div>
                  <div class="param-value-desc">${scoreDesc}</div>
                  <div class="param-progress-bg">
                    <div class="param-progress-fill ${scoreClass}" style="width: ${widthPct};"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <!-- Key Strengths, Risks & Data Needed -->
        <div class="eval-block">
          <div class="eval-subcard">
            <span class="eval-subcard-title strengths">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
              Key Strengths (3s)
            </span>
            <div class="eval-tag-list">
              ${qual.strengths.map(s => `<span class="eval-pill strength">${s}</span>`).join('') || '<span style="color:#64748b; font-size:0.75rem;">None identified</span>'}
            </div>
          </div>
          
          <div class="eval-subcard">
            <span class="eval-subcard-title risks">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              Key Risks / Gaps (1s)
            </span>
            <div class="eval-tag-list">
              ${qual.risks.map(r => {
                const isDefaulted = qual.dataNeeded.includes(r);
                const cls = isDefaulted ? 'eval-pill data-needed' : 'eval-pill risk';
                return `<span class="${cls}">${r}</span>`;
              }).join('') || '<span style="color:#64748b; font-size:0.75rem;">None identified</span>'}
            </div>
          </div>
        </div>

        <!-- Dynamic Recommended Action Checklist -->
        <div class="eval-subcard" style="background:rgba(30,41,59,0.3);">
          <span class="sim-label" style="margin-bottom:0.5rem; display:block;">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 11 12 14 22 4"></polyline><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>
            Recommended Sales Strategy Actions
          </span>
          <ol class="actions-list">
            ${qual.recommendedActions.map(a => `<li>${a}</li>`).join('')}
          </ol>
        </div>

        <!-- Admin Override Widget -->
        <div style="border-top:1px solid var(--border-slate); padding-top:1rem; display:flex; flex-direction:column; gap:0.5rem;">
          <span class="sim-label" style="color:#ef4444;">🛡️ Administrative Lead Override</span>
          <div class="sim-control-row" style="justify-content:space-between;">
            <div style="display:flex; align-items:center; gap:0.5rem;">
              <span style="font-size:0.75rem; color:#94a3b8;">Manual State Override:</span>
              <select id="select-admin-override-status" class="form-input-industrial" style="width:140px; padding:0.25rem; font-size:0.75rem;">
                <option value="">-- No Override --</option>
                <option value="HOT LEAD (Awaiting Inputs)" ${lead.status.includes('HOT') ? 'selected' : ''}>Awaiting Inputs</option>
                <option value="WARM LEAD" ${lead.status === 'WARM LEAD' ? 'selected' : ''}>Warm Lead</option>
                <option value="COLD LEAD" ${lead.status === 'COLD LEAD' ? 'selected' : ''}>Cold Lead</option>
              </select>
            </div>
            
            <button class="btn-industrial danger" style="padding:0.35rem 0.75rem;" onclick="executeAdminOverrideStatus('${lead.id}')">
              Apply Override
            </button>
          </div>
        </div>
      `;
    } else {
      // ==================== SALES: SCORED VIEW ====================
      container.innerHTML = `
        <div class="inspector-header" style="border-color:rgba(6, 182, 212, 0.2);">
          <div class="inspector-name">${lead.fullName}</div>
          <div class="inspector-meta">
            <span>📞 ${lead.phone}</span>
            <span>✉️ ${lead.email}</span>
          </div>
          <div class="inspector-meta" style="margin-top:0.4rem; padding-top:0.4rem; border-top:1px dashed rgba(148,163,184,0.1);">
            <span><strong>Ingest Source:</strong> ${lead.source}</span>
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(30,41,59,0.5); padding:1.25rem; border:1px solid rgba(6, 182, 212, 0.2); border-radius:8px;">
          <div>
            <span style="font-size:0.75rem; color:#94a3b8; font-weight:600; text-transform:uppercase;">AI Lead Qualification Status</span>
            <div style="font-family:var(--font-display); font-weight:900; font-size:1.6rem; color:#fff; margin-top:0.25rem; display:flex; align-items:center; gap:0.5rem;">
              <span class="status-pill scored ${qual.category === 'HOT' ? 'prospect-hot' : qual.category === 'WARM' ? 'prospect-warm' : 'prospect-cold'}" style="font-size:1.25rem; padding:0.4rem 0.9rem;">
                ${qual.badge}
              </span>
            </div>
          </div>
          
          <div style="text-align:right;">
            <span style="font-size:0.75rem; color:#94a3b8; display:block;">Evaluation System</span>
            <strong style="color:#06b6d4; font-size:0.9rem;">11-Parameter AI Evaluated</strong>
          </div>
        </div>

        <!-- Strategy Checklist -->
        <div class="eval-subcard" style="border-color:rgba(6, 182, 212, 0.15);">
          <span class="sim-label" style="color:#06b6d4; margin-bottom:0.5rem; display:block;">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 11 12 14 22 4"></polyline><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>
            Assigned Sales Strategy Actions
          </span>
          <ol class="actions-list">
            ${qual.recommendedActions.map(a => `<li>${a}</li>`).join('')}
          </ol>
        </div>

        <div style="background:rgba(30,41,59,0.3); padding:0.85rem; border-radius:8px; border:1px solid var(--border-slate); font-size:0.75rem; color:#94a3b8; text-align:center;">
          🔒 Detailed scorecard locked. Contact administrator to modify parameter calculations.
        </div>
      `;
    }

  } else {
    // ==================== RAW LEAD AWAITING INPUTS VIEW ====================
    const secureFormLink = `http://localhost:3005/index.html?leadId=${lead.id}&fill=true`;
    
    if (isAdmin) {
      // ==================== ADMIN: AWAITING FORM VIEW ====================
      container.innerHTML = `
        <div class="inspector-header">
          <div class="inspector-name">${lead.fullName}</div>
          <div class="inspector-meta">
            <span>📞 ${lead.phone}</span>
            <span>✉️ ${lead.email}</span>
          </div>
        </div>

        <!-- Warning block -->
        <div style="background:rgba(239, 68, 68, 0.08); border:1px solid rgba(239, 68, 68, 0.3); border-radius:8px; padding:1.25rem; text-align:center; display:flex; flex-direction:column; gap:0.75rem; align-items:center;">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
          <div style="font-weight:700; color:#fff; font-size:0.95rem;">Pending Technical Input Specification</div>
          <p style="font-size:0.8rem; color:#94a3b8; line-height:1.4;">
            This raw lead has been registered, but its algorithmic scoring is bypassed. Status is locked under the active grace timer to ensure immediate response velocity.
          </p>
        </div>

        <!-- Countdown timer panel -->
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(30,41,59,0.5); padding:1rem; border:1px solid var(--border-slate); border-radius:8px;">
          <div>
            <span style="font-size:0.72rem; color:#94a3b8; display:block; text-transform:uppercase; font-weight:600;">Active State Trigger</span>
            <span style="font-size:0.9rem; font-weight:700; color:#fff;">${lead.timerLabel}</span>
          </div>
          <span class="countdown-clock" id="ins-countdown-display" style="font-size:1.1rem; padding:0.4rem 0.8rem;">${formatTime(lead.timeRemainingMs)}</span>
        </div>

        <!-- Ingested details -->
        <div class="eval-subcard">
          <span class="sim-label" style="margin-bottom:0.35rem; display:block;">Captured Requirements</span>
          <p style="font-size:0.82rem; font-style:italic; color:#cbd5e1; background:rgba(15,23,42,0.4); padding:0.75rem; border-radius:6px;">
            "${lead.requirements}"
          </p>
        </div>

        <!-- Actions -->
        <div class="sim-controller" style="border-color:rgba(148,163,184,0.15); display:flex; flex-direction:column; gap:0.75rem;">
          <span class="sim-label">Prospect Ingestion Actions</span>
          
          <button class="btn-industrial" id="btn-copy-link" style="width: 100%; justify-content:center; gap:0.5rem;" onclick="copyToClipboard('${secureFormLink}', 'btn-copy-link')">
            🔗 Copy Secure Form Link
          </button>
          
          <button class="btn-industrial primary" style="width: 100%; justify-content:center; gap:0.5rem;" onclick="simulateProspectOpenForm('${lead.id}', '${lead.fullName}')">
            ⚡ Open Technical Form (Simulate Prospect)
          </button>
        </div>
      `;
    } else {
      // ==================== SALES: AWAITING FORM VIEW ====================
      container.innerHTML = `
        <div class="inspector-header" style="border-color:rgba(6, 182, 212, 0.2);">
          <div class="inspector-name">${lead.fullName}</div>
          <div class="inspector-meta">
            <span>📞 ${lead.phone}</span>
            <span>✉️ ${lead.email}</span>
          </div>
        </div>

        <!-- Warning block -->
        <div style="background:rgba(245, 158, 11, 0.08); border:1px solid rgba(245, 158, 11, 0.25); border-radius:8px; padding:1.25rem; text-align:center; display:flex; flex-direction:column; gap:0.5rem; align-items:center;">
          <div style="font-weight:700; color:#fbbf24; font-size:0.95rem; display:flex; align-items:center; gap:0.4rem;">
            ⚠️ Grace Period Active: Locked HOT Status
          </div>
          <p style="font-size:0.8rem; color:#94a3b8; line-height:1.4;">
            This prospect has been sent an automated email link to fill in their technical project data. Call them immediately to capture their inputs before the grace timer lapses!
          </p>
        </div>

        <!-- Countdown timer panel -->
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(30,41,59,0.5); padding:1rem; border:1px solid var(--border-slate); border-radius:8px;">
          <div>
            <span style="font-size:0.72rem; color:#94a3b8; display:block; text-transform:uppercase; font-weight:600;">Time Remaining Before State Downgrade</span>
            <span style="font-size:0.9rem; font-weight:700; color:#fff;">${lead.timerLabel}</span>
          </div>
          <span class="countdown-clock" id="ins-countdown-display" style="font-size:1.1rem; padding:0.4rem 0.8rem;">${formatTime(lead.timeRemainingMs)}</span>
        </div>

        <!-- Ingested details -->
        <div class="eval-subcard">
          <span class="sim-label" style="color:#06b6d4; margin-bottom:0.35rem; display:block;">Lead Requirements</span>
          <p style="font-size:0.82rem; font-style:italic; color:#cbd5e1; background:rgba(15,23,42,0.4); padding:0.75rem; border-radius:6px;">
            "${lead.requirements}"
          </p>
        </div>

        <!-- Sales Outreach Ingestion Action Form trigger -->
        <button class="btn-industrial sales-primary" style="width: 100%; justify-content:center; gap:0.5rem; padding:0.75rem; font-size:0.85rem;" onclick="openSalesCallDrawer('${lead.id}', '${lead.fullName}')">
          📝 Log Direct Cold Call Updates
        </button>
      `;
    }
  }

  // Populate Email Logs Terminal (Admin Dashboard only)
  if (isAdmin) {
    renderLeadEmailTabs(lead);
  }
}

// ============================================================
// OUTBOUND EMAIL INBOX ROUTING LOGS PREVIEWER (Admin Only)
// ============================================================
let activeEmailIndex = 0;

function renderLeadEmailTabs(lead) {
  const tabsContainer = document.getElementById('email-tabs-list');
  const previewPane = document.getElementById('email-preview-pane-content');
  if (!tabsContainer || !previewPane) return;

  if (!lead.emails || lead.emails.length === 0) {
    tabsContainer.innerHTML = `<div class="email-tab active">No Emails Logged</div>`;
    previewPane.innerHTML = `
      <div class="email-meta-pane">
        <div class="email-meta-line"><strong>Subject:</strong> Select a lead to inspect SMTP mail logs</div>
      </div>
      <div class="email-body-preview" style="background:#f8fafc; color:#64748b; font-style:italic;">
        No emails have been dispatched for this lead yet.
      </div>
    `;
    return;
  }

  // Render Tabs
  let tabsHtml = "";
  lead.emails.forEach((email, index) => {
    const isActive = index === activeEmailIndex;
    const activeClass = isActive ? "active" : "";
    // Shorten subject for tab
    const shortSub = email.subject.length > 25 ? email.subject.substring(0, 25) + "..." : email.subject;
    tabsHtml += `
      <div class="email-tab ${activeClass}" onclick="selectEmailTab(${index})">
        ${index + 1}. ${shortSub}
      </div>
    `;
  });
  tabsContainer.innerHTML = tabsHtml;

  // Render Active Email Body
  const activeEmail = lead.emails[activeEmailIndex] || lead.emails[0];
  if (activeEmail) {
    previewPane.innerHTML = `
      <div class="email-meta-pane">
        <div class="email-meta-line"><strong>From:</strong> &lt;${activeEmail.from}&gt;</div>
        <div class="email-meta-line"><strong>To:</strong> &lt;${activeEmail.to}&gt;</div>
        <div class="email-meta-line"><strong>Date:</strong> ${new Date(activeEmail.timestamp).toLocaleString()}</div>
        <div class="email-meta-line"><strong>Subject:</strong> <span style="color:var(--color-amber); font-weight:bold;">${activeEmail.subject}</span></div>
      </div>
      <div class="email-body-preview">
        ${activeEmail.body}
      </div>
    `;
  }
}

function selectEmailTab(index) {
  activeEmailIndex = index;
  const lead = leads.find(l => l.id === selectedLeadId);
  if (lead) {
    renderLeadEmailTabs(lead);
  }
}

// ============================================================
// MODALS / DRAWERS LOGIC
// ============================================================

// 1. Prospect Input Form modal
function simulateProspectOpenForm(leadId, name) {
  document.getElementById('prospect-form-lead-id').value = leadId;
  document.getElementById('prospect-form-lead-name').innerHTML = name;
  document.getElementById('prospect-form-overlay').classList.add('open');
  document.getElementById('prospect-form-drawer').classList.add('open');
}

function closeProspectForm() {
  document.getElementById('prospect-form-overlay').classList.remove('open');
  document.getElementById('prospect-form-drawer').classList.remove('open');
  document.getElementById('prospect-technical-form').reset();
}

// 2. Sales Call update Form drawer
function openSalesCallDrawer(leadId, name) {
  document.getElementById('sales-form-lead-id').value = leadId;
  document.getElementById('sales-form-lead-name').innerHTML = name;
  document.getElementById('sales-call-overlay').classList.add('open');
  document.getElementById('sales-call-drawer').classList.add('open');
}

function closeSalesCallDrawer() {
  document.getElementById('sales-call-overlay').classList.remove('open');
  document.getElementById('sales-call-drawer').classList.remove('open');
  document.getElementById('sales-call-update-form').reset();
}

// ============================================================
// API ACTION TRIGGERS & FORM SUBMITTERS
// ============================================================

// A. RAW WEBHOOK EMULATION
async function triggerWebhookIngestion(source, name, phone, email, requirements) {
  try {
    const payload = { leadSource: source, fullName: name, phoneNumber: phone, emailAddress: email, requirements };
    const response = await fetch(`${API_BASE}/leads/ingest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    if (data.success) {
      selectedLeadId = data.lead.id; // Auto-select the newly spawned lead
      activeEmailIndex = 0; // Reset active email tab to the first email
      fetchLeads();
    }
  } catch (err) {
    console.error("Webhook spawner failed:", err);
  }
}

// B. TIME TRAVEL SKIPS
async function executeTimeTravel(hours) {
  try {
    const response = await fetch(`${API_BASE}/system/time-travel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hours })
    });
    const data = await response.json();
    if (data.success) {
      fetchLeads();
    }
  } catch (err) {
    console.error("Time travel request failed:", err);
  }
}

// C. CLOCK SPEED ADJUSTMENTS
async function adjustClockSpeed(speed) {
  try {
    const response = await fetch(`${API_BASE}/system/time-travel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ speed })
    });
    const data = await response.json();
    if (data.success) {
      fetchLeads();
    }
  } catch (err) {
    console.error("Clock speed adjustment failed:", err);
  }
}

// D. ADMIN LEAD OVERWRITE
async function executeAdminOverrideStatus(leadId) {
  const select = document.getElementById('select-admin-override-status');
  if (!select) return;
  const status = select.value;
  if (!status) return;

  try {
    const response = await fetch(`${API_BASE}/leads/admin-override`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadId, overrideStatus: status })
    });
    const data = await response.json();
    if (data.success) {
      fetchLeads();
    }
  } catch (err) {
    console.error("Admin override status failed:", err);
  }
}

// ============================================================
// DOM EVENT BINDINGS
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  // Check sales login on startup
  if (!isAdmin) {
    const isSalesLoggedIn = localStorage.getItem('sales_logged_in') === 'true';
    const loginOverlay = document.getElementById('sales-login-overlay');
    if (isSalesLoggedIn) {
      if (loginOverlay) loginOverlay.style.display = 'none';
      fetchLeads(true);
    } else {
      if (loginOverlay) loginOverlay.style.display = 'flex';
    }
  } else {
    // Admin goes directly
    fetchLeads(true);
  }
  
  // Set up polling (Fetch fresh states every 3 seconds)
  setInterval(() => {
    fetchLeads();
  }, 3000);

  // Set up countdown ticks locally
  runLocalCountdownTick();

  // A. Admin Button Listeners
  if (isAdmin) {
    // Webhook simulators
    const rnd = () => Math.floor(Math.random() * 90000 + 10000);
    
    document.getElementById('btn-ingest-ig')?.addEventListener('click', () => {
      triggerWebhookIngestion(
        "Instagram",
        `Sneha Kulkarni ${rnd()}`,
        `+91 98654${rnd()}`,
        `sneha.kulkarni.${rnd()}@hotmail.com`,
        "Saw your reel about industrial sheds! Need a 5,000 sqft factory shed in Pune Chakan ASAP. Budget is around 45 Lakhs."
      );
    });

    document.getElementById('btn-ingest-web')?.addEventListener('click', () => {
      triggerWebhookIngestion(
        "Website",
        `Ramesh Agarwal ${rnd()}`,
        `+91 90123${rnd()}`,
        `ramesh.agarwal.${rnd()}@gmail.com`,
        "Looking to construct a 20,000 sqft PEB warehouse in Navi Mumbai. Budget around 1 Crore. Want to start within 2 months."
      );
    });

    document.getElementById('btn-ingest-li')?.addEventListener('click', () => {
      triggerWebhookIngestion(
        "LinkedIn",
        `Vikram Nair ${rnd()}`,
        `+91 88001${rnd()}`,
        `vikram.nair.${rnd()}@tata.com`,
        "Interested in PEB solutions for a new logistics park near Nagpur. Approx 50,000 sqft industrial complex. Timeline: 6 months. Budget: 4 Crores."
      );
    });

    // Export Landing Page leads to Excel
    document.getElementById('btn-export-excel')?.addEventListener('click', () => {
      window.open(`${API_BASE}/leads/export-excel`, '_blank');
    });

    // Time Skips
    document.getElementById('btn-time-1h')?.addEventListener('click', () => executeTimeTravel(1));
    document.getElementById('btn-time-12h')?.addEventListener('click', () => executeTimeTravel(12));
    document.getElementById('btn-time-24h')?.addEventListener('click', () => executeTimeTravel(24));

    // Clock Speed
    document.getElementById('select-clock-speed')?.addEventListener('change', (e) => {
      adjustClockSpeed(Number(e.target.value));
    });

    // System Reset
    document.getElementById('btn-system-reset')?.addEventListener('click', async () => {
      if (confirm("Are you sure you want to clear the entire lead database and reset time simulation?")) {
        try {
          const res = await fetch(`${API_BASE}/system/reset`, { method: "POST" });
          const data = await res.json();
          if (data.success) {
            selectedLeadId = "ARK-LD-001";
            activeEmailIndex = 0;
            fetchLeads();
          }
        } catch (err) {
          console.error("System reset failed:", err);
        }
      }
    });

    // Modal Close
    document.getElementById('btn-close-prospect-form')?.addEventListener('click', closeProspectForm);

    // Prospect Form Submission
    document.getElementById('prospect-technical-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target;
      const leadId = form.querySelector('#prospect-form-lead-id').value;
      
      const parameters = {
        timeline: Number(form.timeline.value),
        budget: Number(form.budget.value),
        decisionMaker: Number(form.decisionMaker.value),
        landStatus: Number(form.landStatus.value),
        inquiryStage: Number(form.inquiryStage.value),
        projectType: Number(form.projectType.value),
        vendorShortlist: Number(form.vendorShortlist.value),
        responsiveness: Number(form.responsiveness.value),
        urgencyDriver: Number(form.urgencyDriver.value),
        relationship: Number(form.relationship.value),
        geography: Number(form.geography.value)
      };

      try {
        const response = await fetch(`${API_BASE}/leads/submit-form`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ leadId, parameters })
        });
        const data = await response.json();
        if (data.success) {
          closeProspectForm();
          fetchLeads();
        }
      } catch (err) {
        console.error("Prospect technical form submission failed:", err);
      }
    });
  }

  // B. Sales Dashboard Button Listeners
  if (!isAdmin) {
    // Sales Login Form Handler
    document.getElementById('sales-login-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value.trim();
      const password = document.getElementById('login-password').value;
      const errorBanner = document.getElementById('login-error-banner');

      if (email === "newleadnotification001@gmail.com" && password === "newlead12345678") {
        localStorage.setItem('sales_logged_in', 'true');
        document.getElementById('sales-login-overlay').style.display = 'none';
        errorBanner.style.display = 'none';
        fetchLeads(true); // reload data
      } else {
        errorBanner.style.display = 'block';
        document.getElementById('login-password').value = "";
      }
    });

    // Sales Logout Handler
    document.getElementById('btn-sales-logout')?.addEventListener('click', () => {
      localStorage.removeItem('sales_logged_in');
      const loginOverlay = document.getElementById('sales-login-overlay');
      if (loginOverlay) loginOverlay.style.display = 'flex';
      document.getElementById('sales-login-form')?.reset();
      const errBanner = document.getElementById('login-error-banner');
      if (errBanner) errBanner.style.display = 'none';
    });

    // Drawer overlay closing
    document.getElementById('btn-close-sales-call')?.addEventListener('click', closeSalesCallDrawer);
    
    // Sales Call update submission
    document.getElementById('sales-call-update-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target;
      const leadId = form.querySelector('#sales-form-lead-id').value;
      
      const parameters = {
        timeline: Number(form.timeline.value),
        budget: Number(form.budget.value),
        decisionMaker: Number(form.decisionMaker.value),
        landStatus: Number(form.landStatus.value),
        inquiryStage: Number(form.inquiryStage.value),
        projectType: Number(form.projectType.value),
        vendorShortlist: Number(form.vendorShortlist.value),
        responsiveness: Number(form.responsiveness.value),
        urgencyDriver: Number(form.urgencyDriver.value),
        relationship: Number(form.relationship.value),
        geography: Number(form.geography.value)
      };

      try {
        const response = await fetch(`${API_BASE}/leads/sales-update`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ leadId, parameters })
        });
        const data = await response.json();
        if (data.success) {
          closeSalesCallDrawer();
          fetchLeads();
        }
      } catch (err) {
        console.error("Sales cold call log update failed:", err);
      }
    });
  }
});
