# AI Copilot Instructions for PhishX

## Project Overview
PhishX is a **multi-tenant email phishing detection system** with 3 providers (Gmail/Outlook/IMAP), real-time scanning pipeline, risk classification, and alerting (Pushover/Slack/Jira). Backend: Express + TypeScript + Prisma + PostgreSQL. Frontend: React + Vite + Zustand.

**Key insight**: The app auto-syncs emails every 60s, runs a 9-step detection pipeline per email, and routes results to org-specific alert integrations. Multi-tenancy is strict: all queries filter by `orgId`.

---

## Architecture

### Backend Structure
```
Backend/
  src/
    index.ts                      # Express server + request logging, rate limiting
    modules/
      auth/                       # Magic links, OAuth (Google/Microsoft), onboarding
      scanning/                   # Email ingestion, alerts, scan history queries
      admin/                      # Rules, keywords, execs, org settings, VirusTotal mgmt
    services/
      email-scanning-v2.service.ts      # Core 9-step detection pipeline (1599 lines)
      risk-classification.service.ts    # Risk scoring, victim validation, keyword matching
      alerting.service.ts               # Pushover/Slack/Jira alert dispatching
      virus-total.service.ts            # URL scanning with 7-day cache
      admin.service.ts                  # Custom rules, fraud domains, org config
      integration.service.ts            # OAuth token CRUD
      magic-link.service.ts             # JWT-based magic link generation/verification
      otp.service.ts                    # OTP sessions for 2FA (in-memory)
      email.service.ts                  # Nodemailer SMTP wrapper
      scanning-steps/                   # [Reserved] For future modular step implementations
      email-providers/
        gmail.service.ts                # Gmail API v1 adapter
        outlook.service.ts              # Microsoft Graph v1 adapter
        imap.service.ts                 # IMAP protocol adapter
      oauth/
        google-oauth.service.ts         # OAuth 2.0 flow handler
        microsoft-oauth.service.ts      # Azure AD flow handler
        oauth-config.ts                 # Centralized OAuth config
    workers/
      email-sync.worker.ts        # 60s sync loop: fetch emails → call scanning pipeline
    database/
      prisma.ts                   # PrismaClient singleton with query logging
    middlewares/
      auth.ts                     # Exports: signToken, requireAuth, authAdmin, authOrgMember
    utils/
      url-extractor.ts            # URL parsing from email body/HTML
```

### Data Flow
```
1. User OAuth flow → Gmail/Outlook/IMAP integration stored with accessToken/refreshToken
2. EmailSyncWorker.executeSync() runs every 60s
   - Queries all users with isActive integrations
   - For each integration: provider.fetchEmails() → returns RawEmail[]
   - Extract URLs, parse headers, compute messageHash (for deduplication)
   - Store in EmailScan table with placeholder fields
3. For each new EmailScan: call emailScanningServiceV2.scanEmail()
   - 9-step sequential detection (early exit on insider check)
   - Returns ScanResultV2 { detections[], finalRiskLevel, suggestions[] }
   - Update EmailScan with riskLevel, detections, suggestions (JSON strings)
4. Alert routing:
   - Check orgId alert settings (Pushover key, Slack webhook, Jira config)
   - If riskLevel ≠ 'SAFE': alertingService.send*Alert()
5. Frontend queries: GET /scan/history (filters by orgId, riskLevel, dateRange)
```

### 9-Step Scanning Pipeline (email-scanning-v2.service.ts)
1. **Victim Validation**: Is sender domain internal (known employee)? → Early exit if YES (insider)
2. **VIP Spoof Detection**: Fuzzy match sender name vs organization executives → CRITICAL risk
3. **Blocklist Checking**: Is sender domain in custom fraud domains? → HIGH risk
4. **Domain Age Analysis**: WHOIS lookup → new domains → CRITICAL risk
5. **URL Scanning**: VirusTotal scan all URLs (cache 7 days) → HIGH/MEDIUM risk
6. **Short URL Detection**: Detect t.co, bit.ly, tinyurl → MEDIUM risk
7. **Email Authentication**: SPF/DKIM/DMARC parsing from headers → HIGH risk
8. **Keyword Matching**: Check body vs custom risk keywords per org → CRITICAL/HIGH/MEDIUM
9. **Regex Patterns**: Check body for phishing patterns (credential theft, urgency, etc.)

