# IT AuditShield – IT Infrastructure & Security Audit Dashboard

**IBM Capstone Project** | Tharan Rajaratnam

---

## Project Overview

IT AuditShield is an interactive, client-side IT audit and cybersecurity assessment dashboard. It enables auditors to assess IT infrastructure, identify security weaknesses, and visualise compliance scores across multiple audit domains.

> ⚠️ All data displayed by default is **synthetic sample data** generated for demonstration purposes only. It does not represent any real organisation's security posture.

---

## Project Structure

```
IT-Audit-Repository-main/
├── index.html                  ← Application entry point (HTML structure only)
├── style.css                   ← All CSS — graphite design system, layout, components, themes, responsive
├── script.js                   ← All JavaScript — navigation, charts, data, scoring, import/export
├── README.md                   ← This file
├── Audit Report.pdf            ← Reference audit report (unchanged)
└── it_audit_dashboard.backup.html  ← Original single-file backup (kept for reference)
```

---

## Running the Application

### Option A — Direct file (simplest)

Open `index.html` directly in any modern browser (Chrome, Edge, Firefox):

```
Double-click index.html
```

> Chart.js and PapaParse are loaded from CDN — an internet connection is required on first load.

### Option B — Local HTTP server (recommended for development)

ES modules and certain browser security policies work better over HTTP. Use any of:

**Python 3:**
```bash
cd IT-Audit-Repository-main
python -m http.server 8000
```
Then open: **http://localhost:8000**

**Node.js (npx):**
```bash
npx serve IT-Audit-Repository-main
```

**VS Code:** Install the **Live Server** extension, right-click `index.html` → *Open with Live Server*.

---

## Technologies Used

| Library | Version | CDN | Purpose |
|---------|---------|-----|---------|
| [Chart.js](https://www.chartjs.org/) | 4.4.1 | cdnjs | Interactive charts |
| [PapaParse](https://www.papaparse.com/) | 5.4.1 | cdnjs | CSV parsing |
| [Inter](https://fonts.google.com/specimen/Inter) | — | Google Fonts | UI typography |
| [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) | — | Google Fonts | Numeric/code labels |

No build tools, bundlers, or Node.js runtime required.

---

## Features

### Dashboard Overview
- 4 KPI summary cards (Total Responses, Overall Security Score, Cloud Adoption, Data Protection)
- Section-wise compliance bar chart
- Overall compliance donut chart
- Detailed scoring breakdown table

### Audit Sections (8 panels)
1. **Governance & Compliance** — Policy adoption, ISO/GDPR/SOC2 alignment
2. **IT Infrastructure & Cloud** — Cloud usage, uptime illustration, patch status
3. **Data Security & Protection** — Encryption/backup status, DLP maturity
4. **Access Control & Identity** — MFA adoption, PAM controls, access reviews
5. **Monitoring & Incidents** — Incident response capability, SIEM coverage
6. **Analytics & Governance** — BI tool usage, dashboard access controls
7. **Top IT Risks** — Risk frequency ranking, severity breakdown, risk list

### Data Management
- **CSV / JSON import** — drag-and-drop or browse; supports Google Forms exports
- **CSV export** — exports currently loaded dataset with all column headers
- **Sample data** — 42 synthetic respondents across 6 audit sections (clearly labeled)
- **Theme toggle** — data persists across light/dark theme switches

### Design
- Graphite monochrome design system (light + dark mode)
- Responsive layout: desktop, tablet (≤1100px), mobile (≤820px, ≤540px)
- Compact left sidebar with SVG icons
- Section-switching SPA (no page reload)

---

## CSV Import Format

Each row should represent one survey respondent. Column names should match the audit question keys:

| Column | Values | Description |
|--------|--------|-------------|
| `respondent_id` | Integer | Unique respondent identifier |
| `department` | Text | Department name |
| `IT_policy_documented` | Yes / No | IT policy documented |
| `compliance_framework_adopted` | Yes / No | Compliance framework in use |
| `security_training_provided` | Yes / No | Security training provided |
| `vendor_risk_management` | Yes / No | Vendor risk process exists |
| `cloud_services_used` | Yes / No | Cloud services deployed |
| `disaster_recovery_plan` | Yes / No | DR plan exists |
| `patch_management_process` | Yes / No | Patch process in place |
| `network_segmentation` | Yes / No | Network segmentation applied |
| `data_encrypted_at_rest` | Yes / No | Data encrypted at rest |
| `data_encrypted_in_transit` | Yes / No | Data encrypted in transit |
| `backup_tested_regularly` | Yes / No | Backups tested regularly |
| `dlp_solution_deployed` | Yes / No | DLP solution deployed |
| `mfa_enforced` | Yes / No | MFA enforced |
| `pam_solution_in_use` | Yes / No | PAM solution in use |
| `least_privilege_principle` | Yes / No | Least privilege applied |
| `access_reviews_conducted` | Yes / No | Access reviews conducted |
| `siem_deployed` | Yes / No | SIEM deployed |
| `incident_response_plan` | Yes / No | Incident response plan exists |
| `log_monitoring_active` | Yes / No | Log monitoring active |
| `vulnerability_scans_run` | Yes / No | Vulnerability scans run |
| `bi_tools_used` | Yes / No | BI tools in use |
| `dashboard_access_controlled` | Yes / No | Dashboard access controlled |
| `data_governance_policy` | Yes / No | Data governance policy exists |
| `audit_logs_reviewed` | Yes / No | Audit logs reviewed |
| `identified_risks` | Semicolon-separated text | Risk names identified |

---

## Development Phases

- [x] **Phase 1** — Foundation refactor: branding, state management, section-switching SPA, theme bug fix, CSV export
- [x] **Phase 2** — Graphite design system: monochrome enterprise UI, SVG icons, semantic colour palette
- [x] **Phase 3** — Multi-file refactor: `index.html` + `style.css` + `script.js` separation
- [ ] **Phase 4** — New modules: Vulnerability Assessment, Network Security, System Security checklists
- [ ] **Phase 5** — Risk Assessment (Likelihood × Impact matrix) & Remediation Tracking
- [ ] **Phase 6** — Audit Report Generator

---

## Notes

- All data processing is **client-side only** — no data is sent to any server.
- `localStorage` is not currently used; data resets on page refresh.
- Charts labeled "⚠ Sample illustration data" use static values and are not driven by imported CSV.
- The backup file `it_audit_dashboard.backup.html` is the original single-file version kept for reference.
