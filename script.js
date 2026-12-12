// ════════════════════════════════════════════════════════
// STATE — single source of truth for loaded data
// ════════════════════════════════════════════════════════
let currentData = [];        // persists across theme toggles and navigation
let isDark = false;
let currentSection = 'overview';  // tracks the active section panel
let isSampleData = true;          // true when showing synthetic sample data

// ════════════════════════════════════════════════════════
// THEME
// ════════════════════════════════════════════════════════
function toggleTheme() {
  isDark = !isDark;
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  document.getElementById('themeToggle').textContent = isDark ? '☀️' : '🌙';
  // BUG FIX: re-render using the already-loaded currentData, not fresh random data
  if (currentData.length > 0) {
    const scoring = scoreData(currentData);
    buildAllCharts(currentData, scoring);
  }
}

function getCSSVar(v) {
  return getComputedStyle(document.documentElement).getPropertyValue(v).trim();
}

// ════════════════════════════════════════════════════════
// SIDEBAR / NAVIGATION — section-switching SPA
// ════════════════════════════════════════════════════════
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

/**
 * Navigate to a section panel.
 * el — the clicked <a> nav-item element with data-section attribute.
 */
function navigate(el) {
  const sectionId = el.getAttribute('data-section');
  if (!sectionId) return;
  showSection(sectionId);
  if (window.innerWidth <= 820) document.getElementById('sidebar').classList.remove('open');
}

/**
 * Activate the section panel matching sectionId,
 * hide all others, and update nav active state.
 */
function showSection(sectionId) {
  // Update panels
  document.querySelectorAll('.section-panel').forEach(p => p.classList.remove('active'));
  const panel = document.getElementById('section-' + sectionId);
  if (panel) {
    panel.classList.add('active');
    // Scroll main content back to top when switching sections
    const mainEl = document.querySelector('.main-wrap');
    if (mainEl) mainEl.scrollTop = 0;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // Update nav active state
  document.querySelectorAll('.nav-item[data-section]').forEach(n => {
    n.classList.toggle('active', n.getAttribute('data-section') === sectionId);
  });

  currentSection = sectionId;

  // Charts in sections that were hidden when first built may need a resize
  // trigger so Chart.js recomputes their canvas dimensions.
  if (currentData.length > 0) {
    requestAnimationFrame(() => {
      Object.values(charts).forEach(c => { try { c.resize(); } catch(e) {} });
    });
  }
}

// ════════════════════════════════════════════════════════
// MODAL
// ════════════════════════════════════════════════════════
function openModal() { document.getElementById('modalOverlay').classList.add('open'); }
function closeModal() { document.getElementById('modalOverlay').classList.remove('open'); }
function closeModalOutside(e) { if (e.target === document.getElementById('modalOverlay')) closeModal(); }

function handleDrag(e, over) {
  e.preventDefault();
  document.getElementById('dropZone').classList.toggle('drag', over);
}
function handleDrop(e) {
  e.preventDefault();
  document.getElementById('dropZone').classList.remove('drag');
  const file = e.dataTransfer.files[0];
  if (file) processFile(file);
}
function handleFile(e) {
  const file = e.target.files[0];
  if (file) processFile(file);
}

function processFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      let data;
      if (ext === 'json') {
        data = JSON.parse(ev.target.result);
        if (!Array.isArray(data)) data = [data];
      } else {
        const parsed = Papa.parse(ev.target.result, { header: true, skipEmptyLines: true });
        data = parsed.data;
      }
      isSampleData = false;
      setDataBadge('Imported Data');
      updateDashboard(data);
      closeModal();
      showToast('✅ Data imported — ' + data.length + ' responses loaded');
    } catch(err) {
      showToast('❌ Error parsing file: ' + err.message);
    }
  };
  reader.readAsText(file);
}

// ════════════════════════════════════════════════════════
// DATA BADGE
// ════════════════════════════════════════════════════════
function setDataBadge(text) {
  const el = document.getElementById('dataBadge');
  if (!el) return;
  el.textContent = text;
  // Update badge class to match data state
  if (text === 'Sample Data') {
    el.className = 'header-badge sample';
  } else {
    el.className = 'header-badge imported';
  }
}

// ════════════════════════════════════════════════════════
// TOAST
// ════════════════════════════════════════════════════════
function showToast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