Each step returns `DetectionItem { type, riskLevel, details }`. Final risk = weighted aggregate.


### Frontend Structure
```
Frontend/
  src/
    components/
      Auth/        # Login, registration, onboarding flows
      Common/      # Header, sidebar, role-based routing
      Scanning/    # Email submission UI
      Admin/       # Rules, keywords, org settings management
      Dashboard/   # Analytics & scan history
    pages/         # Page-level components with business logic
    store/         # Zustand state (authStore, scanStore, superAdminStore)
    services/      # API client (axios-based)
```

---

## Critical Developer Workflows

### Local Development (All 3 Services)

**Terminal 1 - Backend**
```bash
cd Backend
npm run dev          # Starts on http://localhost:8000 with nodemon
```

**Terminal 2 - Frontend**
```bash
cd Frontend
npm run dev          # Starts on http://localhost:3000 (Vite)
```

**Terminal 3 - Email Sync Worker** (Optional for testing live sync)
```bash
cd Backend
# Single scheduler + 1 worker process
npm run worker:scheduler

# OR run full distributed worker pool (1 scheduler + 8 concurrent workers):
npm run workers:all

# OR run specific worker instance
npm run worker:1  # Worker ID 1 with CONCURRENCY=5
```

**Worker Architecture**: 
- `npm run dev` runs the app normally (no worker-specific behavior)
- `WORKER_MODE=true` environment variable activates distributed worker mode
- Each worker identified by `WORKER_ID` (1-8), processes up to `WORKER_CONCURRENCY` emails concurrently
- Scheduler process distributes email scan jobs across worker pool every 60 seconds

### Database Setup
```bash
cd Backend
npm run db:setup              # Runs all pending Prisma migrations
npm run db:init-admin         # Interactive: creates SUPER_ADMIN user
npx prisma studio            # GUI browser at http://localhost:5555 (view/edit data live)
```

### Building for Production
```bash
# Backend: TypeScript → JavaScript
cd Backend && npm run build   # Output: dist/ folder (run with: node dist/index.js)

# Frontend: React → Vite optimized bundle
cd Frontend && npm run build  # Output: dist/ folder
cd Frontend && npm run preview # Test production build locally
```

### Common Commands

| Command | Purpose | Notes |
|---------|---------|-------|
| `npm run dev` | Dev server (Backend/Frontend) | Auto-reload via nodemon/Vite |
| `npm run build` | Compile TypeScript | Backend only; check for type errors |
| `npm run db:setup` | Apply migrations | Run once on fresh DB setup |
| `npm run db:init-admin` | Create SUPER_ADMIN | Interactive prompts for email/password |
| `npm run workers:all` | 8 parallel workers | Dev testing; use scheduler for production |


---

## Project-Specific Patterns & Conventions

### 1. **Service Singleton Pattern**
All services export a class + singleton instance:
```typescript
export class MyService {
  async method() { ... }
}
export const myService = new MyService()

// Usage across app
import { myService } from '../services/my.service'
await myService.method()
```
**Examples**: `emailScanningServiceV2`, `alertingService`, `virusTotalService`, `integrationService`, `riskClassificationService`

### 2. **Authentication & Authorization**
- **JWT Token**: Signed with `JWT_SECRET`, expires 24h
- **Roles**: `SUPER_ADMIN`, `ORG_ADMIN` (in frontend), `USER`, `ADMIN`
- **Middleware Stack**:
  - `requireAuth`: Validates JWT, extracts `{ userId, orgId, role }`
  - `authAdmin`: Requires `role === 'ADMIN' || 'SUPER_ADMIN'`
  - `authOrgMember`: Requires valid `orgId` (any authenticated user)
