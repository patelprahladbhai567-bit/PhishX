import React, { useState } from 'react';
import { Mail, Link2, FileUp, Plus, X, Send } from 'lucide-react';
import './ScanForm.css';

interface EmailData {
  from: string;
  to: string;
  subject: string;
  body: string;
  urls: string[];
  attachments: File[];
}

interface ScanFormProps {
  onSubmit: (data: EmailData) => Promise<void>;
  loading?: boolean;
}

export const ScanForm: React.FC<ScanFormProps> = ({ onSubmit, loading = false }) => {
  const [formData, setFormData] = useState<EmailData>({
    from: '',
    to: '',
    subject: '',
    body: '',
    urls: [''],
    attachments: [],
  });

  const [tab, setTab] = useState<'text' | 'html'>('text');

  const handleInputChange = (field: keyof EmailData, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleUrlChange = (index: number, value: string) => {
    const newUrls = [...formData.urls];
    newUrls[index] = value;
    setFormData(prev => ({
      ...prev,
      urls: newUrls,
    }));
  };

  const addUrlField = () => {
    setFormData(prev => ({
      ...prev,
      urls: [...prev.urls, ''],
    }));
  };

  const removeUrlField = (index: number) => {
    setFormData(prev => ({
      ...prev,
      urls: prev.urls.filter((_, i) => i !== index),
    }));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFormData(prev => ({
        ...prev,
        attachments: [...prev.attachments, ...Array.from(e.target.files!)],
      }));
    }
  };

  const removeAttachment = (index: number) => {
    setFormData(prev => ({
      ...prev,
      attachments: prev.attachments.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onSubmit(formData);
      // Reset form
      setFormData({
        from: '',
        to: '',
        subject: '',
        body: '',
        urls: [''],
        attachments: [],
      });
    } catch (error) {
      console.error('Failed to submit scan:', error);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="scan-form">
      <div className="form-section">
        <h3>Email Information</h3>
        <div className="form-group">
          <label htmlFor="from">From (Sender Email) *</label>
          <div className="input-wrapper">
            <Mail size={18} />
            <input
              id="from"
              type="email"
              placeholder="sender@example.com"
              value={formData.from}
              onChange={(e) => handleInputChange('from', e.target.value)}
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="to">To (Recipient Email) *</label>
          <div className="input-wrapper">
            <Mail size={18} />
            <input
              id="to"
              type="email"
              placeholder="recipient@company.com"
              value={formData.to}
              onChange={(e) => handleInputChange('to', e.target.value)}
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="subject">Subject</label>
          <div className="input-wrapper">
            <input
              id="subject"
              type="text"
              placeholder="Email subject"
              value={formData.subject}
              onChange={(e) => handleInputChange('subject', e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="form-section">
        <h3>Email Body</h3>
        <div className="tabs">
          <button
            type="button"
            className={`tab ${tab === 'text' ? 'active' : ''}`}
            onClick={() => setTab('text')}
          >
            Plain Text
          </button>
          <button
            type="button"
            className={`tab ${tab === 'html' ? 'active' : ''}`}
            onClick={() => setTab('html')}
          >
            HTML
          </button>
        </div>
        <textarea
          placeholder="Enter email body content..."
          value={formData.body}
          onChange={(e) => handleInputChange('body', e.target.value)}
          rows={8}
        ></textarea>
      </div>

      <div className="form-section">
        <h3>Suspicious URLs</h3>
        <div className="urls-section">
          {formData.urls.map((url, index) => (
            <div key={index} className="url-item">
              <div className="input-wrapper">
                <Link2 size={18} />
                <input
                  type="url"
                  placeholder="https://example.com"
                  value={url}
                  onChange={(e) => handleUrlChange(index, e.target.value)}
                />
              </div>
              {formData.urls.length > 1 && (
                <button
                  type="button"
                  className="btn-remove"
                  onClick={() => removeUrlField(index)}
                >
                  <X size={18} />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            className="btn-add-url"
            onClick={addUrlField}
          >
            <Plus size={16} />
            Add URL
          </button>
        </div>
      </div>

      <div className="form-section">
        <h3>Attachments</h3>
        <div className="file-upload">
          <label htmlFor="attachments" className="upload-area">
            <FileUp size={32} />
            <div>
              <p>Drag and drop files or click to browse</p>
              <span>Max 50MB per file</span>
            </div>
          </label>
          <input
            id="attachments"
            type="file"
            multiple
            onChange={handleFileUpload}
            style={{ display: 'none' }}
          />
        </div>

        {formData.attachments.length > 0 && (
          <div className="attachments-list">
            {formData.attachments.map((file, index) => (
              <div key={index} className="attachment-item">
                <FileUp size={16} />
                <div className="attachment-info">
                  <div className="attachment-name">{file.name}</div>
                  <div className="attachment-size">
                    {(file.size / 1024).toFixed(2)} KB
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-remove"
                  onClick={() => removeAttachment(index)}
                >
                  <X size={18} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
          <Send size={18} />
          {loading ? 'Scanning...' : 'Scan Email'}
        </button>
      </div>
    </form>
  );
};
