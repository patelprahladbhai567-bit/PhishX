import { create } from 'zustand';
import api from '../services/api';

export interface Organization {
  id: string;
  name: string;
  email?: string;
  adminEmail?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  employeeCount?: number;
  scanCount?: number;
  highRiskCount?: number;
  createdAt?: string;
  activeCount?: number;
  pushoverConfigured?: number;
  pushoverNotConfigured?: number;
}

export interface OrganizationStatistics {
  totalEmployees: number;
  totalScans: number;
  highRiskCount: number;
  criticalCount: number;
  riskDistribution: Record<string, number>;
}

export interface SuperAdminDashboard {
  summary?: {
    totalOrganizations: number;
    totalEmployees: number;
    totalScans: number;
    adminCount: number;
  };
  riskDistribution?: Record<string, number>;
  recentScans?: any[];
  topThreats?: any[];
  organizationStats?: any[];
}

interface SuperAdminStore {
  // State
  organizations: Organization[];
  currentOrganization: Organization | null;
  organizationStats: OrganizationStatistics | null;
  dashboardData: SuperAdminDashboard | null;
  organizationScans: any[];
  organizationAnalytics: any;
  userAnalytics: any;
  allUsers: any[];
  loading: boolean;
  error: string | null;
  success: string | null;

  // Actions
  fetchDashboard: () => Promise<void>;
  fetchAllOrganizations: () => Promise<void>;
  fetchAllUsers: () => Promise<void>;
  fetchOrganization: (orgId: string) => Promise<void>;
  fetchOrganizationStatistics: (orgId: string) => Promise<void>;
  fetchOrganizationScans: (orgId: string, limit?: number, offset?: number) => Promise<void>;
  fetchOrganizationAnalytics: () => Promise<void>;
  fetchUserAnalytics: (userId: string) => Promise<void>;
  createOrganization: (data: any) => Promise<Organization | null>;
  updateOrganization: (orgId: string, data: any) => Promise<void>;
  deleteOrganization: (orgId: string) => Promise<void>;
  createSuperAdmin: (data: { email: string; password: string; name: string }) => Promise<void>;
  getOrganizationCustomRules: (orgId: string) => Promise<any[]>;
  clearError: () => void;
  clearSuccess: () => void;
  setError: (error: string) => void;
  setSuccess: (message: string) => void;
}

