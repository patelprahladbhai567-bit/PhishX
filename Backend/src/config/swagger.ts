import swaggerJsdoc from "swagger-jsdoc"

const options = {
  definition: {
    openapi: "3.1.0",
    info: {
      title: "PhishX - Enterprise Phishing Detection API",
      version: "2.0.0",
      description: "Advanced email phishing detection and security scanning platform with multi-tenant support, real-time analysis, and intelligent alerting",
      contact: {
        name: "Security Team",
        email: "security@company.com",
        url: "https://phishx.com",
      },
      license: {
        name: "MIT",
        url: "https://opensource.org/licenses/MIT",
      },
      "x-logo": {
        url: "https://phishx.com/logo.png",
        altText: "PhishX Logo",
      },
    },
    externalDocs: {
      description: "PhishX Documentation",
      url: "https://docs.phishx.com",
    },
    servers: [
      {
        url: "http://localhost:8000",
        description: "Development API Server",
        variables: {
          protocol: {
            enum: ["http", "https"],
            default: "http",
          },
        },
      },
      {
        url: "http://localhost:4000",
        description: "Swagger UI Documentation Server",
      },
      {
        url: "https://api.phishx.com",
        description: "Production API Server",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "JWT Bearer token authentication. Token expires in 24 hours.",
        },
      },
      schemas: {
        ErrorResponse: {
          type: "object",
          required: ["error", "statusCode"],
          properties: {
            error: { 
              type: "string", 
              example: "Invalid token",
              description: "Error message describing what went wrong",
            },
            statusCode: { 
              type: "number", 
              example: 401,
              description: "HTTP status code",
            },
            timestamp: { 
              type: "string", 
              format: "date-time",
              example: "2025-12-26T08:43:44.788Z",
              description: "When the error occurred",
            },
            details: {
              type: "object",
              description: "Additional error details (optional)",
            },
          },
        },
        SuccessResponse: {
          type: "object",
          required: ["success"],
          properties: {
            success: { 
              type: "boolean", 
              example: true,
              description: "Indicates if the request was successful",
            },
            message: { 
              type: "string", 
              example: "Operation completed successfully",
              description: "Human-readable success message",
            },
            data: {
              type: "object",
              description: "Response payload data",
            },
          },
        },
        Organization: {
          type: "object",
          required: ["id", "name", "status"],
          properties: {
            id: { 
              type: "string", 
              format: "uuid",
              example: "550e8400-e29b-41d4-a716-446655440000",
              description: "Unique organization identifier",
            },
            name: { 
              type: "string", 
              example: "Acme Corporation",
              description: "Organization display name",
            },
            domain: { 
              type: "string", 
              example: "acme.com",
              description: "Primary organizational domain",
            },
            email: { 
              type: "string", 
              format: "email",
              example: "security@acme.com",
              description: "Primary contact email",
            },
            phone: { 
              type: "string", 
              example: "+1-555-123-4567",
              description: "Contact phone number",
            },
            address: { 
              type: "string", 
              example: "123 Business St",
              description: "Street address",
            },
            city: { 
              type: "string", 
              example: "San Francisco",
            },
            country: { 
              type: "string", 
              example: "United States",
            },
            logo: { 
              type: "string", 
              format: "uri",
              description: "URL to organization logo",
            },
            status: { 
              type: "string", 
              enum: ["ACTIVE", "INACTIVE", "SUSPENDED"],
              example: "ACTIVE",
              description: "Organization operational status",
            },
            description: { 
              type: "string",
              description: "Organization description",
            },
            userCount: { 
              type: "number", 
              example: 42,
              description: "Total number of users",
            },
            adminCount: { 
              type: "number", 
              example: 3,
              description: "Number of admin users",
            },
            activeCount: { 
              type: "number", 
              example: 38,
              description: "Number of active users",
            },
            createdAt: { 
              type: "string", 
              format: "date-time",
              description: "Creation timestamp",
            },
            updatedAt: { 
              type: "string", 
              format: "date-time",
              description: "Last update timestamp",
            },
          },
        },
        User: {
          type: "object",
          required: ["id", "email", "role", "orgId"],
          properties: {
            id: { 
              type: "string", 
              format: "uuid",
              description: "Unique user identifier",
            },
            email: { 
              type: "string", 
              format: "email",
              example: "admin@acme.com",
              description: "User email address",
            },
            name: { 
              type: "string", 
              example: "John Administrator",
              description: "Full name",
            },
            role: { 
              type: "string", 
              enum: ["SUPER_ADMIN", "ADMIN", "USER"],
              example: "ADMIN",
              description: "User role/privilege level",
            },
            status: { 
              type: "string", 
              enum: ["ACTIVE", "INACTIVE"],
              example: "ACTIVE",
            },
            orgId: { 
              type: "string", 
              format: "uuid",
              description: "Parent organization ID",
            },
            connected: { 
              type: "boolean", 
              example: true,
              description: "Whether user has connected email provider",
            },
            pushoverUserKey: {
              type: "string",
              description: "Pushover user key for notifications (optional)",
            },
            createdAt: { 
              type: "string", 
              format: "date-time",
            },
            updatedAt: { 
              type: "string", 
              format: "date-time",
            },
          },
        },
        AdminLoginRequest: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: { 
              type: "string", 
              format: "email", 
              example: "admin@phishx.com",
              description: "Admin email address",
            },
            password: { 
              type: "string", 
              example: "Admin@123456",
              description: "Password (minimum 8 characters)",
            },
          },
        },
        AdminLoginResponse: {
          type: "object",
          properties: {
            success: { 
              type: "boolean", 
              example: true,
            },
            message: { 
              type: "string", 
              example: "Admin login successful",
            },
            token: { 
              type: "string",
              format: "jwt",
              example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
              description: "JWT bearer token (24h expiry)",
            },
            user: {
              type: "object",
              properties: {
                id: { type: "string", format: "uuid" },
                email: { type: "string", format: "email" },
                name: { type: "string" },
                role: { type: "string", enum: ["ADMIN", "SUPER_ADMIN"] },
                orgId: { type: "string", format: "uuid" },
              },
            },
          },
        },
        SuperAdminCreateRequest: {
          type: "object",
          required: ["email", "password", "name"],
          properties: {
            email: { 
              type: "string", 
              format: "email", 
              example: "newadmin@company.com",
              description: "Super admin email (must be unique)",
            },
            password: { 
              type: "string", 
              minLength: 8,
              example: "SecurePassword123!",
              description: "Password with minimum 8 characters",
            },
            name: { 
              type: "string", 
              example: "New Super Admin",
              description: "Full name",
            },
          },
        },
        SuperAdminResponse: {
          type: "object",
          properties: {
            id: { 
              type: "string", 
              format: "uuid",
              example: "550e8400-e29b-41d4-a716-446655440000",
            },
            email: { 
              type: "string", 
              format: "email",
              example: "newadmin@company.com",
            },
            name: { 
              type: "string", 
              example: "New Super Admin",
            },
            role: { 
              type: "string", 
              enum: ["SUPER_ADMIN"],
              example: "SUPER_ADMIN",
            },
            createdAt: { 
              type: "string", 
              format: "date-time",
            },
          },
        },
        EmailScan: {
          type: "object",
          required: ["id", "from", "to", "subject", "riskLevel"],
          properties: {
            id: { 
              type: "string", 
              format: "uuid",
              description: "Unique scan identifier",
            },
            userId: { 
              type: "string", 
              format: "uuid",
              description: "User who submitted the email",
            },
            orgId: {
              type: "string",
              format: "uuid",
              description: "Organization this email belongs to",
            },
            integrationId: { 
              type: "string", 
              format: "uuid",
              description: "Email provider integration used",
            },
            provider: {
              type: "string",
              enum: ["GMAIL", "OUTLOOK", "IMAP"],
              example: "GMAIL",
              description: "Email provider type",
            },
            from: { 
              type: "string",
              format: "email",
              example: "sender@example.com",
              description: "Email sender address",
            },
            to: { 
              type: "string",
              format: "email",
              example: "recipient@company.com",
              description: "Email recipient address",
            },
            subject: { 
              type: "string",
              example: "Urgent: Verify Your Account",
              description: "Email subject line",
            },
            body: { 
              type: "string",
              description: "Email body text (truncated)",
            },
            html: { 
              type: "string",
              description: "HTML version of email body",
            },
            messageHash: { 
              type: "string",
              description: "Unique hash for deduplication",
            },
            status: { 
              type: "string", 
              enum: ["PENDING", "PROCESSING", "COMPLETED", "FAILED"],
              example: "COMPLETED",
              description: "Scan processing status",
            },
            riskLevel: { 
              type: "string", 
              enum: ["SAFE", "MEDIUM", "HIGH", "CRITICAL"],
              example: "HIGH",
              description: "Overall risk assessment level",
            },
            riskScore: { 
              type: "number",
              minimum: 0,
              maximum: 100,
              example: 75,
              description: "Numerical risk score (0-100)",
            },
            isInsider: { 
              type: "boolean",
              example: false,
              description: "Whether email is from known internal employee",
            },
            vipSpoofRisk: { 
              type: "string",
              enum: ["SAFE", "CRITICAL"],
              description: "VIP/executive spoof detection result",
            },
            blocklistRisk: { 
              type: "string",
              enum: ["SAFE", "HIGH"],
              description: "Known fraud domain detection",
            },
            domainAgeRisk: { 
              type: "string",
              enum: ["SAFE", "CRITICAL"],
              description: "Domain age analysis result",
            },
            domainAge: { 
              type: "number",
              example: 2,
              description: "Domain age in days",
            },
            urlScanRisk: { 
              type: "string",
              enum: ["SAFE", "MEDIUM", "HIGH"],
              description: "VirusTotal URL scanning result",
            },
            shortUrlRisk: { 
              type: "string",
              enum: ["SAFE", "MEDIUM"],
              description: "Short URL detection (bit.ly, t.co, etc)",
            },
            fraudDomainRisk: { 
              type: "string",
              enum: ["SAFE", "HIGH"],
              description: "Custom fraud domain rule match",
            },
            authRisk: { 
              type: "string",
              enum: ["SAFE", "HIGH"],
              description: "SPF/DKIM/DMARC authentication result",
            },
            spfResult: { 
              type: "string",
              example: "FAIL",
              description: "SPF check result",
            },
            dkimResult: { 
              type: "string",
              example: "PASS",
              description: "DKIM check result",
            },
            dmarcResult: { 
              type: "string",
              example: "NONE",
              description: "DMARC check result",
            },
            keywordRisk: { 
              type: "string",
              enum: ["SAFE", "CRITICAL", "HIGH", "MEDIUM"],
              description: "Risk keyword matching result",
            },
            regexRisk: { 
              type: "string",
              enum: ["SAFE", "MEDIUM", "HIGH"],
              description: "Custom regex pattern detection",
            },
            suggestions: { 
              type: "array",
              items: {
                type: "string",
                enum: ["BLOCK", "WARN", "QUARANTINE", "WHITELIST", "REVIEW"],
              },
              example: ["BLOCK", "QUARANTINE"],
              description: "Recommended security actions",
            },
            detectionScore: {
              type: "object",
              properties: {
                critical: { type: "number", example: 2 },
                high: { type: "number", example: 1 },
                medium: { type: "number", example: 0 },
                low: { type: "number", example: 0 },
              },
              description: "Count of detections by severity",
            },
            emailDate: { 
              type: "string", 
              format: "date-time",
              description: "When email was sent",
            },
            scannedAt: { 
              type: "string", 
              format: "date-time",
              description: "When PhishX scanned the email",
            },
            createdAt: { 
              type: "string", 
              format: "date-time",
            },
            updatedAt: { 
              type: "string", 
              format: "date-time",
            },
          },
        },
        DetectionItem: {
          type: "object",
          required: ["type", "riskLevel", "details"],
          properties: {
            type: {
              type: "string",
              enum: [
                "VIP_SPOOF",
                "BLOCKLIST",
                "DOMAIN_AGE",
                "URL",
                "SHORT_URL",
                "EMAIL_AUTH",
                "KEYWORD",
                "FRAUD_DOMAIN",
                "REGEX",
                "ATTACHMENT",
              ],
              description: "Type of detection triggered",
            },
            riskLevel: {
              type: "string",
              enum: ["SAFE", "CRITICAL", "HIGH", "MEDIUM"],
              description: "Risk severity level for this detection",
            },
            details: {
              type: "object",
              description: "Detection-specific details (format varies by type)",
            },
          },
        },
        Alert: {
          type: "object",
          required: ["id", "scanId", "riskLevel", "status"],
          properties: {
            id: { 
              type: "string", 
              format: "uuid",
            },
            scanId: { 
              type: "string", 
              format: "uuid",
              description: "Associated email scan",
            },
            userId: { 
              type: "string", 
              format: "uuid",
              description: "User who will be notified",
            },
            orgId: { 
              type: "string", 
              format: "uuid",
              description: "Organization context",
            },
            riskLevel: { 
              type: "string", 
              enum: ["MEDIUM", "HIGH", "CRITICAL"],
              example: "CRITICAL",
              description: "Alert severity",
            },
            subject: { 
              type: "string",
              example: "Phishing Email Alert",
              description: "Alert title",
            },
            from: { 
              type: "string",
              format: "email",
              description: "Suspicious sender email",
            },
            message: { 
              type: "string",
              description: "Alert message body",
            },
            status: { 
              type: "string", 
              enum: ["ACTIVE", "READ", "DISMISSED"],
              example: "ACTIVE",
            },
            readAt: { 
              type: "string", 
              format: "date-time",
              nullable: true,
            },
            createdAt: { 
              type: "string", 
              format: "date-time",
            },
            updatedAt: { 
              type: "string", 
              format: "date-time",
            },
          },
        },
        CustomRule: {
          type: "object",
          required: ["id", "orgId", "name", "type", "pattern"],
          properties: {
            id: { 
              type: "string", 
              format: "uuid",
            },
            orgId: { 
              type: "string", 
              format: "uuid",
              description: "Organization that owns this rule",
            },
            name: { 
              type: "string",
              example: "CEO Fraud Prevention",
              description: "Rule display name",
            },
            type: { 
              type: "string", 
              enum: ["KEYWORD", "REGEX", "DOMAIN"],
              example: "KEYWORD",
              description: "Rule matching type",
            },
            pattern: { 
              type: "string",
              example: "wire transfer|urgent action",
              description: "Pattern to match against emails",
            },
            severity: { 
              type: "string", 
              enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
              example: "HIGH",
              description: "Risk level if rule matches",
            },
            action: {
              type: "string",
              enum: ["FLAG", "BLOCK", "QUARANTINE"],
              default: "FLAG",
              description: "Action to take when rule matches",
            },
            isActive: { 
              type: "boolean", 
              example: true,
            },
            createdBy: { 
              type: "string", 
              format: "uuid",
              description: "User who created the rule",
            },
            createdAt: { 
              type: "string", 
              format: "date-time",
            },
            updatedAt: { 
              type: "string", 
              format: "date-time",
            },
          },
        },
        RiskKeyword: {
          type: "object",
          required: ["id", "orgId", "keyword", "level"],
          properties: {
            id: { 
              type: "string", 
              format: "uuid",
            },
            orgId: { 
              type: "string", 
              format: "uuid",
            },
            keyword: { 
              type: "string",
              example: "urgent action required",
              description: "Phishing indicator keyword",
            },
            level: { 
              type: "string", 
              enum: ["CRITICAL", "HIGH", "MEDIUM"],
              example: "CRITICAL",
              description: "Risk level if keyword detected",
            },
            wordCount: { 
              type: "number", 
              example: 1,
              description: "Number of words in keyword",
            },
            isActive: { 
              type: "boolean", 
              example: true,
            },
            createdBy: { 
              type: "string", 
              format: "uuid",
            },
            createdAt: { 
              type: "string", 
              format: "date-time",
            },
            updatedAt: { 
              type: "string", 
              format: "date-time",
            },
          },
        },
        HighProfileExecutive: {
          type: "object",
          required: ["id", "orgId", "email", "name", "title"],
          properties: {
            id: { 
              type: "string", 
              format: "uuid",
            },
            orgId: { 
              type: "string", 
              format: "uuid",
            },
            email: { 
              type: "string", 
              format: "email",
              example: "ceo@company.com",
              description: "Executive email address",
            },
            name: { 
              type: "string",
              example: "John CEO",
              description: "Executive full name",
            },
            title: { 
              type: "string",
              example: "Chief Executive Officer",
              description: "Executive title/position",
            },
            matchThreshold: { 
              type: "number", 
              minimum: 0, 
              maximum: 100, 
              example: 70,
              description: "Fuzzy match threshold (0-100)",
            },
            isActive: { 
              type: "boolean", 
              example: true,
            },
            createdBy: { 
              type: "string", 
              format: "uuid",
            },
            createdAt: { 
              type: "string", 
              format: "date-time",
            },
            updatedAt: { 
              type: "string", 
              format: "date-time",
            },
          },
        },
        Employee: {
          type: "object",
          required: ["id", "orgId", "email"],
          properties: {
            id: { 
              type: "string", 
              format: "uuid",
            },
            orgId: { 
              type: "string", 
              format: "uuid",
            },
            email: { 
              type: "string",
              format: "email",
              example: "employee@company.com",
              description: "Employee email address",
            },
            name: { 
              type: "string",
              example: "John Employee",
              description: "Employee full name",
            },
            isActive: { 
              type: "boolean", 
              example: true,
            },
            createdAt: { 
              type: "string", 
              format: "date-time",
            },
            updatedAt: { 
              type: "string", 
              format: "date-time",
            },
          },
        },
        UrlVtScan: {
          type: "object",
          required: ["id", "url"],
          properties: {
            id: { 
              type: "string", 
              format: "uuid",
            },
            url: { 
              type: "string", 
              format: "uri",
              example: "https://example.com",
              description: "URL that was scanned",
            },
            analysisId: { 
              type: "string",
              description: "VirusTotal analysis ID",
            },
            maliciousCount: { 
              type: "number", 
              example: 0,
              description: "Number of AV engines detecting malicious",
            },
            suspiciousCount: { 
              type: "number", 
              example: 0,
              description: "Number of AV engines detecting suspicious",
            },
            harmlessCount: { 
              type: "number", 
              example: 50,
              description: "Number of AV engines detecting harmless",
            },
            undetectedCount: { 
              type: "number", 
              example: 10,
              description: "Number of AV engines with no detection",
            },
            isMalicious: { 
              type: "boolean", 
              example: false,
            },
            isSuspicious: { 
              type: "boolean", 
              example: false,
            },
            lastAnalysisDate: { 
              type: "string", 
              format: "date-time",
              nullable: true,
              description: "When VirusTotal last analyzed URL",
            },
            vtResultCached: { 
              type: "string", 
              format: "date-time",
              description: "When cache expires (7 days)",
            },
            createdAt: { 
              type: "string", 
              format: "date-time",
            },
            updatedAt: { 
              type: "string", 
              format: "date-time",
            },
          },
        },
        OrgFraudDomain: {
          type: "object",
          required: ["id", "orgId", "domain"],
          properties: {
            id: { 
              type: "string", 
              format: "uuid",
            },
            orgId: { 
              type: "string", 
              format: "uuid",
            },
            domain: { 
              type: "string",
              example: "evil-company.com",
              description: "Known fraud domain",
            },
            source: {
              type: "string",
              enum: ["CUSTOM_RULE", "IMPORTED", "DETECTED"],
              default: "CUSTOM_RULE",
              description: "Source of domain entry",
            },
            ruleId: { 
              type: "string", 
              format: "uuid",
              description: "Associated custom rule (if auto-synced)",
            },
            severity: { 
              type: "string", 
              enum: ["LOW", "MEDIUM", "HIGH"],
              default: "HIGH",
            },
            description: { 
              type: "string",
              description: "Why this domain is flagged",
            },
            isActive: { 
              type: "boolean", 
              example: true,
            },
            createdAt: { 
              type: "string", 
              format: "date-time",
            },
            updatedAt: { 
              type: "string", 
              format: "date-time",
            },
          },
        },
        Integration: {
          type: "object",
          required: ["id", "userId", "orgId", "provider"],
          properties: {
            id: { 
              type: "string", 
              format: "uuid",
            },
            userId: { 
              type: "string", 
              format: "uuid",
              description: "User who connected this provider",
            },
            orgId: { 
              type: "string", 
              format: "uuid",
            },
            provider: { 
              type: "string",
              enum: ["GMAIL", "OUTLOOK", "IMAP"],
              example: "GMAIL",
              description: "Email provider type",
            },
            providerUserId: { 
              type: "string",
              description: "User ID at the email provider",
            },
            email: { 
              type: "string",
              format: "email",
              description: "Email address from provider",
            },
            isActive: { 
              type: "boolean", 
              example: true,
              description: "Whether integration is currently active",
            },
            tokenExpiresAt: { 
              type: "string", 
              format: "date-time",
              nullable: true,
              description: "OAuth token expiration (if applicable)",
            },
            createdAt: { 
              type: "string", 
              format: "date-time",
            },
            updatedAt: { 
              type: "string", 
              format: "date-time",
            },
          },
        },
        Analytics: {
          type: "object",
          properties: {
            summary: {
              type: "object",
              properties: {
                totalUsers: { 
                  type: "number",
                  example: 42,
                  description: "Total users in organization",
                },
                activeUsers: { 
                  type: "number",
                  example: 38,
                  description: "Currently active users",
                },
                adminCount: { 
                  type: "number",
                  example: 3,
                  description: "Number of admin users",
                },
                totalScans: { 
                  type: "number",
                  example: 1250,
                  description: "Total emails scanned",
                },
                avgRiskScore: { 
                  type: "number",
                  example: 23.5,
                  description: "Average risk score across all scans",
                },
              },
            },
            riskDistribution: {
              type: "object",
              properties: {
                SAFE: { type: "number", example: 850 },
                MEDIUM: { type: "number", example: 250 },
                HIGH: { type: "number", example: 120 },
                CRITICAL: { type: "number", example: 30 },
              },
              description: "Count of scans by risk level",
            },
            topUsersAtRisk: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  userId: { type: "string", format: "uuid" },
                  name: { type: "string" },
                  email: { type: "string", format: "email" },
                  totalMalicious: { 
                    type: "number",
                    description: "Total HIGH + CRITICAL emails",
                  },
                  critical: { type: "number" },
                  high: { type: "number" },
                  latestRiskAt: { type: "string", format: "date-time" },
                },
              },
              description: "Top 20 users receiving malicious emails",
            },
            detectionTrends: {
              type: "object",
              properties: {
                vipSpoofCount: { type: "number" },
                urlMaliciousCount: { type: "number" },
                domainAgeCount: { type: "number" },
                keywordMatchCount: { type: "number" },
                customRuleCount: { type: "number" },
              },
              description: "Detection method statistics",
            },
          },
        },
        PaginatedResponse: {
          type: "object",
          properties: {
            success: { type: "boolean" },
            data: {
              type: "array",
              items: { type: "object" },
            },
            pagination: {
              type: "object",
              properties: {
                total: { type: "number" },
                limit: { type: "number" },
                offset: { type: "number" },
                hasMore: { type: "boolean" },
              },
            },
          },
        },
      },
    },
    tags: [
      {
        name: "Admin",
        description: "Organization admin and user management",
        externalDocs: {
          description: "Admin API Reference",
          url: "https://docs.phishx.com/admin",
        },
      },
      {
        name: "Super Admin",
        description: "System-level super admin operations (SUPER_ADMIN role required)",
        externalDocs: {
          description: "Super Admin Guide",
          url: "https://docs.phishx.com/super-admin",
        },
      },
      {
        name: "Authentication",
        description: "Login, OAuth, and session management",
      },
      {
        name: "Email Providers",
        description: "OAuth integration with Gmail, Outlook, and IMAP",
      },
      {
        name: "Scanning",
        description: "Email ingestion, analysis, and phishing detection",
      },
      {
        name: "Alerts",
        description: "Security alerts and notifications (Pushover, Slack, Jira)",
      },
      {
        name: "Custom Rules",
        description: "Phishing detection rules (KEYWORD, REGEX, DOMAIN types)",
      },
      {
        name: "Risk Keywords",
        description: "Manage phishing keywords by severity (CRITICAL/HIGH/MEDIUM)",
      },
      {
        name: "Organization Admin",
        description: "Manage executives and employees for spoof detection",
      },
      {
        name: "VirusTotal",
        description: "URL scanning via VirusTotal with 7-day intelligent caching",
      },
      {
        name: "Analytics",
        description: "Organization dashboards, user reports, detection trends",
      },
    ],
  },
  apis: [
    "./src/modules/admin/admin.routes.ts",
    "./src/modules/admin/admin-auth.controller.ts",
    "./src/modules/admin/analytics.controller.ts",
    "./src/modules/admin/keyword.routes.ts",
    "./src/modules/admin/org-admin.routes.ts",
    "./src/modules/admin/virus-total.routes.ts",
    "./src/modules/auth/auth.routes.ts",
    "./src/modules/auth/auth.controller.ts",
    "./src/modules/auth/email-provider.controller.ts",
    "./src/modules/auth/magic-link.controller.ts",
    "./src/modules/auth/unified-onboarding.controller.ts",
    "./src/modules/scanning/scanning.routes.ts",
    "./src/modules/scanning/scanning.controller.ts",
  ],
}

export const swaggerSpec = swaggerJsdoc(options)
