import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Upload, AlertCircle, CheckCircle } from 'lucide-react';
import api from '../services/api';
import { Alert } from '../components/Common/Alert';
import { Spinner } from '../components/Common/Spinner';
import './ManualScan.css';

const emailScanSchema = z.object({
  to: z.string().email('Invalid recipient email address'),
  emailContent: z.string().min(10, 'Email content must be at least 10 characters'),
});

type EmailScanForm = z.infer<typeof emailScanSchema>;

export const ManualScanPage: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<EmailScanForm>({
    resolver: zodResolver(emailScanSchema),
  });

  const onSubmit = async (data: EmailScanForm) => {
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const response = await api.ingestEmail({
        from: data.to,
        body: data.emailContent,
      });

      const result = response.data as any;

      if (result.success || result.scanId) {
        setSuccess(true);
        reset();
        
        setTimeout(() => {
          window.location.href = `/scans/history`;
        }, 2000);
      }
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to submit scan';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="manual-scan-page">
      <div className="page-header">
        <h1>Manual Email Scan</h1>
        <p>Analyze an email for phishing and security threats</p>
      </div>

      {error && (
        <Alert type="error" message={error} icon={<AlertCircle size={18} />} />
      )}

      {success && (
        <Alert
          type="success"
          message={`Scan submitted successfully! Redirecting to results...`}
          icon={<CheckCircle size={18} />}
        />
      )}

      <div className="scan-form-container">
        <form onSubmit={handleSubmit(onSubmit)} className="scan-form">
          <div className="form-section">
            <h2>Email Details</h2>

            <div className="form-group">
              <label htmlFor="to">From (Sender Email)</label>
              <input
                id="to"
                type="email"
                placeholder="sender@example.com"
                {...register('to')}
                disabled={loading}
              />
              {errors.to && (
                <span className="error">{errors.to.message}</span>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="emailContent">Email Body</label>
              <textarea
                id="emailContent"
                placeholder="Paste email content here..."
                rows={15}
                {...register('emailContent')}
                disabled={loading}
                className="email-textarea"
                style={{ 
                  position: 'relative',
                  zIndex: 1,
                  pointerEvents: loading ? 'none' : 'auto'
                }}
              />
              {errors.emailContent && (
                <span className="error">{errors.emailContent.message}</span>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="submit-button"
          >
            {loading ? (
              <>
                <Spinner /> Analyzing...
              </>
            ) : (
              <>
                <Upload size={18} /> Scan Email
              </>
            )}
          </button>
        </form>

        <div className="scan-guidelines">
          <h3>What We Analyze</h3>
          <ul>
            <li>✓ Phishing keywords and patterns</li>
            <li>✓ Suspicious URLs and domains</li>
            <li>✓ VIP spoofing attempts</li>
            <li>✓ Attachment analysis</li>
            <li>✓ Custom security rules</li>
            <li>✓ Email header analysis</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
