import React, { useState, useEffect } from 'react'
import './VirusTotalScanner.css'
import api from '../services/api'

interface VTResult {
  url: string
  maliciousCount: number
  suspiciousCount: number
  harmlessCount: number
  undetectedCount: number
  isMalicious: boolean
  isSuspicious: boolean
  fromCache: boolean
  lastAnalysisDate: string | null
}

interface CacheStats {
  totalCachedURLs: number
  maliciousURLs: number
  suspiciousURLs: number
  lastCachedURL: string | null
}

type ScanMode = 'single' | 'batch'

export const VirusTotalScanner: React.FC = () => {
  const [scanMode, setScanMode] = useState<ScanMode>('single')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Single URL scan
  const [urlInput, setUrlInput] = useState('')
  const [urlResult, setUrlResult] = useState<VTResult | null>(null)

  // Batch scan
  const [batchText, setBatchText] = useState('')
  const [batchResults, setBatchResults] = useState<VTResult[]>([])

  // Cache stats
  const [cacheStats, setCacheStats] = useState<CacheStats | null>(null)

  // Load cache stats on mount
  useEffect(() => {
    loadCacheStats()
  }, [])

  const loadCacheStats = async () => {
    try {
      const response = await api.getVirusTotalStats()
      setCacheStats(response.data.data)
    } catch (err) {
      console.error('Failed to load VT stats:', err)
    }
  }

  // ==================== SINGLE URL SCAN ====================

  const handleScanURL = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!urlInput.trim()) {
      setError('Please enter a URL')
      return
    }

    try {
      setLoading(true)
      setError('')
      const response = await api.scanURLWithVT(urlInput)
      setUrlResult(response.data.data)
      loadCacheStats()
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to scan URL')
    } finally {
      setLoading(false)
    }
  }

  // ==================== BATCH SCAN ====================

  const handleScanBatch = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!batchText.trim()) {
      setError('Please enter text containing URLs')
      return
    }

    try {
      setLoading(true)
      setError('')
      const response = await api.scanTextWithVT(batchText)
      setBatchResults(response.data.data || [])
      loadCacheStats()
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to scan text')
    } finally {
      setLoading(false)
    }
  }

  // ==================== UTILITIES ====================

  const getRiskLevel = (result: VTResult): string => {
    if (result.isMalicious) return 'MALICIOUS'
    if (result.isSuspicious) return 'SUSPICIOUS'
    return 'SAFE'
  }

  const getRiskColor = (result: VTResult): string => {
    if (result.isMalicious) return '#ff4444'
    if (result.isSuspicious) return '#ff8800'
    return '#4CAF50'
  }

  const getRiskBgColor = (result: VTResult): string => {
    if (result.isMalicious) return '#ffebee'
    if (result.isSuspicious) return '#fff3e0'
    return '#e8f5e9'
  }

  return (
    <div className="vt-scanner-container">
      <div className="vt-header">
        <h1>🔍 VirusTotal URL Scanner</h1>
        <p>Scan URLs for malicious content with intelligent caching</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {/* Cache Statistics */}
      {cacheStats && (
        <div className="cache-stats">
          <div className="stat-box">
            <span className="stat-icon">💾</span>
            <div className="stat-info">
              <span className="stat-number">{cacheStats.totalCachedURLs}</span>
              <span className="stat-label">Cached URLs</span>
            </div>
          </div>
          <div className="stat-box danger">
            <span className="stat-icon">⚠️</span>
            <div className="stat-info">
              <span className="stat-number">{cacheStats.maliciousURLs}</span>
              <span className="stat-label">Malicious</span>
            </div>
          </div>
          <div className="stat-box warning">
            <span className="stat-icon">❓</span>
            <div className="stat-info">
              <span className="stat-number">{cacheStats.suspiciousURLs}</span>
              <span className="stat-label">Suspicious</span>
            </div>
          </div>
        </div>
      )}

      {/* Mode Selection */}
      <div className="mode-tabs">
        <button
          className={`mode-tab ${scanMode === 'single' ? 'active' : ''}`}
          onClick={() => setScanMode('single')}
        >
          🔗 Single URL Scan
        </button>
        <button
          className={`mode-tab ${scanMode === 'batch' ? 'active' : ''}`}
          onClick={() => setScanMode('batch')}
        >
          📝 Batch Text Scan
        </button>
      </div>

      {/* SINGLE URL SCAN */}
      {scanMode === 'single' && (
        <div className="scan-section">
          <h2>Scan Single URL</h2>
          <form onSubmit={handleScanURL}>
            <div className="input-group">
              <input
                type="url"
                placeholder="Enter URL (e.g., https://example.com)"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                disabled={loading}
              />
              <button type="submit" disabled={loading} className="btn-scan">
                {loading ? '🔄 Scanning...' : '🔍 Scan URL'}
              </button>
            </div>
          </form>

          {urlResult && (
            <div className="result-card" style={{ borderLeftColor: getRiskColor(urlResult) }}>
              <div className="result-header" style={{ backgroundColor: getRiskBgColor(urlResult) }}>
                <div className="result-status">
                  <span
                    className="risk-badge"
                    style={{ backgroundColor: getRiskColor(urlResult), color: 'white' }}
                  >
                    {getRiskLevel(urlResult)}
                  </span>
                  {urlResult.fromCache && <span className="cache-badge">Cached</span>}
                </div>
                <span className="result-url">{urlResult.url}</span>
              </div>

              <div className="result-details">
                <div className="detection-grid">
                  <div className="detection-item">
                    <span className="detection-label">Malicious</span>
                    <span className="detection-count danger">{urlResult.maliciousCount}</span>
                  </div>
                  <div className="detection-item">
                    <span className="detection-label">Suspicious</span>
                    <span className="detection-count warning">{urlResult.suspiciousCount}</span>
                  </div>
                  <div className="detection-item">
                    <span className="detection-label">Harmless</span>
                    <span className="detection-count safe">{urlResult.harmlessCount}</span>
                  </div>
                  <div className="detection-item">
                    <span className="detection-label">Undetected</span>
                    <span className="detection-count neutral">{urlResult.undetectedCount}</span>
                  </div>
                </div>

                {urlResult.lastAnalysisDate && (
                  <div className="last-analysis">
                    📅 Last analyzed: {new Date(urlResult.lastAnalysisDate).toLocaleString()}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* BATCH TEXT SCAN */}
      {scanMode === 'batch' && (
        <div className="scan-section">
          <h2>Scan Text for URLs</h2>
          <p className="subtitle">Paste text or email content to extract and scan all URLs</p>
          <form onSubmit={handleScanBatch}>
            <textarea
              placeholder="Paste email content or text containing URLs..."
              value={batchText}
              onChange={(e) => setBatchText(e.target.value)}
              disabled={loading}
              rows={6}
            />
            <button type="submit" disabled={loading} className="btn-scan">
              {loading ? '🔄 Scanning...' : '🔍 Scan All URLs'}
            </button>
          </form>

          {batchResults.length > 0 && (
            <div className="batch-results">
              <h3>Scan Results ({batchResults.length} URLs found)</h3>
              <div className="results-list">
                {batchResults.map((result, index) => (
                  <div
                    key={index}
                    className="result-item"
                    style={{ borderLeftColor: getRiskColor(result) }}
                  >
                    <div className="result-item-header">
                      <span
                        className="risk-badge-small"
                        style={{ backgroundColor: getRiskColor(result), color: 'white' }}
                      >
                        {getRiskLevel(result)}
                      </span>
                      <span className="result-item-url">{result.url}</span>
                    </div>
                    <div className="result-item-stats">
                      <span className="stat">
                        🔴 Malicious: <strong>{result.maliciousCount}</strong>
                      </span>
                      <span className="stat">
                        🟠 Suspicious: <strong>{result.suspiciousCount}</strong>
                      </span>
                      <span className="stat">
                        ✓ Harmless: <strong>{result.harmlessCount}</strong>
                      </span>
                      {result.fromCache && <span className="cache-badge-small">Cached</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default VirusTotalScanner
