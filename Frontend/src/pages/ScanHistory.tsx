import React, { useState, useEffect } from 'react';
import { type Scan, type RiskLevel } from '../types';
import api from '../services/api';
import './ScanHistory.css';

export const ScanHistoryPage: React.FC = () => {
  const [scans, setScans] = useState<Scan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRisk, setFilterRisk] = useState<RiskLevel | 'ALL'>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  useEffect(() => {
    loadScans();
  }, []);

  const loadScans = async () => {
    try {
      setLoading(true);
      setError(null);
      console.log('[ScanHistory] Fetching scans...');
      
      // Fetch last 100 emails
      const response = await api.getScanHistory(100, 0, {});
      console.log('[ScanHistory] Response:', response.data);
      
      // Extract scans from response
      const scansData = response.data?.data?.scans || response.data?.scans || [];
      console.log('[ScanHistory] Found scans:', scansData.length);
      
      setScans(Array.isArray(scansData) ? scansData : []);
      setCurrentPage(1); // Reset to first page
    } catch (err: any) {
      console.error('[ScanHistory] Error:', err);
      setError(err.message || 'Failed to load scans');
      setScans([]);
    } finally {
      setLoading(false);
    }
  };

  // Filter scans
  const filteredScans = scans.filter(scan => {
    const matchesSearch = !searchTerm || 
      (scan.from?.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (scan.subject?.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesRisk = filterRisk === 'ALL' || scan.riskLevel === filterRisk;
    return matchesSearch && matchesRisk;
  });

  // Pagination
  const totalPages = Math.ceil(filteredScans.length / itemsPerPage);
  const paginatedScans = filteredScans.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );



  return (
    <div className="scan-history-container">
      {/* Status Box */}
      <div style={{ background: '#1a2f2f', border: '2px solid #00ff00', color: '#00ff00', padding: '1rem', borderRadius: '8px', marginBottom: '2rem', fontWeight: 'bold', textAlign: 'center' }}>
        📧 Scan History - {loading ? '⏳ Loading...' : scans.length > 0 ? `✅ Latest ${scans.length} Scans | Showing ${(currentPage - 1) * itemsPerPage + 1}-${Math.min(currentPage * itemsPerPage, filteredScans.length)} of ${filteredScans.length}` : '📭 No Scans'}
      </div>

      {/* Error Message */}
      {error && (
        <div style={{ background: '#2f1a1a', border: '2px solid #ff3b3b', color: '#ff3b3b', padding: '1rem', borderRadius: '8px', marginBottom: '2rem' }}>
          ⚠️ {error}
        </div>
      )}

      {/* Header */}
      <div className="scan-history-header">
        <h1>📧 Email Scan History</h1>
        <p>All scanned emails from your organization</p>
      </div>

      {/* Loading State */}
      {loading && (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#888' }}>
          <div style={{ fontSize: '24px', marginBottom: '1rem' }}>⏳</div>
          <p>Loading scan history...</p>
        </div>
      )}

      {/* No Scans */}
      {!loading && scans.length === 0 && (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#888' }}>
          <div style={{ fontSize: '48px', marginBottom: '1rem' }}>📭</div>
          <p>No scans found</p>
        </div>
      )}

      {/* Scans Table */}
      {!loading && scans.length > 0 && (
        <>
          {/* Search & Filter */}
          <div className="scan-history-controls">
            <input
              type="text"
              placeholder="Search by sender or subject..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input"
            />
            <select
              value={filterRisk}
              onChange={(e) => setFilterRisk(e.target.value as RiskLevel | 'ALL')}
              className="filter-select"
            >
              <option value="ALL">All Risk Levels</option>
              <option value="CRITICAL">🔴 Critical</option>
              <option value="HIGH">🟠 High</option>
              <option value="MEDIUM">🟡 Medium</option>
              <option value="LOW">🟢 Low</option>
            </select>
            <button onClick={loadScans} className="refresh-button">
              🔄 Refresh
            </button>
          </div>

          {/* Table */}
          <div style={{ overflowX: 'auto', borderRadius: '8px', border: '1px solid #3a4557' }}>
            <table className="scans-table">
              <thead>
                <tr>
                  <th>From</th>
                  <th>Subject</th>
                  <th>Risk Level</th>
                  <th>Date</th>
                  <th>Username</th>
                </tr>
              </thead>
              <tbody>
                {paginatedScans.map((scan) => (
                  <tr key={scan.id} className={`row-risk-${scan.riskLevel?.toLowerCase()}`}>
                    <td className="cell-from">{scan.from || '-'}</td>
                    <td className="cell-subject">
                      {scan.subject || 'No subject'}
                      {scan.hasAttachments && ' 📎'}
                    </td>
                    <td className="cell-risk">
                      <span className={`risk-badge risk-${scan.riskLevel?.toLowerCase()}`}>
                        {scan.riskLevel || 'LOW'}
                      </span>
                    </td>
                    <td className="cell-date">{new Date(scan.date).toLocaleDateString()}</td>
                    <td className="cell-username">
                      {scan.userName || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '2rem', flexWrap: 'wrap' }}>
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              style={{
                padding: '0.5rem 1rem',
                backgroundColor: currentPage === 1 ? '#555' : '#3b82f6',
                color: '#fff',
                border: 'none',
                borderRadius: '4px',
                cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                fontWeight: 500,
              }}
            >
              ← Previous
            </button>

            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  style={{
                    padding: '0.5rem 0.75rem',
                    backgroundColor: page === currentPage ? '#3b82f6' : '#1f2937',
                    color: '#fff',
                    border: page === currentPage ? '2px solid #00ff00' : '1px solid #374151',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontWeight: page === currentPage ? 'bold' : 'normal',
                  }}
                >
                  {page}
                </button>
              ))}
            </div>

            <button
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              style={{
                padding: '0.5rem 1rem',
                backgroundColor: currentPage === totalPages ? '#555' : '#3b82f6',
                color: '#fff',
                border: 'none',
                borderRadius: '4px',
                cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                fontWeight: 500,
              }}
            >
              Next →
            </button>

            <span style={{ color: '#9ca3af', fontSize: '0.875rem' }}>
              Page {currentPage} of {totalPages || 1}
            </span>
          </div>
        </>
      )}
    </div>
  );
};