// ════════════════════════════════════════════════════════
// CSV EXPORT
// ════════════════════════════════════════════════════════
function exportCSV() {
  if (!currentData || currentData.length === 0) {
    showToast('⚠️ No data available to export. Load sample data or import a file first.');
    return;
  }

  // Gather all column headers from the data
  const allKeys = [...new Set(currentData.flatMap(row => Object.keys(row)))];

  // Build CSV content
  const escape = val => {
    const str = (val === null || val === undefined) ? '' : String(val);
    // Wrap in quotes if contains comma, newline, or double-quote
    return /[",\n\r]/.test(str) ? '"' + str.replace(/"/g, '""') + '"' : str;
  };

  const header = allKeys.map(escape).join(',');
  const rows = currentData.map(row =>
    allKeys.map(k => escape(row[k] ?? '')).join(',')
  );
  const csvContent = [header, ...rows].join('\r\n');

  // Trigger download
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const timestamp = new Date().toISOString().slice(0,10);
  link.href = url;
  link.download = `auditshield_export_${timestamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  showToast('⬇️ CSV exported — ' + currentData.length + ' rows, ' + allKeys.length + ' columns');
}

// ════════════════════════════════════════════════════════
// SAMPLE DATA GENERATOR
// ════════════════════════════════════════════════════════
function generateSampleData() {
  const templates = [
    // Governance
    { key: 'IT_policy_documented',        section: 'Governance',      label: 'IT Policy Documented' },
    { key: 'compliance_framework_adopted',section: 'Governance',      label: 'Compliance Framework Adopted' },
    { key: 'security_training_provided',  section: 'Governance',      label: 'Security Training Provided' },
    { key: 'vendor_risk_management',      section: 'Governance',      label: 'Vendor Risk Management' },
    // Infrastructure
    { key: 'cloud_services_used',         section: 'Infrastructure',  label: 'Cloud Services Used' },
    { key: 'disaster_recovery_plan',      section: 'Infrastructure',  label: 'Disaster Recovery Plan' },
    { key: 'patch_management_process',    section: 'Infrastructure',  label: 'Patch Management Process' },
    { key: 'network_segmentation',        section: 'Infrastructure',  label: 'Network Segmentation' },
    // Data Security
    { key: 'data_encrypted_at_rest',      section: 'DataSecurity',    label: 'Data Encrypted at Rest' },
    { key: 'data_encrypted_in_transit',   section: 'DataSecurity',    label: 'Data Encrypted in Transit' },
    { key: 'backup_tested_regularly',     section: 'DataSecurity',    label: 'Backup Tested Regularly' },
    { key: 'dlp_solution_deployed',       section: 'DataSecurity',    label: 'DLP Solution Deployed' },
    // Access Control
    { key: 'mfa_enforced',                section: 'AccessControl',   label: 'MFA Enforced' },
    { key: 'pam_solution_in_use',         section: 'AccessControl',   label: 'PAM Solution in Use' },
    { key: 'least_privilege_principle',   section: 'AccessControl',   label: 'Least Privilege Applied' },
    { key: 'access_reviews_conducted',    section: 'AccessControl',   label: 'Access Reviews Conducted' },
    // Monitoring
    { key: 'siem_deployed',               section: 'Monitoring',      label: 'SIEM Deployed' },
    { key: 'incident_response_plan',      section: 'Monitoring',      label: 'Incident Response Plan' },
    { key: 'log_monitoring_active',       section: 'Monitoring',      label: 'Log Monitoring Active' },
    { key: 'vulnerability_scans_run',     section: 'Monitoring',      label: 'Vulnerability Scans Run' },
    // Analytics
    { key: 'bi_tools_used',               section: 'Analytics',       label: 'BI Tools Used' },
    { key: 'dashboard_access_controlled', section: 'Analytics',       label: 'Dashboard Access Controlled' },
    { key: 'data_governance_policy',      section: 'Analytics',       label: 'Data Governance Policy' },
    { key: 'audit_logs_reviewed',         section: 'Analytics',       label: 'Audit Logs Reviewed' },
  ];

  // Weighted probabilities per section (simulating realistic org posture)
  const weights = {
    Governance:     [.75,.70,.60,.50],
    Infrastructure: [.85,.55,.65,.70],
    DataSecurity:   [.60,.70,.55,.35],
    AccessControl:  [.55,.45,.65,.60],
    Monitoring:     [.50,.65,.60,.55],
    Analytics:      [.70,.65,.55,.60],
  };

  const risks = [
    'Phishing / Social Engineering', 'Ransomware Attack', 'Insider Threat',
    'Unpatched Vulnerabilities', 'Weak Access Controls', 'Data Breach / Leakage',
    'Shadow IT', 'Third-party / Vendor Risk', 'Business Email Compromise', 'Cloud Misconfiguration'
  ];

  const rows = [];
  const n = 42; // 42 respondents
  for (let i = 0; i < n; i++) {
    const row = { respondent_id: i + 1, department: ['IT','Finance','Operations','Billing','Procurement'][i % 5] };
    let wi = { Governance:0, Infrastructure:0, DataSecurity:0, AccessControl:0, Monitoring:0, Analytics:0 };
    templates.forEach(t => {
      const idx = wi[t.section]++;
      const prob = (weights[t.section] || [.5,.5,.5,.5])[idx] || .5;
      row[t.key] = Math.random() < prob ? 'Yes' : 'No';
    });
    // Add 2-4 risks per respondent
    const numRisks = 2 + Math.floor(Math.random() * 3);
    const shuffled = [...risks].sort(() => Math.random() - .5).slice(0, numRisks);
    row['identified_risks'] = shuffled.join('; ');
    rows.push(row);
  }
  return rows;
}

// ════════════════════════════════════════════════════════
// CHART REGISTRY
// ════════════════════════════════════════════════════════
const charts = {};

function destroyChart(id) {
  if (charts[id]) { charts[id].destroy(); delete charts[id]; }
}

function makeChart(id, cfg) {
  destroyChart(id);
  const ctx = document.getElementById(id);
  if (!ctx) return;
  charts[id] = new Chart(ctx, cfg);
  return charts[id];
}

// ════════════════════════════════════════════════════════
// COLOR PALETTE — graphite monochrome + semantic accents only
// ════════════════════════════════════════════════════════
const PALETTE = {
  // Semantic — used only where status meaning is required
  red:    isDark ? '#F87171' : '#B91C1C',   // critical
  amber:  isDark ? '#FB923C' : '#C2410C',   // high
  yellow: isDark ? '#FBBF24' : '#A16207',   // medium
  green:  isDark ? '#4ADE80' : '#15803D',   // low / pass

  // Graphite scale — primary chart palette
  g900:  '#18181B',
  g700:  '#3F3F46',
  g500:  '#71717A',
  g400:  '#A1A1AA',
  g300:  '#D4D4D8',
  g200:  '#E4E4E7',

  // Accent pair for variety
  slate:  '#64748B',
  stone:  '#78716C',
};

// Chart series colors: graphite + semantic in that order
const CHART_COLORS = [
  PALETTE.g700, PALETTE.g500, PALETTE.slate, PALETTE.stone,
  PALETTE.g400, PALETTE.g300, PALETTE.g200, PALETTE.g900
];

function alphaColor(hex, a) {
  const r = parseInt(hex.slice(1,3),16);
  const g = parseInt(hex.slice(3,5),16);
  const b = parseInt(hex.slice(5,7),16);
  return `rgba(${r},${g},${b},${a})`;
}

function chartDefaults() {
  // Match graphite CSS design tokens
  const textColor  = isDark ? '#71717A' : '#A1A1AA';
  const gridColor  = isDark ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.04)';
  const tickColor  = isDark ? '#52525B' : '#A1A1AA';
  return { textColor, gridColor, tickColor };
}

// Resolve palette.red/amber/green at render time (isDark may change)
function semanticColor(key) {
  const map = {
    red:    isDark ? '#F87171' : '#B91C1C',
    amber:  isDark ? '#FB923C' : '#C2410C',
    yellow: isDark ? '#FBBF24' : '#A16207',
    green:  isDark ? '#4ADE80' : '#15803D',
  };
  return map[key] || PALETTE.g500;
}

// ════════════════════════════════════════════════════════
// SCORING LOGIC
// ════════════════════════════════════════════════════════
const SECTION_KEYS = {
  'Governance':      ['IT_policy_documented','compliance_framework_adopted','security_training_provided','vendor_risk_management'],
  'Infrastructure':  ['cloud_services_used','disaster_recovery_plan','patch_management_process','network_segmentation'],
  'DataSecurity':    ['data_encrypted_at_rest','data_encrypted_in_transit','backup_tested_regularly','dlp_solution_deployed'],
  'AccessControl':   ['mfa_enforced','pam_solution_in_use','least_privilege_principle','access_reviews_conducted'],
  'Monitoring':      ['siem_deployed','incident_response_plan','log_monitoring_active','vulnerability_scans_run'],
  'Analytics':       ['bi_tools_used','dashboard_access_controlled','data_governance_policy','audit_logs_reviewed'],
};

const SECTION_LABELS = {
  Governance:     'Governance & Compliance',
  Infrastructure: 'IT Infrastructure & Cloud',
  DataSecurity:   'Data Security & Protection',
  AccessControl:  'Access Control & Identity',
  Monitoring:     'Monitoring & Incidents',
  Analytics:      'Analytics & Governance',
};

function scoreData(data) {
  const scores = {};
  let totalYes = 0, totalNo = 0;

  Object.entries(SECTION_KEYS).forEach(([section, keys]) => {
    let yes = 0, no = 0;
    keys.forEach(k => {
      data.forEach(row => {
        const v = (row[k] || '').trim().toLowerCase();
        if (v === 'yes') yes++;
        else if (v === 'no') no++;
      });
    });
    scores[section] = { yes, no, pct: yes + no > 0 ? Math.round(yes / (yes + no) * 100) : 0 };
    totalYes += yes; totalNo += no;
  });

  const overallPct = totalYes + totalNo > 0 ? Math.round(totalYes / (totalYes + totalNo) * 100) : 0;

  const cloudYes = data.filter(r => (r.cloud_services_used||'').toLowerCase() === 'yes').length;
  const cloudPct = data.length > 0 ? Math.round(cloudYes / data.length * 100) : 0;
  const dpPct = scores.DataSecurity.pct;

  return { scores, overallPct, totalYes, totalNo, cloudPct, dpPct };
}

// ════════════════════════════════════════════════════════
// SUMMARY CARDS
// ════════════════════════════════════════════════════════
function updateSummaryCards(data, scoring) {
  document.getElementById('totalResponses').textContent = data.length;
  document.getElementById('overallScore').textContent = scoring.overallPct + '%';
  document.getElementById('cloudAdoption').textContent = scoring.cloudPct + '%';
  document.getElementById('dataProtection').textContent = scoring.dpPct + '%';
}

// ════════════════════════════════════════════════════════
// SCORE TABLE
// ════════════════════════════════════════════════════════
function updateScoreTable(scoring) {
  const tbody = document.getElementById('scoreTableBody');
  tbody.innerHTML = '';

  const colorForPct = p => p >= 75 ? semanticColor('green') : p >= 50 ? semanticColor('amber') : semanticColor('red');
  const labelForPct = p => p >= 75 ? 'Pass' : p >= 50 ? 'Review' : 'Fail';
  const badgeForPct = p => p >= 75 ? 'badge-green' : p >= 50 ? 'badge-amber' : 'badge-red';

  Object.entries(scoring.scores).forEach(([section, s]) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${SECTION_LABELS[section]}</strong></td>
      <td style="color:${PALETTE.green};font-weight:600;">${s.yes}</td>
      <td style="color:${PALETTE.red};font-weight:600;">${s.no}</td>
      <td><strong>${s.pct}%</strong></td>
      <td>
        <div class="progress-bar">
          <div class="progress-fill" style="width:${s.pct}%;background:${colorForPct(s.pct)}"></div>
        </div>
      </td>
      <td><span class="badge ${badgeForPct(s.pct)}">${labelForPct(s.pct)}</span></td>
    `;
    tbody.appendChild(tr);
  });
}

