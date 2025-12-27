# PhishX Email Scanning Process & Risk Calculation

## Overview

PhishX is a **multi-tenant email phishing detection system** that scans incoming emails through a **9-step sequential pipeline**, assigns risk levels, and triggers alerts. This document covers the entire scanning workflow, risk calculation methodology, and available features.

---

## Table of Contents

1. [Scanning Pipeline](#scanning-pipeline)
2. [Risk Levels & Classification](#risk-levels--classification)
3. [Detection Types](#detection-types)
4. [Risk Calculation Methodology](#risk-calculation-methodology)
5. [Features](#features)
6. [Integration Flow](#integration-flow)
7. [Custom Rules System](#custom-rules-system)
8. [Alert System](#alert-system)

---

## Scanning Pipeline

The email scanning process follows a **9-step sequential pipeline** in `email-scanning-v2.service.ts`. Each step runs independently and contributes detections to the final risk assessment.

### Step 1: Insider Threat Detection
**Purpose**: Identify if the sender is an internal employee (whitelist check)

**Logic**:
- Extract email address from "Name <email@domain.com>" format
- Check `OrgEmployee` table for match against sender domain/email
- **Early Exit**: If sender is internal employee → mark as `SAFE` and skip remaining steps

**Risk Level**: 
- ✅ **SAFE** - Internal employee detected
- Only proceeds if sender is external

**Example**:
```
From: luffy@company.com
→ Found in OrgEmployee table
→ Email marked: SAFE (internal communication)
→ Remaining steps skipped
```

---

### Step 2: VIP Spoofing Detection
**Purpose**: Detect if sender is impersonating organization executives

**Logic**:
- Extract sender name and domain
- Fuzzy match against `OrgExecutive` table (CEO, CFO, etc.)
- Calculate Levenshtein distance for similarity scoring
- Threshold: > 80% similarity = CRITICAL risk

**Risk Levels**:
- 🔴 **CRITICAL** - High-confidence spoofing (> 80% match)
- 🟠 **MEDIUM** - Partial spoofing (< 80% match but suspicious)
- ✅ **SAFE** - No match

**Example**:
```
From: "john.smith@phishing.com" 
Executive: "John Smith" (CEO)
Similarity: 92%
→ Risk: CRITICAL (spoofing detected)
```

**Detection Type**: `VIP_SPOOF`
**Detection Score Impact**: +1 to `medium` (CRITICAL only)

---

### Step 3: Blocklist Checking
**Purpose**: Check if sender domain is in custom fraud domain blocklist

**Logic**:
- Extract sender domain
- Query `OrgFraudDomain` table (custom domain rules)
- Check if sender domain matches any blocklisted domain

**Risk Levels**:
- 🔴 **CRITICAL** - Domain is blocklisted
- ✅ **SAFE** - No match

**Example**:
```
From: attacker@evil.com
OrgFraudDomain: { domain: "evil.com", ruleId: "rule-123" }
→ Risk: CRITICAL (blocklist match)
```

**Detection Type**: `BLOCKLIST` or `FRAUD_DOMAIN`
**Detection Score Impact**: +1 to `critical`

---

### Step 4: Domain Age Analysis
**Purpose**: Identify newly registered (suspicious) domains

**Logic**:
- Extract sender domain
- Call WHOIS API to get domain registration date
- Calculate days since registration
- Apply risk thresholds:
  - < 3 months → CRITICAL (brand new domain)
  - 3-6 months → MEDIUM (recently registered)
  - > 6 months → SAFE

**Risk Levels**:
- 🔴 **CRITICAL** - Very new domain (< 3 months)
- 🟡 **MEDIUM** - New domain (3-6 months)
- ✅ **SAFE** - Established domain (> 6 months)

**Example**:
```
From: attacker@newphishing.com
Domain created: 10 days ago
→ Risk: CRITICAL (brand new domain)
```

**Detection Type**: `DOMAIN_AGE`
**Detection Score Impact**: +1 to `critical` or `medium` (CRITICAL/MEDIUM only)

**Timeout**: 15 seconds (WHOIS can be slow)

---

### Step 5: URL Scanning (VirusTotal)
**Purpose**: Scan all URLs in email against VirusTotal database

**Logic**:
- Extract all URLs from email body/HTML
- Query `UrlVtScan` cache first (7-day expiry)
- If cache miss: Call VirusTotal API v3
- Analyze detection counts: malicious, suspicious, harmless, undetected

**Risk Levels**:
- 🔴 **HIGH** - URL has malicious detections (≥ 2 antivirus vendors)
- 🟡 **MEDIUM** - URL has suspicious detections
- ✅ **SAFE** - No detections

**Example**:
```
URLs found: [ "http://malicious.com", "http://google.com" ]
VirusTotal results:
  - malicious.com: 15 malicious detections → HIGH risk
  - google.com: 0 detections → SAFE
→ Highest risk: HIGH (propagates to email)
```

**Detection Type**: `URL_SCAN`
**Detection Score Impact**: +1 to `high` or `medium` (HIGH/MEDIUM only)

**Caching**: 7-day cache via `UrlVtScan` table
**Timeout**: 20 seconds
**Rate Limit**: VirusTotal free tier = 4 requests/minute

---

### Step 6: Short URL & Fraud Domain Detection
**Purpose**: Identify shortened URLs (t.co, bit.ly, tinyurl) and match sender domain against custom fraud rules

**Logic**:
- Detect common short URL services: t.co, bit.ly, tinyurl, ow.ly, etc.
- Query `OrgFraudDomain` for URLs (in addition to sender domain check)
- Also check custom DOMAIN rules from `CustomRule` table

**Risk Levels**:
- 🔴 **HIGH** - Short URL detected OR fraud domain in URL
- ✅ **SAFE** - No short URLs or fraud domains

**Example**:
```
URLs: [ "https://t.co/abc123xyz", "https://click.example.com" ]
→ Short URL detected: t.co → Risk: HIGH
```

**Detection Types**: `SHORT_URL`, `FRAUD_DOMAIN`
**Detection Score Impact**: +1 to `high` (per detection type)

---

### Step 7: Email Authentication
**Purpose**: Verify email headers (SPF, DKIM, DMARC)

**Logic**:
- Parse email headers:
  - **SPF**: Check "Received-SPF" header
  - **DKIM**: Check "DKIM-Signature" validation
  - **DMARC**: Check "Authentication-Results" header
- Results: PASS, FAIL, MISSING, NEUTRAL
- Risk assigned if authentication fails

**Risk Levels**:
- 🔴 **CRITICAL** - All 3 auth methods fail
- 🔴 **HIGH** - SPF and DKIM fail
- 🟡 **MEDIUM** - One auth method fails
- ✅ **SAFE** - All pass or neutral

**Example**:
```
SPF: FAIL
DKIM: FAIL
DMARC: MISSING
→ Risk: CRITICAL (multiple auth failures)
```

**Detection Type**: `EMAIL_AUTH`
**Detection Score Impact**: +1 to `critical`, `high`, or `medium`

---

### Step 7.5: Sender Domain Against Custom Domain Rules
**Purpose**: Check if sender domain matches custom DOMAIN-type rules

**Logic**:
- Extract sender domain
- Query `CustomRule` table for type='DOMAIN'
- Compare sender domain against rule patterns

**Risk Level**: 🔴 **HIGH** - Match found

**Detection Type**: `BAD_DOMAIN`
**Detection Score Impact**: +1 to `high`

---

### Step 8: Keyword Analysis
**Purpose**: Detect phishing-related keywords in email content

**Sources**:
1. **Built-in Keywords**: `RiskKeyword` table (org-specific)
2. **Custom Rules**: `CustomRule` table with type='KEYWORD'

**Keyword Severity Levels**:
- 🔴 **CRITICAL** - Urgency, credential theft, account lockout threats
- 🔴 **HIGH** - Payment fraud, urgency, unusual activity
- 🟡 **MEDIUM** - Verify, confirm, update

**Matching Strategies**:
1. **Single-word**: Word boundary matching (e.g., "verify" ≠ "verification")
2. **Multi-word**: Substring phrase matching (e.g., "verify account")
3. **Wildcard/Regex**: Pattern matching with *, ?, [], etc.

**Risk Assignment**:
- Highest risk level among matched keywords becomes keyword risk
- Example: If 2 CRITICAL + 1 HIGH keyword found → Risk = CRITICAL

**Detection Type**: `KEYWORD`
**Detection Score Impact**: +1 to `critical`, `high`, or `medium`

**Example**:
```
Email body: "Your account will be locked in 24 hours. Click here to verify."
Matched keywords:
  - "locked" → CRITICAL
  - "verify" → MEDIUM
Highest risk: CRITICAL
→ Risk: CRITICAL (keyword match)
```

---

### Step 9: Regex Patterns
**Purpose**: Apply custom regex rules for pattern matching

**Logic**:
- Query `CustomRule` table with type='REGEX'
- Each rule contains regex pattern with flags (e.g., `/pattern/gi`)
- Test pattern against: from + to + subject + body + html
- Collect all matches

**Risk Assignment**:
- Regex rule severity determines risk
- Highest severity among matches becomes regex risk

**Detection Type**: `REGEX`
**Detection Score Impact**: +1 to `critical`, `high`, or `medium`

**Example**:
```
Regex rule: /click.*immediately/gi with severity HIGH
Email body: "Click here immediately to verify"
→ Pattern matched → Risk: HIGH
```

---

### Step 10: Final Risk Calculation
**Purpose**: Aggregate all detections into final email risk level

**Algorithm**:
```
if (detectionScore.critical > 0) {
  finalRiskLevel = 'CRITICAL'
} else if (detectionScore.high > 0) {
  finalRiskLevel = 'HIGH'
} else if (detectionScore.medium > 0) {
  finalRiskLevel = 'MEDIUM'
} else {
  finalRiskLevel = 'LOW'
}
```

**Detection Score**:
- Counts total detections per severity level
- Example: `{ critical: 2, high: 1, medium: 0, low: 0 }` → finalRiskLevel = 'CRITICAL'

---

## Risk Levels & Classification

### Risk Level Hierarchy

```
CRITICAL (🔴)
├─ Multiple critical threats
├─ VIP spoofing (high confidence)
├─ Blocklisted domain
├─ Multiple auth failures
├─ Critical keywords detected
└─ Domain < 3 months old

HIGH (🔠)
├─ Malicious URLs detected
├─ Short URLs with fraud domains
├─ Auth failures (SPF/DKIM)
├─ High-risk keywords
└─ Custom domain rules match

MEDIUM (🟡)
├─ Domain 3-6 months old
├─ Suspicious URLs (not malicious)
├─ VIP spoofing (low confidence)
├─ Medium-risk keywords
└─ One auth method fails

LOW (🟢)
└─ No detections or only low-risk signals

SAFE (✅)
├─ Internal email (insider)
└─ Passes all checks
```

### Final Risk Determination

**Weighted Scoring**:
- Each detection adds to `detectionScore` (critical, high, medium, low)
- Final risk = highest severity with count > 0
- No weighting by detection type (all detections equal impact)

---

## Detection Types

### Complete Detection Type Reference

| Type | Risk Level | Source | Description |
|------|-----------|--------|-------------|
| `INTERNAL_EMAIL` | SAFE | Step 1 | Sender is known employee |
| `VIP_SPOOF` | CRITICAL/MEDIUM | Step 2 | Sender spoofs executive |
| `BLOCKLIST` | CRITICAL | Step 3 | Sender in fraud domain list |
| `DOMAIN_AGE` | CRITICAL/MEDIUM | Step 4 | Domain too new (< 6 months) |
| `URL_SCAN` | HIGH/MEDIUM | Step 5 | VirusTotal malicious/suspicious URL |
| `SHORT_URL` | HIGH | Step 6 | Shortened URL (t.co, bit.ly) |
| `FRAUD_DOMAIN` | HIGH | Step 6/7.5 | Sender/URL matches fraud domain rule |
| `EMAIL_AUTH` | CRITICAL/HIGH/MEDIUM | Step 7 | SPF/DKIM/DMARC failures |
| `KEYWORD` | CRITICAL/HIGH/MEDIUM | Step 8 | Phishing keywords detected |
| `REGEX` | CRITICAL/HIGH/MEDIUM | Step 9 | Custom regex pattern matched |
| `ATTACHMENT` | CRITICAL/HIGH | Step 10 | Suspicious attachment (future) |

---

## Risk Calculation Methodology

### Detection Score Aggregation

Each detection adds to one of four counters:

```typescript
interface DetectionScore {
  critical: number  // Count of CRITICAL detections
  high: number      // Count of HIGH detections
  medium: number    // Count of MEDIUM detections
  low: number       // Count of LOW detections
}
```

### Example Calculation

```
Email analysis:
Step 2: VIP_SPOOF detected → detectionScore.critical += 1
Step 5: URL_SCAN (HIGH) detected → detectionScore.high += 1
Step 8: KEYWORD detected → detectionScore.critical += 1

Result: detectionScore = { critical: 2, high: 1, medium: 0, low: 0 }

Final Risk: CRITICAL (because critical > 0)
```

### No Duplicate Counting

- Each step counted **once per email** (not per matched item)
- Example: 5 malicious URLs = 1 URL_SCAN detection (not 5)
- Exception: Keywords list all matched keywords but count as 1 detection

### Weighted Risk Assignment

All detections contribute equally to final risk:
- 1 CRITICAL detection = CRITICAL email
- 1 HIGH detection = HIGH email (if no CRITICAL)
- 1 MEDIUM detection = MEDIUM email (if no CRITICAL/HIGH)
- No detections = LOW email

---

## Features

### Core Features

#### 1. Multi-Provider Email Ingestion
- **Gmail API v1**: OAuth 2.0 integration
- **Outlook/Office 365**: Microsoft Graph v1 API
- **IMAP**: Generic IMAP protocol support
- **Auto-sync**: 60-second email fetch cycle
- **Rate Limiting**: Per-provider backoff and retry logic

#### 2. Real-Time Scanning
- **Sequential Processing**: Emails scanned one-by-one (no race conditions)
- **Parallel Steps**: Detection steps timeout independently
- **Result Caching**: VirusTotal results cached 7 days
- **Early Exit**: Internal emails skip remaining steps

#### 3. Detection Features

**Insider Threat Detection**
- Whitelist of employee emails/domains
- Automatic SAFE classification for internal senders
- Configurable by organization

**VIP Spoof Detection**
- Fuzzy string matching (Levenshtein distance)
- Executive/CEO/CFO identification
- Configurable similarity threshold (default: 80%)
- Partial and strong spoofing detection

**Blocklist Management**
- Custom fraud domain list per organization
- Domain rule auto-sync to `OrgFraudDomain` table
- Real-time blocklist updates

**Domain Age Analysis**
- WHOIS API integration
- Automatic tiering: 0-3 months (CRITICAL), 3-6 months (MEDIUM), 6+ (SAFE)
- Domain registration date tracking

**URL Scanning**
- VirusTotal API v3 integration
- Malicious vs Suspicious classification
- 7-day intelligent caching
- Supports HTTP/HTTPS URLs

**Short URL Detection**
- Known short URL service detection (t.co, bit.ly, tinyurl, ow.ly, etc.)
- Automatic HIGH risk assignment

**Email Authentication**
- SPF header parsing and validation
- DKIM signature verification
- DMARC policy checking
- Multi-method failure detection

**Keyword Detection**
- Risk-weighted keywords (CRITICAL, HIGH, MEDIUM)
- Organization-specific keywords
- Word boundary matching (single-word)
- Phrase matching (multi-word)
- Configurable severity levels

**Custom Rules System** (see section below)
- DOMAIN rules (sender domain matching)
- KEYWORD rules (pattern matching with wildcards/regex)
- REGEX rules (full regex patterns with flags)
- Active/inactive toggle per rule

#### 4. Risk Alerts

**Alert Triggers**:
- When `finalRiskLevel ≠ 'SAFE'`
- Internal emails always generate alerts (info-only)

**Alert Channels**:
- **Pushover**: Mobile push notifications (primary)
- **Slack**: Channel webhooks
- **Jira**: Ticket creation with scan summary

**Alert Content**:
- Sender, recipient, subject
- Detection score breakdown (critical, high, medium counts)
- Matched detections (VIP spoof, keywords, URLs, etc.)
- AI suggestions (BLOCK, WARN, QUARANTINE, WHITELIST, REVIEW)

#### 5. Organization Management

**Admin Features**:
- Custom keyword management (add/edit/delete)
- Executive list (for VIP spoof detection)
- Employee whitelist (for insider detection)
- Fraud domain blocklist
- Alert integration settings (Pushover, Slack, Jira keys)

**Multi-Tenancy**:
- Strict data isolation by `orgId`
- All queries filtered by organization
- Settings per organization

#### 6. Scanning History & Analytics

**Scan History**:
- Filterable by risk level
- Date range filtering
- User-based reporting
- CSV export support

**Analytics**:
- Top 20 users by malicious emails received (HIGH+CRITICAL)
- Trend analysis
- Detection type distribution
- Daily/weekly/monthly reports

#### 7. Customization

**Custom Rules** (see section below)
- DOMAIN rules → auto-synced to `OrgFraudDomain` table
- KEYWORD rules → applied in Step 8 scanning
- REGEX rules → applied in Step 9 scanning
- Per-organization rules

**Keyword Tiers**:
- CRITICAL: Highest urgency (account lockout, password reset demands)
- HIGH: Fraud indicators (payment, wire transfer, update account)
- MEDIUM: Caution words (verify, confirm, check)

**Alert Customization**:
- Per-user Pushover keys
- Per-org Slack webhooks
- Per-org Jira project/credentials

---

## Integration Flow

### Email Ingestion Workflow

```
1. Email Sync Worker (60s cycle)
   ↓
2. Fetch emails from all active integrations
   ├─ Gmail API (newer_than:5m query)
   ├─ Outlook (delta query)
   └─ IMAP (recent emails)
   ↓
3. For each email:
   ├─ Extract URLs from body/HTML
   ├─ Check if duplicate (messageHash or content-based)
   └─ Create EmailScan record
   ↓
4. Call emailScanningServiceV2.scanEmail()
   ├─ Run 9-step detection pipeline
   ├─ Calculate detectionScore
   └─ Determine finalRiskLevel
   ↓
5. Update EmailScan with results
   ├─ riskLevel
   ├─ detections (JSON)
   ├─ suggestions (JSON)
   └─ all detection fields (vipSpoofRisk, etc.)
   ↓
6. If finalRiskLevel ≠ 'SAFE':
   ├─ Create Alert record
   └─ Send Pushover notification
        ├─ Format message with detections
        ├─ Include suggestions
        └─ Post to Pushover API
   ↓
7. Store scan history
   └─ Available in frontend scan history UI
```

### Data Flow Diagram

```
User Email
    ↓
Gmail/Outlook/IMAP API
    ↓
Email Sync Worker (every 60s)
    ↓
Deduplication (messageHash + content-based)
    ↓
Create EmailScan record (status: PROCESSING)
    ↓
9-Step Scanning Pipeline
    ├─ Step 1: Insider check
    ├─ Step 2: VIP spoof
    ├─ Step 3: Blocklist
    ├─ Step 4: Domain age (WHOIS)
    ├─ Step 5: URL scan (VirusTotal)
    ├─ Step 6: Short URL detection
    ├─ Step 7: Email auth (SPF/DKIM/DMARC)
    ├─ Step 8: Keywords
    └─ Step 9: Regex patterns
    ↓
Aggregate Detections → Final Risk Level
    ↓
Update EmailScan (status: COMPLETED)
    ↓
Trigger Alert (if not SAFE)
    ├─ Create Alert record
    └─ Send notifications (Pushover/Slack/Jira)
    ↓
Frontend Display
    ├─ Scan History
    ├─ Scan Details
    └─ Analytics Dashboard
```

---

## Custom Rules System

### Rule Types

#### 1. DOMAIN Rules
**Purpose**: Block/detect emails from specific domains

**Configuration**:
```javascript
{
  orgId: "org-123",
  type: "DOMAIN",
  name: "Known Phishing Domain",
  pattern: "evil.com",
  severity: "CRITICAL" or "HIGH" or "MEDIUM",
  isActive: true
}
```

**Processing**:
- Rule pattern auto-synced to `OrgFraudDomain` table
- Step 3 (Blocklist) checks sender domain against rules
- Step 6 also checks URLs for domain matches

**Example**:
```
Rule: { type: 'DOMAIN', pattern: 'phishing.com', severity: 'CRITICAL' }
Email from: attacker@phishing.com
→ Blocklist match (Step 3) → Risk: CRITICAL
```

#### 2. KEYWORD Rules
**Purpose**: Detect phishing patterns via keyword/phrase matching

**Configuration**:
```javascript
{
  orgId: "org-123",
  type: "KEYWORD",
  name: "Payment Fraud Keyword",
  pattern: "wire transfer",
  severity: "HIGH",
  isActive: true
}
```

**Matching Strategies**:
1. **Single-word**: Detects word with boundaries
   - Pattern: "verify"
   - Matches: "please verify your account"
   - Does NOT match: "verification"

2. **Multi-word**: Detects phrase as substring
   - Pattern: "wire transfer"
   - Matches: "please wire transfer funds"

3. **Wildcard/Regex**: Full regex support
   - Pattern: `/reset.*password/gi`
   - Matches: "Reset your password immediately"

**Processing**:
- Step 8 applies all KEYWORD rules
- Content searched: from + to + subject + body + html
- Highest risk level among matches determines keyword risk

**Example**:
```
Rule: { type: 'KEYWORD', pattern: 'reset password', severity: 'HIGH' }
Email subject: "Reset your password immediately"
→ Keyword match (Step 8) → Risk: HIGH
```

#### 3. REGEX Rules
**Purpose**: Advanced pattern matching for complex phishing indicators

**Configuration**:
```javascript
{
  orgId: "org-123",
  type: "REGEX",
  name: "Credential Theft Pattern",
  pattern: "/confirm.*credentials|password.*reset/gi",
  severity: "CRITICAL",
  isActive: true
}
```

**Pattern Format**:
- Use `/pattern/flags` format
- `g` = global (match all)
- `i` = case-insensitive
- `m` = multiline

**Processing**:
- Step 9 applies all REGEX rules
- Content searched: from + to + subject + body + html
- Highest risk level among matches determines regex risk

**Example**:
```
Rule: { type: 'REGEX', pattern: '/click.*immediately/gi', severity: 'HIGH' }
Email body: "Click here immediately to verify"
→ Regex match (Step 9) → Risk: HIGH
```

### Rule Priority

When multiple rules match:
1. Highest severity wins (CRITICAL > HIGH > MEDIUM)
2. Multiple CRITICAL rules = 1 CRITICAL detection
3. Does not multiply detection count

---

## Alert System

### Alert Types

#### 1. Pushover (Primary)
**Configuration**:
```env
PUSHOVER_API_TOKEN=apptoken123
PUSHOVER_USER_KEY=userkey123
```

**Features**:
- High/Critical emails get sound + high priority
- Medium/Low emails get silent
- Message includes: From, To, Subject, Detections, Suggestions
- User-specific push keys (optional)

**Example Message**:
```
⚠️ HIGH RISK
FROM: attacker@phishing.com
TO: victim@company.com
SUBJECT: Click here to verify

DETECTION SCORE:
🔴 HIGH: 2 | 🟡 MEDIUM: 1

DETECTIONS:
• VIP Spoof: MEDIUM
• URL Scan: HIGH
• Keywords: MEDIUM
```

#### 2. Slack (Optional)
**Configuration**:
```
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...
```

**Features**:
- Channel-based alerts
- Color-coded by risk level
- Attachment with scan summary
- Clickable link to scan details

#### 3. Jira (Optional)
**Configuration**:
```
JIRA_BASE_URL=https://company.atlassian.net
JIRA_PROJECT_KEY=SEC
JIRA_API_TOKEN=token
```

**Features**:
- Automatic ticket creation
- High/Critical emails only
- Customizable fields (assignee, priority, label)
- Link to scan details

### Alert Suppression

**When NOT to alert**:
- finalRiskLevel = 'SAFE' (except internal emails)
- Email is insider (but still creates alert with info)

**Single Alert Per Email**:
- Only one Alert record per EmailScan
- Pushover sent once via createAlert() method
- No duplicates (fixed in latest release)

---

## Timeout & Performance

### Timeouts by Step

| Step | Timeout | Reason |
|------|---------|--------|
| Step 1 | 15s | Database lookup |
| Step 2 | 15s | Fuzzy matching |
| Step 3 | 15s | Database query |
| Step 4 | 15s | WHOIS API (can be slow) |
| Step 5 | 20s | VirusTotal API |
| Step 6 | 15s | URL processing |
| Step 7 | 15s | Header parsing |
| Step 8 | 15s | Keyword matching |
| Step 9 | 15s | Regex pattern matching |

**Behavior**: If step times out, result = null (skip that step)

### Caching Strategy

**VirusTotal URLs**:
- Cache key: URL
- TTL: 7 days
- Table: `UrlVtScan`
- On miss: Query API, store result

**Domain Age**:
- No caching (WHOIS lookup per email)
- Consider adding if performance issue

**Keyword & Regex**:
- Rules loaded from database per email
- No caching (rules can change frequently)

---

## Summary

PhishX uses a **comprehensive 9-step scanning pipeline** that:

1. ✅ Identifies internal employees (early exit)
2. ✅ Detects VIP spoofing (fuzzy matching)
3. ✅ Blocks known fraud domains (custom list)
4. ✅ Flags newly registered domains (WHOIS)
5. ✅ Scans URLs for malware (VirusTotal + caching)
6. ✅ Detects shortened URLs (t.co, bit.ly)
7. ✅ Validates email headers (SPF/DKIM/DMARC)
8. ✅ Matches phishing keywords (configurable)
9. ✅ Applies regex patterns (custom rules)

**Result**: Aggregated detection score → Final risk level (CRITICAL/HIGH/MEDIUM/LOW/SAFE)

**Alerts**: Pushover/Slack/Jira notifications for non-safe emails

**Customization**: Per-organization executives, keywords, blocklists, and custom rules

---

## API Endpoints

### Scan Management
- `POST /scan/email` - Submit email for scanning
- `GET /scan/results/:scanId` - Get detailed scan results
- `GET /scan/history` - Get scan history (filterable)
- `GET /scan/stats` - Organization statistics

### Custom Rules
- `POST /admin/rules` - Create rule (DOMAIN/KEYWORD/REGEX)
- `GET /admin/rules` - List rules
- `PUT /admin/rules/:ruleId` - Update rule
- `DELETE /admin/rules/:ruleId` - Delete rule

### Management
- `POST /admin/keywords` - Add risk keyword
- `GET /admin/keywords` - List keywords
- `GET /admin/executives` - List executives
- `POST /admin/executives` - Add executive
- `GET /admin/employees` - List employees
- `POST /admin/employees` - Add employee

### Analytics
- `GET /admin/analytics/top-users-by-risk` - Top 20 users with malicious emails

---

**Document Version**: 1.0  
**Last Updated**: December 27, 2025  
**PhishX Version**: Latest