- **Token Claims**: `{ userId, email, role, orgId }` (from [auth.ts](Backend/src/middlewares/auth.ts))
- **Routes Pattern**:
```typescript
import { authAdmin, authOrgMember } from './middlewares/auth'
router.post('/admin-only', authAdmin, controller.method)
router.post('/org-data', authOrgMember, controller.method)
```

### 3. **Multi-Tenant Organization Model**
- Every `User` has `orgId` (Organization foreign key)
- **Critical**: ALL queries must filter by `orgId` for data isolation
```typescript
// ✅ Correct: Filters by orgId
const scans = await prisma.emailScan.findMany({
  where: { orgId: user.orgId }
})

// ❌ Wrong: Missing orgId filter
const scans = await prisma.emailScan.findMany()
```
- Custom rules auto-sync to `OrgFraudDomain` table (step 3 in scanning pipeline)
- Each org can have independent alert configs, keywords, executives, employees

### 4. **Email Scanning Pipeline (email-scanning-v2.service.ts)**
9 sequential detection steps with early termination:
```typescript
async scanEmail(scanId: string, scan: EmailScan): Promise<ScanResultV2> {
  // Step 1: Victim validation → Early exit if internal employee
  // Step 2-9: Detection logic → Return { isInsider, detections[], finalRiskLevel, suggestions[] }
}
```
- Each step returns `DetectionItem[]` with `{ type, riskLevel: 'CRITICAL'|'HIGH'|'MEDIUM'|'SAFE', details }`
- **Early exit**: Step 1 checks if sender is known employee → returns `{ isInsider: true }` if yes
- **Type field**: Distinguishes detection source (VIP_SPOOF, BLOCKLIST, DOMAIN_AGE, URL, SHORT_URL, EMAIL_AUTH, KEYWORD, FRAUD_DOMAIN, REGEX, ATTACHMENT)

### 5. **Risk Scoring & Suggestions**
- `DetectionScore`: Counts `{ critical, high, medium, low }` threat levels
- `AISuggestion[]`: Enum type `'BLOCK'|'WARN'|'QUARANTINE'|'WHITELIST'|'REVIEW'`
- Final risk level = weighted aggregate (`CRITICAL > HIGH > MEDIUM > LOW`)
- Stored in `EmailScan` as JSON strings: `suggestions`, `riskLevel`, `riskScore`
- **Alert Trigger**: Only triggered if `riskLevel !== 'SAFE'`

### 6. **Frontend State Management (Zustand)**
Stores use fetch + caching pattern:
```typescript
// scanStore.ts
const { scans, loading, error, getScanHistory } = useScanStore()
useEffect(() => { getScanHistory(filters) }, [filters])
```
- **No Redux**: Direct mutation via `set()` - simpler for medium projects
- **Stores**: `authStore` (JWT+user), `scanStore` (email history), `superAdminStore` (dashboards), `dataStore` (shared data)
- **Token persistence**: `localStorage.getItem('authToken')` for auto-login on refresh

### 7. **Email Provider Adapters**
Three implementations of same interface:
```typescript
// Each implements fetchEmails() → RawEmail[], sendEmail(to, subject, body)
gmailService.fetchEmails(integration)    // Gmail API v1
outlookService.fetchEmails(integration)  // Microsoft Graph v1
imapService.fetchEmails(integration)     // IMAP protocol
```
- Adapters abstract provider differences; worker iterates all users/integrations
- `RawEmail` interface: `{ id, from, to, subject, date, body, html?, attachments?, headers? }`

### 8. **Caching Strategy**
- **VirusTotal URLs**: 7-day cache in `UrlVtScan` table (see [virus-total.service.ts](Backend/src/services/virus-total.service.ts))
- **Email deduplication**: Hash-based (`messageHash` unique per email to prevent duplicates)
- **VIP spoof**: Fuzzy matching threshold (configurable per executive)