export const useSuperAdminStore = create<SuperAdminStore>((set) => ({
  // Initial state
  organizations: [],
  currentOrganization: null,
  organizationStats: null,
  dashboardData: null,
  organizationScans: [],
  organizationAnalytics: null,
  userAnalytics: null,
  allUsers: [],
  loading: false,
  error: null,
  success: null,

  // Actions
  fetchDashboard: async () => {
    set({ loading: true, error: null });
    try {
      const response = await api.getSuperAdminDashboard();
      const dashboardData = response.data.data || response.data;
      set({ dashboardData, loading: false });
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || 'Failed to fetch dashboard';
      set({ error: errorMsg, loading: false });
      console.error('Dashboard fetch error:', err);
    }
  },

  fetchAllOrganizations: async () => {
    set({ loading: true, error: null });
    try {
      console.log('🔄 Fetching organizations from API...');
      const response = await api.getAllOrganizations();
      console.log('📡 Full API Response:', JSON.stringify(response, null, 2));
      console.log('📡 response.data:', response.data);
      console.log('📡 response.data.data:', response.data?.data);
      const orgsData = response.data.data || response.data;
      console.log('📦 Raw organizations data from API:', orgsData);
      console.log('📦 First org scanCount:', orgsData?.[0]?.scanCount);
      
      if (!Array.isArray(orgsData)) {
        console.warn('⚠️ Response data is not an array:', typeof orgsData);
      }
      
      const organizations = Array.isArray(orgsData) ? orgsData.map((org: any) => {
        // Get the first admin user's email if available
        const adminUser = org.users?.find((u: any) => u.role === 'ADMIN' || u.role === 'SUPER_ADMIN');
        const adminEmail = adminUser?.email || org.email || 'N/A';
        
        const mapped = {
          ...org,
          adminEmail: adminEmail,
          employeeCount: org.userCount || org.employeeCount || 0,
          scanCount: org.scanCount || 0,
          activeCount: org.activeCount || 0,
          pushoverConfigured: org.pushoverConfigured || 0,
          pushoverNotConfigured: org.pushoverNotConfigured || 0
        };
        console.log(`🏢 ${org.name}: admin=${adminEmail}, scanCount=${mapped.scanCount}, employeeCount=${mapped.employeeCount}, pushover=${mapped.pushoverConfigured}/${mapped.employeeCount}`);
        return mapped;
      }) : [];
      console.log('✅ Mapped organizations:', organizations);
      set({ organizations, loading: false });
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || 'Failed to fetch organizations';
      console.error('❌ Organizations fetch error:', err);
      console.error('Error details:', {
        message: err.message,
        status: err?.response?.status,
        data: err?.response?.data
      });
      set({ error: errorMsg, loading: false });
    }
  },

  fetchAllUsers: async () => {
    set({ loading: true, error: null });
    try {
      console.log('🔄 Fetching all system users...');
      const response = await api.getAllSystemUsers();
      const usersData = response.data.data || response.data;
      console.log('📦 Users data:', usersData);
      
      set({ allUsers: Array.isArray(usersData) ? usersData : [], loading: false });
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || 'Failed to fetch users';
      set({ error: errorMsg, loading: false });
      console.error('Users fetch error:', err);
    }
  },

  fetchOrganization: async (orgId: string) => {
    set({ loading: true, error: null });
    try {
      const response = await api.getOrganizationDetails(orgId);
      const currentOrganization = response.data.data || response.data;
      set({ currentOrganization, loading: false });
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || 'Failed to fetch organization';
      set({ error: errorMsg, loading: false });
      console.error('Organization fetch error:', err);
    }
  },

  fetchOrganizationStatistics: async (orgId: string) => {
    set({ loading: true, error: null });
    try {
      const response = await api.getOrganizationStatisticsAdmin(orgId);
      const organizationStats = response.data.data || response.data;
      set({ organizationStats, loading: false });
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || 'Failed to fetch statistics';
      set({ error: errorMsg, loading: false });
      console.error('Statistics fetch error:', err);
    }
  },

  fetchOrganizationScans: async (orgId: string, limit = 100, offset = 0) => {
    set({ loading: true, error: null });
    try {
      const response = await api.getOrganizationScans(orgId, limit, offset);
      const data = response.data.data || response.data;
      const organizationScans = Array.isArray(data?.scans) ? data.scans : [];
      set({ organizationScans, loading: false });
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || 'Failed to fetch scans';
      set({ error: errorMsg, loading: false });
      console.error('Scans fetch error:', err);
    }
  },

  fetchOrganizationAnalytics: async () => {
    set({ loading: true, error: null });
    try {
      const response = await api.getOrganizationAnalyticsAdmin();
      const organizationAnalytics = response.data.data || response.data;
      set({ organizationAnalytics, loading: false });
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || 'Failed to fetch analytics';
      set({ error: errorMsg, loading: false });
      console.error('Analytics fetch error:', err);
    }
  },

  fetchUserAnalytics: async (userId: string) => {
    set({ loading: true, error: null });
    try {
      const response = await api.getUserAnalyticsReport(userId);
      const userAnalytics = response.data.data || response.data;
      set({ userAnalytics, loading: false });
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || 'Failed to fetch user analytics';
      set({ error: errorMsg, loading: false });
      console.error('User analytics fetch error:', err);
    }
  },

  createOrganization: async (data: any) => {
    set({ loading: true, error: null });
    try {
      const response = await api.createNewOrganization(data);
      const newOrg = response.data.data || response.data;
      
      set((state) => ({
        organizations: [...state.organizations, newOrg],
        loading: false,
        success: 'Organization created successfully',
      }));

      return newOrg;
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || 'Failed to create organization';
      set({ error: errorMsg, loading: false });
      console.error('Create organization error:', err);
      return null;
    }
  },

  updateOrganization: async (orgId: string, data: any) => {
    set({ loading: true, error: null });
    try {
      const response = await api.updateOrganizationDetails(orgId, data);
      const updatedOrg = response.data.data || response.data;
      
      set((state) => ({
        organizations: state.organizations.map((org) => (org.id === orgId ? updatedOrg : org)),
        currentOrganization: updatedOrg,
        loading: false,
        success: 'Organization updated successfully',
      }));
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || 'Failed to update organization';
      set({ error: errorMsg, loading: false });
      console.error('Update organization error:', err);
    }
  },

  deleteOrganization: async (orgId: string) => {
    set({ loading: true, error: null });
    try {
      await api.deleteOrganizationByAdmin(orgId);
      
      set((state) => ({
        organizations: state.organizations.filter((org) => org.id !== orgId),
        // Also remove users from that organization
        allUsers: state.allUsers.filter((user: any) => user.orgId !== orgId),
        loading: false,
        success: 'Organization deleted successfully',
      }));
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || 'Failed to delete organization';
      set({ error: errorMsg, loading: false });
      console.error('Delete organization error:', err);
    }
  },

  createSuperAdmin: async (data: { email: string; password: string; name: string }) => {
    set({ loading: true, error: null });
    try {
      await api.createSuperAdmin(data);
      set({ loading: false, success: 'Super admin created successfully' });
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || 'Failed to create super admin';
      set({ error: errorMsg, loading: false });
      console.error('Create super admin error:', err);
      throw err;
    }
  },

  getOrganizationCustomRules: async (orgId: string) => {
    set({ loading: true, error: null });
    try {
      const response = await api.getOrganizationCustomRules(orgId);
      const rules = response.data.data || response.data || [];
      set({ loading: false });
      return Array.isArray(rules) ? rules : [];
    } catch (err: any) {
      const errorMsg = err?.response?.data?.error || 'Failed to fetch custom rules';
      set({ error: errorMsg, loading: false });
      console.error('Custom rules fetch error:', err);
      return [];
    }
  },

  clearError: () => set({ error: null }),
  clearSuccess: () => set({ success: null }),
  setError: (error: string) => set({ error }),
  setSuccess: (message: string) => set({ success: message }),
}));
