import React from 'react';
import './ScanHistoryDebug.css';

export const ScanHistoryDebug: React.FC = () => {
  const [apiStatus, setApiStatus] = React.useState<any>(null);
  const [authToken, setAuthToken] = React.useState<string | null>(null);

  React.useEffect(() => {
    // Check auth token
    const token = localStorage.getItem('authToken');
    setAuthToken(token);

    // Test API connectivity
    const testAPI = async () => {
      try {
        const response = await fetch('http://localhost:8000/scan/history?limit=5', {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });
        setApiStatus({
          status: response.status,
          statusText: response.statusText,
          ok: response.ok,
        });
      } catch (err: any) {
        setApiStatus({
          error: err.message,
          type: err.name,
        });
      }
    };

    testAPI();
  }, []);

  return (
    <div className="debug-container">
      <h2>🔍 Debug Information</h2>
      
      <section>
        <h3>🔐 Authentication</h3>
        <p>Auth Token: {authToken ? '✅ Present' : '❌ Missing'}</p>
        {authToken && (
          <p style={{ fontSize: '12px', wordBreak: 'break-all' }}>
            Token: {authToken.substring(0, 50)}...
          </p>
        )}
      </section>

      <section>
        <h3>🌐 API Status</h3>
        {apiStatus ? (
          <>
            {apiStatus.error ? (
              <p>❌ Error: {apiStatus.error}</p>
            ) : (
              <>
                <p>Status: {apiStatus.status} {apiStatus.statusText}</p>
                <p>OK: {apiStatus.ok ? '✅' : '❌'}</p>
              </>
            )}
          </>
        ) : (
          <p>Testing...</p>
        )}
      </section>

      <section>
        <h3>📋 Environment</h3>
        <p>Frontend URL: {window.location.origin}</p>
        <p>API Base URL: http://localhost:8000</p>
        <p>Environment: {import.meta.env.MODE}</p>
      </section>
    </div>
  );
};