### 9. **Custom Rules → Fraud Domains Auto-Sync**
When admin creates a DOMAIN type rule:
```typescript
// admin.service.ts: createCustomRule(orgId, { type: 'DOMAIN', pattern: 'evil.com', ... })
→ INSERT OrgFraudDomain { orgId, domain: 'evil.com', ruleId }
→ During scan (step 3): Check OrgFraudDomain for sender domain matches
→ If match: Add detection with HIGH risk
→ Alert includes fraudDomainRisk detail
```

**Custom Rule Detection (Step 8 - Keyword Matching)**:
- **DOMAIN rules**: Auto-synced to `OrgFraudDomain` table; checked in step 3 during scanning
- **KEYWORD rules**: Applied in step 8; supports 3 matching strategies:
  - Single-word matching with word boundaries (\b regex)
  - Multi-word phrase substring matching
  - Wildcard patterns (*, ?, []) and regex expressions
- **REGEX rules**: Applied in step 9 with full regex matching
- All rule detections tracked with `type: 'KEYWORD'|'DOMAIN'|'REGEX'` for attribution

### 10. **Error Handling & Logging**
- **Emoji Prefix**: Logs use emoji for visual scanning (`📧`, `🔐`, `✅`, `❌`, `⚠️`, `🎉`)
- **Console.log**: Primary logging (no external logger configured)
- **Backend**: [index.ts](Backend/src/index.ts) validates all required env vars on startup
- **No try-catch nesting**: Use async/await; let errors bubble up to route handlers



---

## Environment Configuration

### Required Variables (Backend)
```
DATABASE_URL=postgresql://user:pass@localhost:5432/phishx
JWT_SECRET=your-32-char-secret-key-min
NODE_ENV=development|production
```

### Optional but Recommended
```
PUSHOVER_API_TOKEN=token          # Alert notifications
PUSHOVER_USER_KEY=userkey
FRONTEND_URL=http://localhost:3000  # For links in alerts
VIRUSTOTAL_API_KEY=vt-key         # URL scanning (free tier: 4 req/min)
SMTP_HOST, SMTP_USER, SMTP_PASSWORD  # Email delivery
GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI  # OAuth
MICROSOFT_CLIENT_ID, MICROSOFT_CLIENT_SECRET, MICROSOFT_REDIRECT_URI  # OAuth
MICROSOFT_TENANT_ID                # Azure AD tenant
REDIS_URL=redis://localhost       # For BullMQ queues (future)
```

