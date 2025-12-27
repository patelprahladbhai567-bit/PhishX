import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Spinner } from '../Common/Spinner';
import { Alert } from '../Common/Alert';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import './Auth.css';

export const OutlookCallbackPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleCallback = async () => {
      try {
        const code = searchParams.get('code');

        if (!code) {
          setError('Authorization failed. No code received.');
          return;
        }

        const response = await api.initiateMicrosoftOAuth();
        const data = response.data as any;

        if (data.success) {
          localStorage.setItem('authToken', data.token);
          localStorage.setItem('user', JSON.stringify(data.user));

          useAuthStore.setState({
            token: data.token,
            user: data.user,
            isAuthenticated: true,
          });

          navigate('/dashboard');
        }
      } catch (err: any) {
        const errorMsg = err.response?.data?.error || 'Outlook authentication failed';
        setError(errorMsg);
      }
    };

    handleCallback();
  }, [searchParams, navigate]);

  if (error) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <Alert type="error" message={error} />
          <div style={{ marginTop: '20px', textAlign: 'center' }}>
            <button
              onClick={() => navigate('/login-2fa')}
              className="auth-button primary"
            >
              Back to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <Spinner fullscreen message="Connecting to Outlook..." />;
};