// ════════════════════════════════════════════════════════
// RISK EXTRACTION
// ════════════════════════════════════════════════════════
function extractRisks(data) {
  const counts = {};
  data.forEach(row => {
    const rval = row['identified_risks'] || row['risks'] || row['top_risks'] || '';
    rval.split(/[;,|]+/).forEach(r => {
      const clean = r.trim();
      if (clean) counts[clean] = (counts[clean] || 0) + 1;
    });
  });
  return Object.entries(counts).sort((a,b) => b[1]-a[1]).slice(0,10);
}

// ════════════════════════════════════════════════════════
// BUILD ALL CHARTS — graphite design system
// ════════════════════════════════════════════════════════
function buildAllCharts(data, scoring) {
  const { textColor, gridColor, tickColor } = chartDefaults();

  // Tooltip surface colors from graphite tokens
  const ttBg     = isDark ? '#1F2124' : '#FFFFFF';
  const ttTitle  = isDark ? '#FAFAFA' : '#18181B';
  const ttBody   = isDark ? '#A1A1AA' : '#52525B';
  const ttBorder = isDark ? '#38393E' : '#D4D4D8';

  const pluginDefaults = {
    legend: {
      labels: {
        color: textColor,
        font: { family: 'Inter, -apple-system, sans-serif', size: 11, weight: '500' },
        boxWidth: 9, boxHeight: 9,
        padding: 14,
        usePointStyle: true,
        pointStyleWidth: 9,
      }
    },
    tooltip: {
      backgroundColor: ttBg,
      titleColor: ttTitle,
      bodyColor:  ttBody,
      borderColor: ttBorder,
      borderWidth: 1,
      padding: 10,
      cornerRadius: 5,
      titleFont: { family: 'Inter, sans-serif', size: 11, weight: '600' },
      bodyFont:  { family: 'Inter, sans-serif', size: 11 },
      displayColors: true,
      boxWidth: 8, boxHeight: 8,
    }
  };

  const scaleDefaults = {
    x: {
      ticks: { color: tickColor, font: { family: 'Inter, sans-serif', size: 10.5 }, maxRotation: 0 },
      grid: { color: gridColor, drawBorder: false },
      border: { display: false },
    },
    y: {
      ticks: { color: tickColor, font: { family: 'Inter, sans-serif', size: 10.5 } },
      grid: { color: gridColor, drawBorder: false },
      border: { display: false },
    }
  };

  // Semantic colors (re-evaluated each render for theme accuracy)
  const C_RED   = semanticColor('red');
  const C_AMBER = semanticColor('amber');
  const C_GREEN = semanticColor('green');
  const C_G700  = PALETTE.g700;
  const C_G500  = PALETTE.g500;
  const C_G400  = PALETTE.g400;

  // ── 1. Section Bar Chart — semantic red/amber/green for score bands ──
  const sLabels = Object.keys(scoring.scores).map(k => SECTION_LABELS[k]);
  const sPcts   = Object.values(scoring.scores).map(s => s.pct);
  makeChart('sectionBarChart', {
    type: 'bar',
    data: {
      labels: sLabels.map(l => l.length > 22 ? l.slice(0,20)+'…' : l),
      datasets: [{
        label: 'Score %',
        data: sPcts,
        backgroundColor: sPcts.map(p => alphaColor(p>=75 ? C_GREEN : p>=50 ? C_AMBER : C_RED, .85)),
        borderColor:     sPcts.map(p => p>=75 ? C_GREEN : p>=50 ? C_AMBER : C_RED),
        borderWidth: 0,
        borderRadius: 4,
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { ...pluginDefaults, legend: { display: false } },
      scales: {
        ...scaleDefaults,
        y: { ...scaleDefaults.y, min: 0, max: 100, ticks: { ...scaleDefaults.y.ticks, callback: v => v + '%' } }
      }
    }
  });

  // ── 2. Overall Donut — green/red binary ──
  makeChart('overallDonut', {
    type: 'doughnut',
    data: {
      labels: ['Compliant (Yes)', 'Non-Compliant (No)'],
      datasets: [{ data: [scoring.totalYes, scoring.totalNo],
        backgroundColor: [alphaColor(C_GREEN,.88), alphaColor(C_RED,.75)],
        borderColor: 'transparent', borderWidth: 0, hoverOffset: 4 }]
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '68%',
      plugins: { ...pluginDefaults }
    }
  });

  // ── 3. Governance Bar — graphite Yes/No ──
  const govKeys = SECTION_KEYS['Governance'];
  const govLabels = ['IT Policy','Compliance FW','Sec Training','Vendor Risk'];
  makeChart('govBarChart', {
    type: 'bar',
    data: {
      labels: govLabels,
      datasets: [
        { label: 'Yes', data: govKeys.map(k => data.filter(r => (r[k]||'').toLowerCase()==='yes').length), backgroundColor: alphaColor(C_G700,.9), borderRadius: 4 },
        { label: 'No',  data: govKeys.map(k => data.filter(r => (r[k]||'').toLowerCase()==='no').length),  backgroundColor: alphaColor(C_G400,.7), borderRadius: 4 },
      ]
    },
    options: { responsive:true, maintainAspectRatio:false, plugins: pluginDefaults, scales: scaleDefaults }
  });

  // ── 4. Compliance Pie — graphite scale ──
  const govScore = scoring.scores.Governance;
  makeChart('compliancePieChart', {
    type: 'pie',
    data: {
      labels: ['ISO 27001 Aligned','GDPR Compliant','SOC 2 Ready','In Progress'],
      datasets: [{ data: [
        Math.round(govScore.pct * .35), Math.round(govScore.pct * .30),
        Math.round(govScore.pct * .20), 100 - govScore.pct
      ], backgroundColor: [C_G700, C_G500, C_G400, alphaColor(C_G400,.4)],
        hoverOffset: 4, borderWidth: 0 }]
    },
    options: { responsive:true, maintainAspectRatio:false, plugins: pluginDefaults }
  });

  // ── 5. Cloud Donut — graphite ──
  const cloudYes = data.filter(r => (r.cloud_services_used||'').toLowerCase()==='yes').length;
  const cloudNo  = data.length - cloudYes;
  makeChart('cloudDonutChart', {
    type: 'doughnut',
    data: {
      labels: ['On Cloud','On-Premise Only'],
      datasets: [{ data: [cloudYes, cloudNo],
        backgroundColor: [C_G700, alphaColor(C_G400,.5)],
        borderColor: 'transparent', borderWidth: 0, hoverOffset: 4 }]
    },
    options: { responsive:true, maintainAspectRatio:false, cutout:'65%', plugins: pluginDefaults }
  });

  // ── 6. Uptime Bar (static illustration) ──
  makeChart('uptimeBarChart', {
    type: 'bar',
    data: {
      labels: ['Core ERP','Billing Sys','Inventory','WMS','Network'],
      datasets: [{ label: 'Uptime %', data: [99.2,97.8,98.5,96.1,99.7],
        backgroundColor: CHART_COLORS.map(c => alphaColor(c,.85)),
        borderRadius: 4, borderWidth: 0 }]
    },
    options: {
      responsive:true, maintainAspectRatio:false,
      plugins: { ...pluginDefaults, legend:{display:false} },
      scales: { ...scaleDefaults, y:{ ...scaleDefaults.y, min:90, max:100, ticks:{...scaleDefaults.y.ticks, callback:v=>v+'%'} } }
    }
  });

  // ── 7. Patch Pie (static illustration) — semantic ──
  makeChart('patchPieChart', {
    type: 'pie',
    data: {
      labels: ['Fully Patched','Partially Patched','Unpatched'],
      datasets: [{ data: [55,30,15],
        backgroundColor: [C_GREEN, C_AMBER, C_RED], hoverOffset:4, borderWidth:0 }]
    },
    options: { responsive:true, maintainAspectRatio:false, plugins: pluginDefaults }
  });

  // ── 8. Encryption Bar — graphite Yes/No ──
  const dsKeys = SECTION_KEYS['DataSecurity'];
  const dsLabels = ['Encrypted at Rest','Encrypted in Transit','Backup Tested','DLP Deployed'];
  makeChart('encryptionBarChart', {
    type: 'bar',
    data: {
      labels: dsLabels,
      datasets: [
        { label: 'Yes', data: dsKeys.map(k => data.filter(r => (r[k]||'').toLowerCase()==='yes').length), backgroundColor: alphaColor(C_G700,.9), borderRadius: 4 },
        { label: 'No',  data: dsKeys.map(k => data.filter(r => (r[k]||'').toLowerCase()==='no').length),  backgroundColor: alphaColor(C_G400,.7), borderRadius: 4 },
      ]
    },
    options: { responsive:true, maintainAspectRatio:false, plugins: pluginDefaults, scales: scaleDefaults }
  });

  // ── 9. DLP Donut — semantic ──
  const dlpYes = data.filter(r => (r.dlp_solution_deployed||'').toLowerCase()==='yes').length;
  makeChart('dlpDonutChart', {
    type: 'doughnut',
    data: {
      labels: ['Full DLP','Partial','No DLP'],
      datasets: [{ data: [dlpYes, Math.round(data.length*.2), data.length-dlpYes-Math.round(data.length*.2)],
        backgroundColor: [C_GREEN, C_AMBER, C_RED], hoverOffset:4, borderWidth:0 }]
    },
    options: { responsive:true, maintainAspectRatio:false, cutout:'65%', plugins: pluginDefaults }
  });

  // ── 10. MFA Donut — semantic ──
  const mfaYes = data.filter(r => (r.mfa_enforced||'').toLowerCase()==='yes').length;
  const mfaNo  = data.length - mfaYes;
  makeChart('mfaDonutChart', {
    type: 'doughnut',
    data: {
      labels: ['MFA Enabled','No MFA'],
      datasets: [{ data: [mfaYes, mfaNo],
        backgroundColor: [C_GREEN, C_RED],
        borderColor: 'transparent', borderWidth: 0, hoverOffset: 4 }]
    },
    options: { responsive:true, maintainAspectRatio:false, cutout:'65%', plugins: pluginDefaults }
  });

  // ── 11. PAM Bar — graphite Yes/No ──
  const acKeys = SECTION_KEYS['AccessControl'];
  const acLabels = ['MFA Enforced','PAM in Use','Least Privilege','Access Reviews'];
  makeChart('pamBarChart', {
    type: 'bar',
    data: {
      labels: acLabels,
      datasets: [
        { label: 'Yes', data: acKeys.map(k => data.filter(r => (r[k]||'').toLowerCase()==='yes').length), backgroundColor: alphaColor(C_G700,.9), borderRadius: 4 },
        { label: 'No',  data: acKeys.map(k => data.filter(r => (r[k]||'').toLowerCase()==='no').length),  backgroundColor: alphaColor(C_G400,.7), borderRadius: 4 },
      ]
    },
    options: { responsive:true, maintainAspectRatio:false, plugins: pluginDefaults, scales: scaleDefaults }
  });

  // ── 12. Access Review Pie (static illustration) — graphite ──
  makeChart('accessReviewPieChart', {
    type: 'pie',
    data: {
      labels: ['Quarterly','Semi-Annual','Annual','Ad-hoc','Never'],
      datasets: [{ data: [22,18,12,8,5],
        backgroundColor: [C_G700, C_G500, C_G400, alphaColor(C_G400,.6), alphaColor(C_G400,.35)],
        hoverOffset:4, borderWidth:0 }]
    },
    options: { responsive:true, maintainAspectRatio:false, plugins: pluginDefaults }
  });

  // ── 13. Incident Bar — graphite Yes/No ──
  const monKeys = SECTION_KEYS['Monitoring'];
  const monLabels = ['SIEM Deployed','IR Plan','Log Monitoring','Vuln Scans'];
  makeChart('incidentBarChart', {
    type: 'bar',
    data: {
      labels: monLabels,
      datasets: [
        { label: 'Yes', data: monKeys.map(k => data.filter(r => (r[k]||'').toLowerCase()==='yes').length), backgroundColor: alphaColor(C_G700,.9), borderRadius:4 },
        { label: 'No',  data: monKeys.map(k => data.filter(r => (r[k]||'').toLowerCase()==='no').length),  backgroundColor: alphaColor(C_G400,.7), borderRadius:4 },
      ]
    },
    options: { responsive:true, maintainAspectRatio:false, plugins: pluginDefaults, scales: scaleDefaults }
  });

  // ── 14. SIEM Donut — graphite ──
  const siemYes = data.filter(r => (r.siem_deployed||'').toLowerCase()==='yes').length;
  makeChart('siemDonutChart', {
    type: 'doughnut',
    data: {
      labels: ['SIEM Active','No SIEM'],
      datasets: [{ data: [siemYes, data.length-siemYes],
        backgroundColor: [C_G700, alphaColor(C_G400,.5)],
        borderColor: 'transparent', borderWidth: 0, hoverOffset: 4 }]
    },
    options: { responsive:true, maintainAspectRatio:false, cutout:'65%', plugins: pluginDefaults }
  });

  // ── 15. BI Bar — graphite Yes/No ──
  const anKeys = SECTION_KEYS['Analytics'];
  const anLabels = ['BI Tools Used','Dash Access Ctrl','Data Gov Policy','Audit Logs'];
  makeChart('biBarChart', {
    type: 'bar',
    data: {
      labels: anLabels,
      datasets: [
        { label: 'Yes', data: anKeys.map(k => data.filter(r => (r[k]||'').toLowerCase()==='yes').length), backgroundColor: alphaColor(C_G700,.9), borderRadius:4 },
        { label: 'No',  data: anKeys.map(k => data.filter(r => (r[k]||'').toLowerCase()==='no').length),  backgroundColor: alphaColor(C_G400,.7), borderRadius:4 },
      ]
    },
    options: { responsive:true, maintainAspectRatio:false, plugins: pluginDefaults, scales: scaleDefaults }
  });

  // ── 16. Dashboard Governance Pie (static illustration) — graphite ──
  makeChart('dashGovPieChart', {
    type: 'pie',
    data: {
      labels: ['RBAC Enforced','SSO Integrated','Audit Logged','No Controls'],
      datasets: [{ data: [38, 28, 22, 12],
        backgroundColor: [C_G700, C_G500, C_G400, alphaColor(C_RED,.7)],
        hoverOffset:4, borderWidth:0 }]
    },
    options: { responsive:true, maintainAspectRatio:false, plugins: pluginDefaults }
  });

  // ── 17. TOP RISKS Bar — semantic red gradient ──
  const risks = extractRisks(data);
  const riskLabels = risks.map(([label]) => label.length > 28 ? label.slice(0,26)+'…' : label);
  const riskCounts = risks.map(([,count]) => count);
  const maxRisk = Math.max(...riskCounts, 1);
  makeChart('riskBarChart', {
    type: 'bar',
    data: {
      labels: riskLabels,
      datasets: [{
        label: 'Respondents Identified',
        data: riskCounts,
        // Top risks get red, others step down in intensity
        backgroundColor: riskCounts.map((c, i) => {
          const intensity = c / maxRisk;
          if (intensity > .75) return alphaColor(C_RED, .9);
          if (intensity > .5)  return alphaColor(C_AMBER, .85);
          return alphaColor(C_G500, .8);
        }),
        borderRadius: 3,
        borderWidth: 0,
      }]
    },
    options: {
      indexAxis: 'y',
      responsive:true, maintainAspectRatio:false,
      plugins: { ...pluginDefaults, legend:{display:false} },
      scales: { ...scaleDefaults, x:{...scaleDefaults.x, ticks:{...scaleDefaults.x.ticks, stepSize:1}} }
    }
  });

  // ── 18. Risk Donut — always semantic ──
  const critical = riskCounts.slice(0,3).reduce((a,b)=>a+b,0);
  const high     = riskCounts.slice(3,6).reduce((a,b)=>a+b,0);
  const medium   = riskCounts.slice(6).reduce((a,b)=>a+b,0);
  makeChart('riskDonutChart', {
    type: 'doughnut',
    data: {
      labels: ['Critical','High','Medium'],
      datasets: [{ data:[critical,high,medium],
        backgroundColor:[C_RED, C_AMBER, C_G500],
        borderColor: 'transparent', borderWidth: 0, hoverOffset: 4 }]
    },
    options: { responsive:true, maintainAspectRatio:false, cutout:'65%', plugins: pluginDefaults }
  });

  // ── Risk List ──
  const riskListEl = document.getElementById('riskList');
  riskListEl.innerHTML = '';
  const top5 = risks.slice(0,5);
  const maxCount = top5[0]?.[1] || 1;
  const riskBarColors = [C_RED, C_RED, C_AMBER, C_AMBER, C_G500];
  top5.forEach(([label, count], i) => {
    const pct = Math.round(count / maxCount * 100);
    riskListEl.innerHTML += `
      <div class="risk-item">
        <span class="risk-rank">#${i+1}</span>
        <span class="risk-name">${label.length>26?label.slice(0,24)+'…':label}</span>
        <div class="risk-bar-bg">
          <div class="risk-bar-fill" style="width:${pct}%;background:${riskBarColors[i]}"></div>
        </div>
        <span class="risk-count">${count}</span>
      </div>`;
  });
}

// ════════════════════════════════════════════════════════
// UPDATE DASHBOARD — always writes to currentData
// ════════════════════════════════════════════════════════
function updateDashboard(data) {
  currentData = data;   // persist for theme toggle and export
  const scoring = scoreData(data);
  updateSummaryCards(data, scoring);
  updateScoreTable(scoring);
  buildAllCharts(data, scoring);

  const total = Object.values(scoring.scores).reduce((a,s) => a + s.yes + s.no, 0);
  document.getElementById('sectionCount').textContent =
    `${total} total data points · ${data.length} respondents`;
}

// ════════════════════════════════════════════════════════
// LOAD SAMPLE DATA
// ════════════════════════════════════════════════════════
function loadSampleData() {
  isSampleData = true;
  setDataBadge('Sample Data');
  const data = generateSampleData();
  updateDashboard(data);
  closeModal();
  showToast('📊 Sample data loaded — 42 synthetic respondents (demonstration only)');
}

// ════════════════════════════════════════════════════════
// INIT
// ════════════════════════════════════════════════════════
window.addEventListener('DOMContentLoaded', () => {
  // Show the overview section by default
  showSection('overview');
  // Load sample data to populate all charts
  loadSampleData();
});