**Validation**: See [Backend/src/index.ts](Backend/src/index.ts#L63-L87) for required env validation on startup.


---

## Key Files Reference

| File | Purpose | Notes |
|------|---------|-------|
| [Backend/src/index.ts](Backend/src/index.ts) | App entry, routes, middleware | Rate limiting, logging, env validation |
| [Backend/src/services/email-scanning-v2.service.ts](Backend/src/services/email-scanning-v2.service.ts) | 9-step detection pipeline | 1599 lines; core scanning logic |
| [Backend/src/services/risk-classification.service.ts](Backend/src/services/risk-classification.service.ts) | Risk scoring & victim validation | Victim check, detection signals, keyword matching |
| [Backend/src/services/admin.service.ts](Backend/src/services/admin.service.ts) | Custom rules, fraud domains, org config | Auto-sync to OrgFraudDomain |
| [Backend/src/services/alerting.service.ts](Backend/src/services/alerting.service.ts) | Pushover/Slack/Jira alerts | Pushover is primary; others optional |
| [Backend/src/services/virus-total.service.ts](Backend/src/services/virus-total.service.ts) | URL scanning with caching | 7-day cache in UrlVtScan table |
| [Backend/src/services/integration.service.ts](Backend/src/services/integration.service.ts) | Integration CRUD for OAuth tokens | Token refresh, activation/deactivation |
| [Backend/src/services/magic-link.service.ts](Backend/src/services/magic-link.service.ts) | Magic link generation/verification | 15-min expiry, uses JWT internally |
| [Backend/src/workers/email-sync.worker.ts](Backend/src/workers/email-sync.worker.ts) | 60s sync cycle | Fetches emails, handles rate limits |
| [Backend/src/middlewares/auth.ts](Backend/src/middlewares/auth.ts) | JWT auth + role checks | signToken, requireAuth, authAdmin, authOrgMember |
| [Backend/src/database/prisma.ts](Backend/src/database/prisma.ts) | PrismaClient singleton | Logging enabled for all queries |
| [Backend/prisma/schema.prisma](Backend/prisma/schema.prisma) | Database schema | 241 lines; Organization, User, Integration, EmailScan, etc. |
| [Frontend/src/store/authStore.ts](Frontend/src/store/authStore.ts) | Auth state (JWT, user, role) | Zustand store with localStorage persistence |
| [Frontend/src/store/scanStore.ts](Frontend/src/store/scanStore.ts) | Scan history & filtering | Caches results, supports riskLevel/dateRange filters |
| [Frontend/src/pages/ScanHistory.tsx](Frontend/src/pages/ScanHistory.tsx) | Main scanning UI | Email submission, results, CSV export |
| [Frontend/src/pages/Onboarding.tsx](Frontend/src/pages/Onboarding.tsx) | 3-step user signup | Email verify → Set password → Connect provider |
| [Frontend/src/services/api.ts](Frontend/src/services/api.ts) | API client (axios wrapper) | Handles token injection in requests |


---

## Recent Features & Fixes

### Analytics: Top Users by Malicious Emails
The admin analytics dashboard includes a feature (`GET /admin/analytics/top-users-by-risk`) that displays the **top 20 users receiving the most malicious (HIGH + CRITICAL risk) emails** in the organization. This helps security teams identify vulnerable team members.

**Response includes**:
- Total malicious email count per user
- Breakdown by CRITICAL vs HIGH risk counts
- Up to 5 most recent malicious emails per user
- Sorted by total malicious email count

### Custom Rules Detection Enhancement
All custom rule types (DOMAIN, KEYWORD, REGEX) are now properly detected during email scanning:
- **DOMAIN rules**: Auto-synced to `OrgFraudDomain` table; checked during step 3 (Blocklist)
- **KEYWORD rules**: Matched during step 8 with 3 strategies (word-boundary, phrase, wildcard/regex)
- **REGEX rules**: Full regex matching in step 9

---

## Common Debugging Patterns

### Email sync not picking up emails?
1. Check `connected: true` in User table
2. Check Integration table: `isActive: true` and valid `accessToken`
3. Check email provider rate limits (Outlook: 10 req/min default)
4. Backend logs: Search for `[DEBUG] Total emails in database`

### Scans not appearing in frontend?
1. Clear auth token: Log out, check `localStorage.token` is gone
2. Verify API endpoint: DevTools Network tab, check response
3. Check org filter: `useAuthStore().user.orgId` must match scan's `orgId`

### Alerts not sending?
1. Check `PUSHOVER_API_TOKEN` and `PUSHOVER_USER_KEY` in .env
2. Verify org settings: `AlertIntegration` row exists
3. Scan must have `riskLevel` ≠ 'SAFE' to trigger alert

### TypeScript errors?
1. `npm run build` in Backend to check all files
2. Check Prisma schema: `npx prisma generate` after schema changes
3. Frontend: `npm run lint` with eslint config

---

## API Route Structure

### Auth Routes (`/auth`)
- `POST /auth/admin-signup` - Create admin user with org
- `POST /auth/admin-login` - Admin/Super Admin login
- `POST /auth/super-admin-login` - Super Admin login
- `POST /auth/invite-user` - Invite org member
- `POST /auth/verify-email` - Verify magic link token
- `POST /auth/set-password` - Set password (onboarding step 1)
- `POST /auth/connect-email-service` - Connect provider (onboarding step 2)
- `GET /auth/google/oauth` - Initiate Google OAuth
- `POST /auth/google/callback` - Google OAuth callback
- `GET /auth/microsoft/oauth` - Initiate Microsoft OAuth
- `POST /auth/microsoft/callback` - Microsoft OAuth callback
- `GET /auth/integrations` - List user's email integrations
- `POST /auth/integrations/:id/disconnect` - Disconnect integration

### Scanning Routes (`/scan`) - Protected with authAdmin
- `POST /scan/email` - Ingest email for scanning
- `GET /scan/lookup` - Lookup scan by messageHash
- `POST /scan/alerts` - Trigger alerts for scan
- `GET /scan/results/:scanId` - Get detailed scan results
- `GET /scan/history` - Get scan history with filters (riskLevel, dateRange, org)
- `GET /scan/stats` - Get scan statistics

### Admin Routes (`/admin`) - Protected with authAdmin
- `POST /admin/rules` - Create custom rule
- `GET /admin/rules` - List rules
- `PUT /admin/rules/:ruleId` - Update rule
- `DELETE /admin/rules/:ruleId` - Delete rule
- `POST /admin/keywords` - Add risk keyword
- `GET /admin/keywords` - List org keywords
- `DELETE /admin/keywords/:id` - Delete keyword
- `GET /admin/executives` - List org executives
- `POST /admin/executives` - Add executive
- `PUT /admin/executives/:id` - Update executive
- `DELETE /admin/executives/:id` - Delete executive
- `GET /admin/employees` - List org employees
- `POST /admin/employees` - Add employee
- `DELETE /admin/employees/:id` - Delete employee
- `GET /admin/org-settings` - Get org config
- `PUT /admin/org-settings` - Update org config
- `GET /admin/analytics/top-users-by-risk` - Get top 20 users receiving malicious emails (HIGH+CRITICAL risk)
- `POST /virus-total/scan-url` - Scan URL with VirusTotal
- `GET /virus-total/stats` - Get VirusTotal cache stats

---

## Database Schema Highlights

### Key Tables for Development
- **Organization**: `id, name, domain, status, logo, createdAt`
- **User**: `id, email, role, orgId, connected, passwordHash, pushoverUserKey`
- **Integration**: `userId, orgId, provider, accessToken, refreshToken, isActive`
- **EmailScan**: `id, orgId, from, to, subject, riskLevel, detections, suggestions, createdAt`
- **CustomRule**: `orgId, type (DOMAIN/KEYWORD/REGEX), pattern, riskLevel`
- **OrgFraudDomain**: `orgId, domain, ruleId` (auto-synced from CustomRule)
- **OrgExecutive**: `orgId, name, email` (for VIP spoof detection)
- **OrgEmployee**: `orgId, email, domain` (for victim validation)
- **RiskKeyword**: `orgId, keyword, level` (for keyword matching)
- **UrlVtScan**: `url, lastScanned, response` (7-day cache for VirusTotal)

### Multi-Tenancy Critical Constraint
Every write query must include `orgId`. Prisma middleware or explicit filters prevent data leakage:
```typescript
// ❌ WRONG - No orgId filter
const scans = await prisma.emailScan.findMany()

// ✅ CORRECT - Always filter by orgId
const scans = await prisma.emailScan.findMany({ where: { orgId } })
```

---

## Testing Tips

### Manual Email Submission via API
```bash
curl -X POST http://localhost:8000/scan/email \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "from": "attacker@phishing.com",
    "to": "user@company.com",
    "subject": "Click here for urgent action",
    "body": "Verify password: ...",
    "html": "<a href=\"http://malicious.com\">Verify</a>"
  }'
```

### Debugging Email Sync Worker
1. Check logs: Look for `📧 Email Sync Worker started`
2. Monitor sync intervals: Logs show fetch count every minute
3. Enable query logging: PrismaClient logs all DB operations to console
4. Check rate limits: Logs show `⚠️ Rate limit exceeded` with backoff duration

### Testing Multi-Tenant Isolation
1. Create 2 organizations with separate admins
2. Submit scan from org A → Verify only org A admin sees it
3. Query `/scan/history` from org B → Must return empty or org B scans only
4. Frontend: Check `useAuthStore().user.orgId` matches queried scan's `orgId`

---

## Common Extension Points

### Adding a New Detection Step
1. Add step logic to [email-scanning-v2.service.ts](Backend/src/services/email-scanning-v2.service.ts)
2. Return `DetectionItem[]` with `type` (e.g., 'NEW_DETECTION') and `riskLevel`
3. Update `ScanResultV2` interface if new risk type needed
4. Detection auto-aggregates to final risk level via `DetectionScore`

### Adding a New Email Provider
1. Create `new-provider.service.ts` in `src/services/email-providers/`
2. Implement `fetchEmails(integration): Promise<RawEmail[]>`
3. Register in [email-sync.worker.ts](Backend/src/workers/email-sync.worker.ts)
4. Add OAuth config in `src/services/oauth/oauth-config.ts` if needed

### Adding a New Alert Channel
1. Implement method in [alerting.service.ts](Backend/src/services/alerting.service.ts)
2. Call from scanning pipeline when `riskLevel !== 'SAFE'`
3. Add config fields to Organization/User models in Prisma schema
4. Frontend: Add toggle in [OrgAdminSecuritySettings.tsx](Frontend/src/pages/OrgAdminSecuritySettings.tsx)



| Service | Provider | API | Purpose | Rate Limit |
|---------|----------|-----|---------|------------|
| **Gmail** | Google OAuth 2.0 | `https://www.googleapis.com/gmail/v1/` | Email fetch, send | 500k/day |
| **Outlook** | Microsoft Azure AD | `https://graph.microsoft.com/v1.0/` | Email fetch, send | 10 req/min default |
| **IMAP** | Self-hosted | IMAP protocol (143, 993) | Generic email | Depends on server |
| **VirusTotal** | VirusTotal | `https://www.virustotal.com/api/v3/` | URL scanning | 4 req/min (free) |
| **Pushover** | Pushover | `https://api.pushover.net/1/messages.json` | Mobile alerts | 7200 msg/hour |
| **Slack** | Slack Webhooks | Org-specific webhook URL | Channel alerts | Custom |
| **Jira** | Jira REST API | `{baseUrl}/rest/api/3/issue` | Ticket creation | Auth-based |

---

## Code Quality & Standards

- **Language**: TypeScript (strict mode enabled)
- **Formatting**: No ESLint in committed config; use IDE formatter
- **Testing**: No test framework configured (add Jest/Vitest for CI)
- **Logging**: Console logs with emoji prefix (📧, 🔐, ✅, ❌, ⚠️)
- **Commits**: Descriptive messages; reference docs in PRs
- **DB Migrations**: Versioned in `prisma/migrations/`; auto-run on startup

---

## Known Limitations & TODOs

1. **No Redis queue**: BullMQ imported but unused; planned for scaling
2. **No rate limit persistence**: RateLimiter uses in-memory Map
3. **No test suite**: Add Jest before production
4. **Email provider tokens**: Refresh logic incomplete for Outlook
5. **Jira integration**: Requires manual config; no auto-discovery

---

## Rapid Onboarding Checklist

- [ ] Clone repo & install: `cd Backend && npm install`, `cd Frontend && npm install`
- [ ] Set up .env with DATABASE_URL, JWT_SECRET
- [ ] `npm run db:setup && npm run db:init-admin` in Backend
- [ ] Run 3 terminals: `npm run dev` (Backend & Frontend), worker optional
- [ ] Test auth: Go to http://localhost:3000, log in with admin credentials
- [ ] Test scan: Submit email via UI → Check Frontend scan history
- [ ] Read [IMPLEMENTATION_COMPLETE.md](IMPLEMENTATION_COMPLETE.md) for domain rule auto-sync details
