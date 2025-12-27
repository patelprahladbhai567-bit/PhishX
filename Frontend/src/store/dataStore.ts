import { create } from 'zustand';
import api from '../services/api';
import type { Ticket, Rule } from '../types';

interface TicketState {
  tickets: Ticket[];
  loading: boolean;
  error: string | null;
  total: number;

  fetchTickets: (filters?: any) => Promise<void>;
  createTicket: (payload: any) => Promise<void>;
  updateTicket: (ticketId: string, payload: any) => Promise<void>;
  clearError: () => void;
}

interface RuleState {
  rules: Rule[];
  loading: boolean;
  error: string | null;
  total: number;

  fetchRules: (filters?: any) => Promise<void>;
  createRule: (payload: any) => Promise<void>;
  updateRule: (ruleId: string, payload: any) => Promise<void>;
  deleteRule: (ruleId: string) => Promise<void>;
  testRules: (payload: any) => Promise<any>;
  clearError: () => void;
}

export const useTicketStore = create<TicketState>((set) => ({
  tickets: [],
  loading: false,
  error: null,
  total: 0,

  fetchTickets: async (filters = {}) => {
    set({ loading: true, error: null });
    try {
      const response = await api.getTickets(filters);
      const data = response.data as any;

      set({
        tickets: data.tickets || [],
        total: data.total || 0,
        loading: false,
      });
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to fetch tickets';
      set({ error: errorMsg, loading: false });
      throw err;
    }
  },

  createTicket: async (payload: any) => {
    set({ loading: true, error: null });
    try {
      const response = await api.createTicket(payload);
      const data = response.data as any;

      set({ loading: false });
      return data;
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to create ticket';
      set({ error: errorMsg, loading: false });
      throw err;
    }
  },

  updateTicket: async (ticketId: string, payload: any) => {
    set({ loading: true, error: null });
    try {
      const response = await api.updateTicket(ticketId, payload);
      const data = response.data as any;

      set({ loading: false });
      return data;
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to update ticket';
      set({ error: errorMsg, loading: false });
      throw err;
    }
  },

  clearError: () => set({ error: null }),
}));

export const useRuleStore = create<RuleState>((set) => ({
  rules: [],
  loading: false,
  error: null,
  total: 0,

  fetchRules: async (filters = {}) => {
    set({ loading: true, error: null });
    try {
      const response = await api.getCustomRules(filters);
      const data = response.data as any;

      set({
        rules: data.rules || [],
        total: data.total || 0,
        loading: false,
      });
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to fetch rules';
      set({ error: errorMsg, loading: false });
      throw err;
    }
  },

  createRule: async (payload: any) => {
    set({ loading: true, error: null });
    try {
      const response = await api.createCustomRule(payload);
      const data = response.data as any;

      set({ loading: false });
      return data;
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to create rule';
      set({ error: errorMsg, loading: false });
      throw err;
    }
  },

  updateRule: async (ruleId: string, payload: any) => {
    set({ loading: true, error: null });
    try {
      const response = await api.updateCustomRule(ruleId, payload);
      const data = response.data as any;

      set({ loading: false });
      return data;
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to update rule';
      set({ error: errorMsg, loading: false });
      throw err;
    }
  },

  deleteRule: async (ruleId: string) => {
    set({ loading: true, error: null });
    try {
      await api.deleteCustomRule(ruleId);
      set({ loading: false });
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to delete rule';
      set({ error: errorMsg, loading: false });
      throw err;
    }
  },

  testRules: async (payload: any) => {
    set({ loading: true, error: null });
    try {
      const response = await api.testCustomRules(payload);
      set({ loading: false });
      return response.data;
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to test rules';
      set({ error: errorMsg, loading: false });
      throw err;
    }
  },

  clearError: () => set({ error: null }),
}));
