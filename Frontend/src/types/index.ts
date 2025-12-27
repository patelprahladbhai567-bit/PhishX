// Authentication Types
export interface User {
  id: string;
  email: string;
  name: string;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'ORG_MEMBER' | 'admin' | 'user';
  orgId: string;
  avatar?: string;
  phone?: string;
  jobTitle?: string;
  timezone?: string;
}

export interface AuthResponse {
  success: boolean;
  token: string;
  user: User;
  expiresIn: number;
}

export interface LoginPayload {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterPayload {
  email: string;
  password: string;
  confirmPassword: string;
  fullName: string;
  organizationName: string;
  organizationDomain?: string;
  agreeToTerms: boolean;
}

// Scan Types
export type RiskLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type ScanStatus = 'COMPLETED' | 'PROCESSING' | 'FAILED';
export type AuthResult = 'PASS' | 'FAIL' | 'NEUTRAL' | 'MISSING';

export interface DetectionScore {
  critical: number;
  high: number;
  medium: number;
  low: number;
}

export type AISuggestion = 'BLOCK' | 'WARN' | 'QUARANTINE' | 'WHITELIST' | 'REVIEW';

export interface Scan {
  id: string;
  from: string;
  to: string;
  subject: string;
  date: string;
  riskLevel: RiskLevel;
  riskScore: number;
  status: ScanStatus;
  hasAttachments: boolean;
  detectionScore?: DetectionScore;
  suggestions?: AISuggestion[];
  userName?: string;
}

// V2 Detection Result
export interface V2DetectionField {
  isInsider?: boolean;
  vipSpoofRisk?: RiskLevel;
  vipSpoofDetail?: string;
  blocklistRisk?: RiskLevel;
  blocklistDetail?: string;
  domainAgeRisk?: RiskLevel;
  domainAge?: number;
  domainCreatedDate?: string;
  urlScanRisk?: RiskLevel;
  urlScanDetail?: string;
  shortUrlRisk?: RiskLevel;
  shortUrlDetail?: string;
  fraudDomainRisk?: RiskLevel;
  spfResult?: AuthResult;
  dkimResult?: AuthResult;
  dmarcResult?: AuthResult;
  authRisk?: RiskLevel;
  authDetail?: string;
  keywordRisk?: RiskLevel;
  keywordDetail?: string;
  detectedKeywords?: string[];
  scanSummary?: string;
  finalRiskLevel?: RiskLevel;
}

export interface ScanDetails extends Scan {
  body: string;
  html?: string;
  fromAddress?: string;
  toAddress?: string;
  emailDate?: string;
  detectedKeywords?: string[] | Array<{
    keyword: string;
    count?: number;
    weight?: number;
  }>;
  victimRisk?: RiskLevel;
  victimDetail?: string;
  vipSpoofRisk?: RiskLevel;
  vipSpoofDetail?: string;
  blocklistRisk?: RiskLevel;
  blocklistDetail?: string;
  domainAgeRisk?: RiskLevel;
  domainAgeDetail?: string;
  urlRisk?: RiskLevel;
  urlDetail?: string;
  shortUrlRisk?: RiskLevel;
  shortUrlDetail?: string;
  authRisk?: RiskLevel;
  authDetail?: string;
  keywordRisk?: RiskLevel;
  keywordDetail?: string;
  suspiciousUrls?: Array<{
    url: string;
    reputation: 'CLEAN' | 'SUSPICIOUS' | 'MALICIOUS';
    virusTotalDetections: number;
    whoisInfo: {
      domainAge: number;
      registrar: string;
      isPrivate: boolean;
    };
  }>;
  vipSpoof?: {
    detected: boolean;
    spoofedExecutive: string;
    actualSender: string;
    confidence: number;
  };
  customRulesMatched?: Array<{
    ruleName: string;
    ruleType: string;
    severity: RiskLevel;
  }>;
  attachments: Array<{
    filename: string;
    riskScore: number;
    isExecutable: boolean;
    detected: boolean;
  }>;
  breakdown: {
    keywordDetection: number;
    urlAnalysis: number;
    vipSpoof: number;
    customRules: number;
    attachmentAnalysis: number;
  };
}

export interface ScanHistoryResponse {
  success: boolean;
  scans: Scan[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

// Ticket Types
export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
export type TicketPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface Ticket {
  id: string;
  scanId: string;
  title: string;
  status: TicketStatus;
  priority: TicketPriority;
  createdAt: string;
  updatedAt: string;
  assignedTo: string;
  riskScore: number;
  comments: number;
}

// Integration Types
export interface Integration {
  id: string;
  provider: 'gmail' | 'outlook' | 'imap';
  email: string;
  status: 'connected' | 'disconnected';
  connectedDate?: string;
  lastSync?: string;
  lastError?: string;
  syncCount?: number;
}

// Rules Types
export type RuleType = 'KEYWORD' | 'REGEX' | 'DOMAIN';

export interface Rule {
  id: string;
  name: string;
  type: RuleType;
  pattern: string;
  severity: RiskLevel;
  isActive: boolean;
  triggersCount: number;
  createdAt: string;
  description?: string;
}

// Dashboard Types
export interface DashboardStats {
  totalScans: number;
  highRiskDetected: number;
  criticalAlerts: number;
  activeRules: number;
}

export interface DashboardData {
  stats: DashboardStats;
  recentScans: Scan[];
  systemStatus: {
    syncStatus: string;
    lastSyncTime: string;
    databaseHealth: string;
  };
}

// Alert Types
export interface AlertConfig {
  criticalRisk: boolean;
  highRisk: boolean;
  mediumRisk: boolean;
  lowRisk: boolean;
  channels: {
    slack?: string;
    email?: string[];
    webhook?: string;
  };
  frequency: 'realtime' | 'hourly' | 'daily';
}

// API Error Response
export interface ApiError {
  success: false;
  error: string;
  details?: Record<string, any>;
  code?: string;
}
