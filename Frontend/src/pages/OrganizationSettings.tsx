import React, { useState, useEffect } from 'react';
import { Upload, Save, AlertCircle, CheckCircle, ChevronDown, ChevronUp } from 'lucide-react';
import api from '../services/api';
import { Alert } from '../components/Common/Alert';
import './OrganizationSettings.css';

interface OrgSettings {
  name: string;
  logo?: string;
  domain?: string;
  description?: string;
}

export const OrganizationSettings: React.FC = () => {
  const [settings, setSettings] = useState<OrgSettings>({
    name: '',
    logo: '',
    domain: '',
    description: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [fileInputRef, setFileInputRef] = React.useState<HTMLInputElement | null>(null);
  const [isLogoExpanded, setIsLogoExpanded] = useState(true);
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(true);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Get current org info from localStorage
      const userStr = localStorage.getItem('user');
      if (!userStr) {
        setError('User information not found');
        setLoading(false);
        return;
      }
      
      const user = JSON.parse(userStr);
      const orgId = user.orgId;
      
      if (!orgId) {
        setError('Organization ID not found');
        setLoading(false);
        return;
      }

      // ALWAYS load from localStorage first (this preserves user uploads)
      const cachedLogo = localStorage.getItem(`org_${orgId}_logo`);
      if (cachedLogo) {
        setLogoPreview(cachedLogo);
        console.log('📦 Loaded logo from localStorage on page load');
      }

      setSettings(prev => ({
        ...prev,
        name: user.name || '',
        domain: user.email?.split('@')[1] || '',
      }));
      
      // Try to load from API (for latest data)
      try {
        const response = await api.getOrgSettings(orgId);
        if (response.data.data) {
          const apiData = response.data.data;
          
          // Merge API data with current state
          setSettings(apiData);
          
          // Logo priority: localStorage (user upload) > API (server saved)
          if (apiData.logo && !cachedLogo) {
            // Only use API logo if we don't have a cached version
            setLogoPreview(apiData.logo);
            localStorage.setItem(`org_${orgId}_logo`, apiData.logo);
            console.log('🔄 Loaded logo from API (no cache found)');
          } else if (cachedLogo && apiData.logo) {
            // If both exist, keep cached (user's local upload)
            console.log('📦 Keeping cached logo (user upload)');
          }
        }
      } catch (err) {
        console.log('⚠️ No API settings available, using cached data');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file size (max 2MB)
      if (file.size > 2 * 1024 * 1024) {
        setError('Logo file must be less than 2MB');
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        setLogoPreview(base64);
        setSettings(prev => ({
          ...prev,
          logo: base64,
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setSettings(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setError(null);
      setSuccess(null);

      // Get orgId from localStorage
      const userStr = localStorage.getItem('user');
      if (!userStr) {
        setError('User information not found');
        setSaving(false);
        return;
      }

      const user = JSON.parse(userStr);
      const orgId = user.orgId;

      if (!orgId) {
        setError('Organization ID not found');
        setSaving(false);
        return;
      }

      console.log('📝 Preparing to save settings:', {
        orgId,
        name: settings.name,
        domain: settings.domain,
        description: settings.description?.substring(0, 20),
        hasLogo: !!settings.logo,
        logoLength: settings.logo?.length || 0
      });

      // Create save payload with logo
      const savePayload = {
        ...settings,
        logo: logoPreview || settings.logo // Use current preview or existing logo
      };

      // Save logo to localStorage FIRST (immediate persistence)
      if (savePayload.logo) {
        console.log('💾 Saving logo to localStorage (length:', savePayload.logo.length, ')');
        localStorage.setItem(`org_${orgId}_logo`, savePayload.logo);
      }

      // Save to API (async)
      try {
        console.log('🚀 Sending settings to API with logo...');
        const response = await api.saveOrgSettings(orgId, savePayload);
        console.log('✅ Settings saved to API:', response.data);
        
        // Update local settings with API response
        if (response.data?.data) {
          setSettings(response.data.data);
          if (response.data.data.logo) {
            setLogoPreview(response.data.data.logo);
            console.log('📝 API returned logo, updating localStorage (length:', response.data.data.logo.length, ')');
            localStorage.setItem(`org_${orgId}_logo`, response.data.data.logo);
          }
        }
      } catch (err: any) {
        console.log('⚠️ API save failed, using localStorage fallback:', err.message);
      }

      // Update user in localStorage
      user.name = settings.name;
      localStorage.setItem('user', JSON.stringify(user));

      setSuccess('Organization settings saved successfully!');
      
      // Dispatch custom event so AdminDashboard can reload logo
      window.dispatchEvent(new CustomEvent('orgSettingsSaved', { 
        detail: { logo: logoPreview, name: settings.name, orgId } 
      }));

      setTimeout(() => {
        setSuccess(null);
      }, 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="settings-loading">Loading settings...</div>;
  }

  return (
    <div className="org-settings">
      <div className="settings-header">
        <h1>Organization Settings</h1>
        <p>Manage your organization details and branding</p>
      </div>

      {error && (
        <Alert type="error" message={error} icon={<AlertCircle size={18} />} />
      )}
      {success && (
        <Alert type="success" message={success} icon={<CheckCircle size={18} />} />
      )}

      <div className="settings-container">
        {/* Logo Section - Full Width */}
        <div className="settings-card logo-card">
          <div className="card-header" onClick={() => setIsLogoExpanded(!isLogoExpanded)}>
            <h2>Organization Logo</h2>
            <button className="collapse-btn">
              {isLogoExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </button>
          </div>
          
          {isLogoExpanded && (
            <div className="logo-section">
            <div className="logo-preview">
              {logoPreview ? (
                <img src={logoPreview} alt="Organization logo" />
              ) : (
                <div className="logo-placeholder">
                  {settings.name.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <div className="logo-controls">
              <button
                className="btn btn-secondary"
                onClick={() => fileInputRef?.click()}
              >
                <Upload size={16} />
                Upload Logo
              </button>
              <input
                ref={setFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoChange}
                style={{ display: 'none' }}
              />
              <p className="help-text">
                Upload a PNG, JPG, or SVG file (max 2MB)
              </p>
            </div>
          </div>
          )}
        </div>

        {/* Organization Details - Full Width */}
        <div className="settings-card details-card">
          <div className="card-header" onClick={() => setIsDetailsExpanded(!isDetailsExpanded)}>
            <h2>Organization Details</h2>
            <button className="collapse-btn">
              {isDetailsExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </button>
          </div>
          
          {isDetailsExpanded && (
          <form className="details-grid" onSubmit={(e) => { e.preventDefault(); handleSave(); }}>
            <div className="form-group">
              <label htmlFor="name">Organization Name *</label>
              <input
                id="name"
                type="text"
                name="name"
                value={settings.name}
                onChange={handleInputChange}
                placeholder="Enter organization name"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="domain">Domain</label>
              <input
                id="domain"
                type="text"
                name="domain"
                value={settings.domain}
                onChange={handleInputChange}
                placeholder="example.com"
              />
            </div>

            <div className="form-group full-width">
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                name="description"
                value={settings.description}
                onChange={handleInputChange}
                placeholder="Brief description of your organization"
                rows={4}
              />
            </div>

            <div className="settings-actions">
              <button
                className="btn btn-primary btn-large"
                type="submit"
                disabled={saving}
              >
                <Save size={18} />
                {saving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </form>
          )}
        </div>
      </div>
    </div>
  );
};
