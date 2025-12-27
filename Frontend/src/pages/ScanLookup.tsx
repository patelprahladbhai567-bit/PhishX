import React, { useState } from 'react';
import { Search, AlertCircle, CheckCircle, Loader } from 'lucide-react';
import api from '../services/api';
import { Alert } from '../components/Common/Alert';
import { DataTable } from '../components/Common/DataTable';
import type { Scan } from '../types';
import './ScanLookup.css';

export const ScanLookupPage: React.FC = () => {
  const [provider, setProvider] = useState<'GMAIL' | 'OUTLOOK'>('GMAIL');
  const [messageId, setMessageId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scan, setScan] = useState<Scan | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setScan(null);

    if (!messageId.trim()) {
      setError('Please enter a message ID');
      setLoading(false);
      return;
    }

    try {
      const response = await api.lookupScan(provider, messageId);
      const data = response.data as any;

      if (data.success && data.scan) {
        setScan(data.scan);
      } else {
        setError('No scan found for this message ID');
      }
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to lookup scan';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="scan-lookup-page">
      <div className="page-header">
        <h1>Scan Lookup</h1>
        <p>Find a scan by email message ID</p>
      </div>

      <div className="lookup-form-container">
        <form onSubmit={handleSearch} className="lookup-form">
          <div className="provider-selector">
            <label>Email Provider:</label>
            <div className="provider-options">
              <label className="radio-label">
                <input
                  type="radio"
                  value="GMAIL"
                  checked={provider === 'GMAIL'}
                  onChange={(e) => setProvider(e.target.value as 'GMAIL' | 'OUTLOOK')}
                />
                <span>Gmail</span>
              </label>
              <label className="radio-label">
                <input
                  type="radio"
                  value="OUTLOOK"
                  checked={provider === 'OUTLOOK'}
                  onChange={(e) => setProvider(e.target.value as 'GMAIL' | 'OUTLOOK')}
                />
                <span>Outlook</span>
              </label>
            </div>
          </div>

          <div className="search-group">
            <input
              type="text"
              placeholder="Enter message ID..."
              value={messageId}
              onChange={(e) => setMessageId(e.target.value)}
              disabled={loading}
              className="search-input"
            />
            <button type="submit" disabled={loading} className="search-button">
              {loading ? (
                <>
                  <Loader size={18} className="spin" />
                  Searching...
                </>
              ) : (
                <>
                  <Search size={18} />
                  Search
                </>
              )}
            </button>
          </div>

          {error && (
            <Alert type="error" message={error} icon={<AlertCircle size={18} />} />
          )}

          {scan && (
            <Alert
              type="success"
              message="Scan found!"
              icon={<CheckCircle size={18} />}
            />
          )}
        </form>

        {scan && (
          <div className="scan-result">
            <DataTable
              data={[scan]}
              columns={[
                { header: 'From', accessor: 'from' },
                { header: 'Subject', accessor: 'subject' },
                { header: 'Risk Level', accessor: 'riskLevel' },
                { header: 'Risk Score', accessor: 'riskScore' },
                { header: 'Date', accessor: 'date' },
              ]}
            />
          </div>
        )}
      </div>
    </div>
  );
};
