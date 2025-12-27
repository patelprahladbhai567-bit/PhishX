import { create } from 'zustand';
import api from '../services/api';
import type { Scan, ScanDetails } from '../types';

interface ScanState {
  scans: Scan[];
  currentScan: ScanDetails | null;
  loading: boolean;
  error: string | null;
  total: number;

  // Actions
  fetchScans: (limit?: number, offset?: number) => Promise<void>;
  fetchScanDetails: (scanId: string) => Promise<void>;
  lookupScan: (provider: string, messageId: string) => Promise<void>;
  clearError: () => void;
  clearCurrentScan: () => void;
}

export const useScanStore = create<ScanState>((set) => ({
  scans: [],
  currentScan: null,
  loading: false,
  error: null,
  total: 0,

  fetchScans: async (limit = 25, offset = 0) => {
    set({ loading: true, error: null });
    try {
      const response = await api.getScanHistory(limit, offset);
      const data = response.data as any;

      set({
        scans: data.scans || [],
        total: data.total || 0,
        loading: false,
      });
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to fetch scans';
      set({ error: errorMsg, loading: false });
      throw err;
    }
  },

  fetchScanDetails: async (scanId: string) => {
    set({ loading: true, error: null });
    try {
      const response = await api.getScanResults(scanId);
      const data = response.data as any;

      set({
        currentScan: data,
        loading: false,
      });
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to fetch scan details';
      set({ error: errorMsg, loading: false });
      throw err;
    }
  },

  lookupScan: async (provider: string, messageId: string) => {
    set({ loading: true, error: null });
    try {
      const response = await api.lookupByMessage(provider, messageId);
      const data = response.data as any;

      if (data.scan) {
        set({
          currentScan: data.scan,
          loading: false,
        });
      } else {
        set({ error: 'Scan not found', loading: false });
      }
    } catch (err: any) {
      const errorMsg = err.response?.data?.error || 'Failed to lookup scan';
      set({ error: errorMsg, loading: false });
      throw err;
    }
  },

  clearError: () => set({ error: null }),
  clearCurrentScan: () => set({ currentScan: null }),
}));
