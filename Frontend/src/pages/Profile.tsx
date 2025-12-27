import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  User,
  Mail,
  Phone,
  Briefcase,
  Globe,
  Save,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import api from '../services/api';
import { Alert } from '../components/Common/Alert';
import './Settings.css';

const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  phone: z.string().optional(),
  jobTitle: z.string().optional(),
  timezone: z.string().optional(),
});

type ProfileFormData = z.infer<typeof profileSchema>;

export const SettingsPage: React.FC = () => {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [activeTab, setActiveTab] = useState('profile');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name || '',
      email: user?.email || '',
      phone: user?.phone || '',
      jobTitle: user?.jobTitle || '',
      timezone: user?.timezone || 'UTC',
    },
  });

  const onSubmit = async (data: ProfileFormData) => {
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const response = await api.updateUserProfile(data);
      const result = response.data as any;

      if (result.success) {
        useAuthStore.setState({ user: result.user });
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
      }
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to update profile';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="settings-page">
      <div className="page-header">
        <h1>Settings</h1>
        <p>Manage your account and preferences</p>
      </div>

      <div className="settings-container">
        <div className="settings-sidebar">
          <nav className="settings-nav">
            <button
              className={`nav-item ${activeTab === 'profile' ? 'active' : ''}`}
              onClick={() => setActiveTab('profile')}
            >
              <User size={18} />
              Profile
            </button>
            <button
              className={`nav-item ${activeTab === 'preferences' ? 'active' : ''}`}
              onClick={() => setActiveTab('preferences')}
            >
              <Globe size={18} />
              Preferences
            </button>
            <button
              className={`nav-item ${activeTab === 'security' ? 'active' : ''}`}
              onClick={() => setActiveTab('security')}
            >
              <Mail size={18} />
              Security
            </button>
          </nav>
        </div>

        <div className="settings-content">
          {activeTab === 'profile' && (
            <div className="settings-section">
              <h2>Profile Information</h2>

              {error && (
                <Alert type="error" message={error} icon={<AlertCircle size={18} />} />
              )}

              {success && (
                <Alert
                  type="success"
                  message="Profile updated successfully!"
                  icon={<CheckCircle size={18} />}
                />
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="settings-form">
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="name">
                      <User size={16} /> Full Name
                    </label>
                    <input
                      id="name"
                      type="text"
                      placeholder="John Doe"
                      {...register('name')}
                      disabled={loading}
                    />
                    {errors.name && (
                      <span className="error">{errors.name.message}</span>
                    )}
                  </div>

                  <div className="form-group">
                    <label htmlFor="email">
                      <Mail size={16} /> Email Address
                    </label>
                    <input
                      id="email"
                      type="email"
                      placeholder="john@example.com"
                      {...register('email')}
                      disabled
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="phone">
                      <Phone size={16} /> Phone Number
                    </label>
                    <input
                      id="phone"
                      type="tel"
                      placeholder="+1 (555) 000-0000"
                      {...register('phone')}
                      disabled={loading}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="jobTitle">
                      <Briefcase size={16} /> Job Title
                    </label>
                    <input
                      id="jobTitle"
                      type="text"
                      placeholder="Security Analyst"
                      {...register('jobTitle')}
                      disabled={loading}
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="timezone">
                      <Globe size={16} /> Timezone
                    </label>
                    <select
                      id="timezone"
                      {...register('timezone')}
                      disabled={loading}
                    >
                      <option value="UTC">UTC</option>
                      <option value="EST">EST</option>
                      <option value="CST">CST</option>
                      <option value="MST">MST</option>
                      <option value="PST">PST</option>
                      <option value="GMT">GMT</option>
                      <option value="IST">IST</option>
                      <option value="JST">JST</option>
                    </select>
                  </div>
                </div>

                <button type="submit" disabled={loading} className="save-button">
                  <Save size={18} />
                  {loading ? 'Saving...' : 'Save Changes'}
                </button>
              </form>
            </div>
          )}

          {activeTab === 'preferences' && (
            <div className="settings-section">
              <h2>Notification Preferences</h2>
              <div className="pref-group">
                <label className="checkbox-label">
                  <input type="checkbox" defaultChecked />
                  <span>Email notifications for critical alerts</span>
                </label>
              </div>
              <div className="pref-group">
                <label className="checkbox-label">
                  <input type="checkbox" defaultChecked />
                  <span>Weekly security summary</span>
                </label>
              </div>
              <div className="pref-group">
                <label className="checkbox-label">
                  <input type="checkbox" defaultChecked />
                  <span>Product updates and announcements</span>
                </label>
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="settings-section">
              <h2>Security Settings</h2>
              <div className="security-item">
                <h3>Password</h3>
                <p>Change your account password</p>
                <button className="secondary-button">Update Password</button>
              </div>
              <div className="security-item">
                <h3>Two-Factor Authentication</h3>
                <p>Add an extra layer of security to your account</p>
                <button className="secondary-button">Enable 2FA</button>
              </div>
              <div className="security-item">
                <h3>Active Sessions</h3>
                <p>Manage your active login sessions</p>
                <button className="secondary-button">View Sessions</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
