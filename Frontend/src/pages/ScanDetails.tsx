import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, Share2, CheckCircle, XCircle, AlertCircle, Shield } from 'lucide-react';
import { Spinner } from '../components/Common/Spinner';
import { Alert } from '../components/Common/Alert';
import api from '../services/api';
import './ScanDetails.css';

interface V2DetectionResult {
  step: number;
  name: string;
  risk: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | null;
  details: string;
  icon: string;
}

export const ScanDetailsPage: React.FC = () => {
  const { scanId } = useParams<{ scanId: string }>();
  const [scan, setScan] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showFullContent, setShowFullContent] = useState(false);
  const [expandedDetection, setExpandedDetection] = useState<number | null>(null);

  useEffect(() => {
    if (scanId) {
      fetchScanDetails();
    }
  }, [scanId]);

  const fetchScanDetails = async () => {
    try {
      setLoading(true);
      const response = await api.getScanResults(scanId!);
      setScan(response.data.scan || response.data.data || response.data);
    } catch (err) {
      setError('Failed to load scan details');
    } finally {
      setLoading(false);
    }
  };

  const getRiskColor = (level: string | null): string => {
    const colors: Record<string, string> = {
      CRITICAL: '#ff0051',
      HIGH: '#ff6b35',
      MEDIUM: '#ffd700',
      LOW: '#4ade80',
      null: '#8b8b8b',
    };
    return colors[level || 'null'] || '#8b8b8b';
  };

  const buildV2DetectionResults = (): V2DetectionResult[] => {
    if (!scan) return [];
    
    return [
      {
        step: 1,
        name: 'Insider Threat Detection',
        risk: scan.isInsider ? 'CRITICAL' : null,
        details: scan.isInsider ? 'Sender is known insider threat' : 'No insider threat detected',
        icon: '👤',
      },
      {
        step: 2,
        name: 'VIP Spoof Detection',
        risk: scan.vipSpoofRisk || null,
        details: scan.vipSpoofDetail || 'No VIP spoofing detected',
        icon: '🎭',
      },
      {
        step: 3,
        name: 'Blocklist Check',
        risk: scan.blocklistRisk || null,
        details: scan.blocklistDetail || 'Sender not on blocklist',
        icon: '🚫',
      },
      {
        step: 4,
        name: 'Domain Age Analysis',
        risk: scan.domainAgeRisk || null,
        details: scan.domainAge ? `Domain age: ${scan.domainAge} days (${scan.domainCreatedDate ? new Date(scan.domainCreatedDate).toLocaleDateString() : 'Unknown'})` : 'Domain age check not performed',
        icon: '📅',
      },
      {
        step: 5,
        name: 'URL Scan (VirusTotal)',
        risk: scan.urlScanRisk || null,
        details: scan.urlScanDetail || 'URLs appear safe',
        icon: '🔗',
      },
      {
        step: 6,
        name: 'Short URL Detection',
        risk: scan.shortUrlRisk || null,
        details: scan.shortUrlDetail || 'No suspicious short URLs detected',
        icon: '📏',
      },
      {
        step: 7,
        name: 'Email Authentication',
        risk: scan.authRisk || null,
        details: `SPF: ${scan.spfResult || 'N/A'} | DKIM: ${scan.dkimResult || 'N/A'} | DMARC: ${scan.dmarcResult || 'N/A'}`,
        icon: '🔐',
      },
      {
        step: 8,
        name: 'Keyword Analysis',
        risk: scan.keywordRisk || null,
        details: scan.detectedKeywords?.length ? `${scan.detectedKeywords.length} suspicious keywords found` : 'No suspicious keywords detected',
        icon: '🔍',
      },
    ];
  };

  const getRiskIcon = (risk: string | null) => {
    switch (risk) {
      case 'CRITICAL':
        return <XCircle size={18} style={{ color: '#ff0051' }} />;
      case 'HIGH':
        return <AlertTriangle size={18} style={{ color: '#ff6b35' }} />;
      case 'MEDIUM':
        return <AlertCircle size={18} style={{ color: '#ffd700' }} />;
      case 'LOW':
      case null:
      default:
        return <CheckCircle size={18} style={{ color: '#4ade80' }} />;
    }
  };

  if (loading) {
    return <Spinner fullscreen message="Loading scan details..." />;
  }

  if (error || !scan) {
    return <Alert type="error" message={error || 'Scan not found'} />;
  }

  const v2Detections = buildV2DetectionResults();

  return (
    <div className="scan-details">
      <Link to="/scans/history" className="back-link">
        <ArrowLeft size={20} />
        Back to Scans
      </Link>

      <div className="details-header">
        <div className="header-top">
          <h1>Scan Details</h1>
          <div className={`risk-badge risk-${scan.finalRiskLevel?.toLowerCase() || scan.riskLevel?.toLowerCase() || 'low'}`}>
            {scan.finalRiskLevel || scan.riskLevel || 'LOW'}
          </div>
        </div>
      </div>

      {/* Detection Score Section */}
      {scan.detectionScore && (
        <div className="card" style={{ backgroundColor: 'rgba(0, 0, 0, 0.3)', borderLeft: '4px solid #667eea', marginBottom: '20px' }}>
          <h3>📊 Detection Score Breakdown</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '15px', marginTop: '15px' }}>
            <div style={{ textAlign: 'center', padding: '15px', backgroundColor: 'rgba(255, 0, 81, 0.1)', borderRadius: '8px', borderLeft: '3px solid #ff0051' }}>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#ff0051' }}>{scan.detectionScore.critical}</div>
              <div style={{ fontSize: '12px', color: '#999', marginTop: '5px' }}>CRITICAL</div>
            </div>
            <div style={{ textAlign: 'center', padding: '15px', backgroundColor: 'rgba(255, 107, 53, 0.1)', borderRadius: '8px', borderLeft: '3px solid #ff6b35' }}>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#ff6b35' }}>{scan.detectionScore.high}</div>
              <div style={{ fontSize: '12px', color: '#999', marginTop: '5px' }}>HIGH</div>
            </div>
            <div style={{ textAlign: 'center', padding: '15px', backgroundColor: 'rgba(255, 215, 0, 0.1)', borderRadius: '8px', borderLeft: '3px solid #ffd700' }}>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#ffd700' }}>{scan.detectionScore.medium}</div>
              <div style={{ fontSize: '12px', color: '#999', marginTop: '5px' }}>MEDIUM</div>
            </div>
            <div style={{ textAlign: 'center', padding: '15px', backgroundColor: 'rgba(74, 222, 128, 0.1)', borderRadius: '8px', borderLeft: '3px solid #4ade80' }}>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#4ade80' }}>{scan.detectionScore.low}</div>
              <div style={{ fontSize: '12px', color: '#999', marginTop: '5px' }}>LOW</div>
            </div>
          </div>
        </div>
      )}

      {/* AI Suggestions Section */}
      {scan.suggestions && scan.suggestions.length > 0 && (
        <div className="card" style={{ backgroundColor: 'rgba(0, 0, 0, 0.3)', borderLeft: '4px solid #17a2b8', marginBottom: '20px' }}>
          <h3>🤖 AI Recommendations</h3>
          <div style={{ marginTop: '15px' }}>
            {scan.suggestions.map((suggestion: any, idx: number) => {
              const suggestColor = 
                suggestion.severity === 'CRITICAL' ? '#ff0051' :
                suggestion.severity === 'HIGH' ? '#ff6b35' :
                suggestion.severity === 'MEDIUM' ? '#ffd700' :
                '#4ade80';
              
              const suggestBgColor = 
                suggestion.severity === 'CRITICAL' ? 'rgba(255, 0, 81, 0.1)' :
                suggestion.severity === 'HIGH' ? 'rgba(255, 107, 53, 0.1)' :
                suggestion.severity === 'MEDIUM' ? 'rgba(255, 215, 0, 0.1)' :
                'rgba(74, 222, 128, 0.1)';

              const iconMap: Record<string, string> = {
                'BLOCK': '🚫',
                'WARN': '⚠️',
                'QUARANTINE': '🔒',
                'WHITELIST': '✅',
                'REVIEW': '📋'
              };

              return (
                <div 
                  key={idx}
                  style={{
                    padding: '12px',
                    marginBottom: '10px',
                    backgroundColor: suggestBgColor,
                    borderLeft: `3px solid ${suggestColor}`,
                    borderRadius: '6px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '14px', color: suggestColor, fontWeight: 'bold', marginBottom: '5px' }}>
                        {iconMap[suggestion.type]} {suggestion.message}
                      </div>
                      {suggestion.action && (
                        <div style={{ fontSize: '12px', color: '#999' }}>
                          Action: <span style={{ color: '#ccc' }}>{suggestion.action}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="details-grid">
      <div className="details-header">
        <div className="header-top">
          <h2>Detailed Analysis</h2>
        </div>
      </div>
        {/* Email Information */}
        <div className="card">
          <h3>📧 Email Information</h3>
          <div className="info-grid">
            <div className="info-item">
              <span className="label">From:</span>
              <span className="value">{scan.from || scan.fromAddress || 'Unknown'}</span>
            </div>
            <div className="info-item">
              <span className="label">To:</span>
              <span className="value">{scan.to || scan.toAddress || 'Unknown'}</span>
            </div>
            <div className="info-item">
              <span className="label">Subject:</span>
              <span className="value">{scan.subject || 'No subject'}</span>
            </div>
            <div className="info-item">
              <span className="label">Date:</span>
              <span className="value">{scan.emailDate ? new Date(scan.emailDate).toLocaleString() : scan.date ? new Date(scan.date).toLocaleString() : 'Unknown'}</span>
            </div>
            <div className="info-item">
              <span className="label">Scan ID:</span>
              <span className="value" style={{ fontSize: '0.9em', fontFamily: 'monospace' }}>{scan.id || scan.scanId || 'N/A'}</span>
            </div>
            <div className="info-item">
              <span className="label">Scanned:</span>
              <span className="value">{scan.scannedAt ? new Date(scan.scannedAt).toLocaleString() : scan.createdAt ? new Date(scan.createdAt).toLocaleString() : 'Recently'}</span>
            </div>
          </div>
        </div>

        {/* V2 Detection Pipeline Results */}
        <div className="card full-width v2-detections">
          <div className="card-header">
            <h3>🔍 V2 Email Scanning Pipeline (8-Step Detection)</h3>
            <p className="subtitle">Detailed threat analysis results</p>
          </div>
          <div className="detections-list">
            {v2Detections.map((detection) => (
              <div
                key={detection.step}
                className={`detection-item risk-${detection.risk?.toLowerCase() || 'low'}`}
                onClick={() => setExpandedDetection(expandedDetection === detection.step ? null : detection.step)}
                style={{ cursor: 'pointer' }}
              >
                <div className="detection-header">
                  <div className="detection-info">
                    <span className="step-number">Step {detection.step}</span>
                    <span className="detection-name">{detection.icon} {detection.name}</span>
                  </div>
                  <div className="detection-status">
                    {getRiskIcon(detection.risk)}
                    {detection.risk && <span className="risk-label">{detection.risk}</span>}
                  </div>
                </div>
                {expandedDetection === detection.step && (
                  <div className="detection-details">
                    <p>{detection.details}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
          {scan.scanSummary && (
            <div className="scan-summary">
              <h4>Summary</h4>
              <p>{scan.scanSummary}</p>
            </div>
          )}
        </div>

        {/* Authentication Details */}
        {(scan.spfResult || scan.dkimResult || scan.dmarcResult) && (
          <div className="card auth-details">
            <h3>🔐 Email Authentication Results</h3>
            <div className="auth-grid">
              <div className={`auth-item spf-${scan.spfResult?.toLowerCase() || 'unknown'}`}>
                <div className="auth-name">SPF</div>
                <div className="auth-result">{scan.spfResult || 'N/A'}</div>
              </div>
              <div className={`auth-item dkim-${scan.dkimResult?.toLowerCase() || 'unknown'}`}>
                <div className="auth-name">DKIM</div>
                <div className="auth-result">{scan.dkimResult || 'N/A'}</div>
              </div>
              <div className={`auth-item dmarc-${scan.dmarcResult?.toLowerCase() || 'unknown'}`}>
                <div className="auth-name">DMARC</div>
                <div className="auth-result">{scan.dmarcResult || 'N/A'}</div>
              </div>
              {scan.authRisk && (
                <div className={`auth-item auth-risk-${scan.authRisk.toLowerCase()}`}>
                  <div className="auth-name">Overall Risk</div>
                  <div className="auth-result">{scan.authRisk}</div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Domain Information */}
        {scan.domainAge !== null && (
          <div className="card domain-info">
            <h3>📅 Domain Information</h3>
            <div className="info-grid">
              <div className="info-item">
                <span className="label">Domain Age:</span>
                <span className="value">{scan.domainAge} days</span>
              </div>
              {scan.domainCreatedDate && (
                <div className="info-item">
                  <span className="label">Created Date:</span>
                  <span className="value">{new Date(scan.domainCreatedDate).toLocaleDateString()}</span>
                </div>
              )}
              {scan.domainAgeRisk && (
                <div className="info-item">
                  <span className="label">Risk Level:</span>
                  <span className="value" style={{ color: getRiskColor(scan.domainAgeRisk) }}>
                    {scan.domainAgeRisk}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Detected Keywords */}
        {scan.detectedKeywords && scan.detectedKeywords.length > 0 && (
          <div className="card">
            <h3>🔑 Detected Keywords</h3>
            <div className="keywords-list">
              {(Array.isArray(scan.detectedKeywords) ? scan.detectedKeywords : []).map((kw: any, idx: number) => (
                <div key={idx} className="keyword-item">
                  <div className="keyword-text">"{typeof kw === 'string' ? kw : kw.keyword || kw}"</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Email Body Preview */}
        <div className="card full-width">
          <div className="preview-header">
            <h3>📧 Email Body</h3>
            <button 
              className="btn btn-sm"
              onClick={() => setShowFullContent(!showFullContent)}
            >
              {showFullContent ? 'Hide' : 'Show'} Full Content
            </button>
          </div>
          <div className={`body-preview ${showFullContent ? 'expanded' : ''}`}>
            <pre>{showFullContent ? (scan.body || 'No content available') : (scan.body || 'No content available').substring(0, 500) + '...'}</pre>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="action-buttons">
        <button className="btn btn-primary">
          <Shield size={18} />
          Mark as Phishing
        </button>
        <button className="btn btn-primary">
          <CheckCircle size={18} />
          Mark as Safe
        </button>
        <button className="btn btn-secondary">
          <Share2 size={18} />
          Share Report
        </button>
      </div>
    </div>
  );
};
