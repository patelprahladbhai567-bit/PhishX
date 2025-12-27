import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '../services/api';
import { Alert } from '../components/Common/Alert';
import { Spinner } from '../components/Common/Spinner';
import { Users, Plus, Trash2, RefreshCw, Mail } from 'lucide-react';
import './EmployeeManagement.css';

const inviteSchema = z.object({
  email: z.string().email('Valid email required'),
  name: z.string().min(2, 'Name required'),
});

type InviteFormData = z.infer<typeof inviteSchema>;

interface Employee {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  connected: boolean;
  createdAt: string;
}

export const EmployeeManagement: React.FC = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [resending, setResending] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InviteFormData>({
    resolver: zodResolver(inviteSchema),
  });

  // Get organization ID from user data
  // Note: API calls use authenticated user from JWT token

  useEffect(() => {
    fetchEmployees();
  }, []);

  const fetchEmployees = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.listOrgUsers();
      console.log('API Response:', response);
      // Backend returns { success: true, data: users, total, limit, offset }
      setEmployees(response.data?.data || []);
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || 'Failed to load employees';
      setError(msg);
      console.error('Error fetching employees:', err);
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (data: InviteFormData) => {
    try {
      setError(null);
      setSuccess(null);

      await api.inviteUser(data.email, data.name);
      
      setSuccess(`Invitation sent to ${data.email}`);
      reset();
      setShowInviteForm(false);

      // Refresh employee list
      setTimeout(() => fetchEmployees(), 500);
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Failed to send invitation';
      setError(msg);
      console.error('Error inviting user:', err);
    }
  };

  const handleRemoveEmployee = async (userId: string) => {
    if (window.confirm('Are you sure you want to remove this employee?')) {
      try {
        setDeleting(userId);
        setError(null);
        
        await api.removeOrgUser(userId);
        
        setSuccess('Employee removed successfully');
        setEmployees(employees.filter(e => e.id !== userId));
      } catch (err: any) {
        const msg = err?.response?.data?.error || 'Failed to remove employee';
        setError(msg);
        console.error('Error removing employee:', err);
      } finally {
        setDeleting(null);
      }
    }
  };

  const handleResendInvite = async (email: string) => {
    try {
      setError(null);
      setResending(email)
      
      await api.resendInviteLink(email);
      
      setSuccess(`Invitation resent to ${email}`);
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Failed to resend invitation';
      setError(msg);
      console.error('Error resending invitation:', err);
    } finally {
      setResending(null);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getStatusBadge = (status: string, connected: boolean) => {
    if (!connected) {
      return <span className="badge badge-pending">Pending</span>;
    }
    return status === 'ACTIVE' ? (
      <span className="badge badge-active">Active</span>
    ) : (
      <span className="badge badge-inactive">Inactive</span>
    );
  };

  return (
    <div className="employee-management">
      <div className="em-header">
        <div className="em-title-section">
          <Users size={32} className="em-icon" />
          <div>
            <h1>Employee Management</h1>
            <p>Manage your organization's team members</p>
          </div>
        </div>
        <div className="em-actions">
          <button
            className="btn btn-primary"
            onClick={() => setShowInviteForm(!showInviteForm)}
          >
            <Plus size={20} />
            Invite Employee
          </button>
          <button className="btn btn-secondary" onClick={fetchEmployees}>
            <RefreshCw size={20} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <Alert
          type="error"
          title="Error"
          message={error}
          onClose={() => setError(null)}
        />
      )}

      {success && (
        <Alert
          type="success"
          title="Success"
          message={success}
          onClose={() => setSuccess(null)}
        />
      )}

      {showInviteForm && (
        <div className="invite-form-container">
          <h2>Send Invitation</h2>
          <form onSubmit={handleSubmit(onSubmit)} className="invite-form">
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="email">Email Address</label>
                <input
                  id="email"
                  type="email"
                  placeholder="employee@company.com"
                  {...register('email')}
                  className={errors.email ? 'error' : ''}
                />
                {errors.email && (
                  <span className="error-message">{errors.email.message}</span>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="name">Full Name</label>
                <input
                  id="name"
                  type="text"
                  placeholder="John Doe"
                  {...register('name')}
                  className={errors.name ? 'error' : ''}
                />
                {errors.name && (
                  <span className="error-message">{errors.name.message}</span>
                )}
              </div>
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isSubmitting}
              >
                {isSubmitting ? <Spinner /> : 'Send Invitation'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setShowInviteForm(false);
                  reset();
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="employees-section">
        <div className="section-header">
          <h2>Team Members ({employees.length})</h2>
        </div>

        {loading ? (
          <div className="loading-container">
            <Spinner />
          </div>
        ) : employees.length === 0 ? (
          <div className="empty-state">
            <Users size={48} />
            <p>No employees yet. Start by inviting team members.</p>
          </div>
        ) : (
          <div className="employees-table-container">
            <table className="employees-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => (
                  <tr key={emp.id} className="employee-row">
                    <td className="employee-name">
                      <div className="avatar">{emp.name?.charAt(0) || '?'}</div>
                      <span>{emp.name || 'N/A'}</span>
                    </td>
                    <td className="employee-email">{emp.email}</td>
                    <td>
                      <span className="role-badge">{emp.role}</span>
                    </td>
                    <td>{getStatusBadge(emp.status, emp.connected)}</td>
                    <td className="date-cell">{formatDate(emp.createdAt)}</td>
                    <td className="actions-cell">
                      <div className="action-buttons">
                        {!emp.connected && (
                          <button
                            className="btn-action resend-btn"
                            onClick={() => handleResendInvite(emp.email)}
                            disabled={resending === emp.email}
                            title="Resend invitation"
                          >
                            <Mail size={16} />
                            {resending === emp.email ? '...' : 'Resend'}
                          </button>
                        )}
                        <button
                          className="btn-action delete-btn"
                          onClick={() => handleRemoveEmployee(emp.id)}
                          disabled={deleting === emp.id}
                          title="Remove user"
                        >
                          <Trash2 size={16} />
                          {deleting === emp.id ? '...' : 'Remove'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default EmployeeManagement;
