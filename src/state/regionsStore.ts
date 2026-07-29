import { create } from 'zustand';

export interface RegionMeta {
  id: string;
  name: string;
  startSample: number;
  endSample: number;
}

interface RegionsState {
  regions: RegionMeta[];
  history: RegionMeta[][];
  addRegion: (region: RegionMeta) => void;
  removeRegion: (id: string) => void;
  renameRegion: (id: string, name: string) => void;
  updateBounds: (id: string, startSample: number, endSample: number) => void;
  undo: () => void;
}

const HISTORY_LIMIT = 20;

export const useRegionsStore = create<RegionsState>((set) => ({
  regions: [],
  history: [],

  addRegion: (region) => {
    set((state) => ({
      history: [...state.history, state.regions].slice(-HISTORY_LIMIT),
      regions: [...state.regions, region],
    }));
  },

  removeRegion: (id) => {
    set((state) => ({
      history: [...state.history, state.regions].slice(-HISTORY_LIMIT),
      regions: state.regions.filter((r) => r.id !== id),
    }));
  },

  renameRegion: (id, name) => {
    set((state) => ({
      regions: state.regions.map((r) => (r.id === id ? { ...r, name } : r)),
    }));
  },

  updateBounds: (id, startSample, endSample) => {
    set((state) => ({
      regions: state.regions.map((r) => (r.id === id ? { ...r, startSample, endSample } : r)),
    }));
  },

  undo: () => {
    set((state) => {
      if (state.history.length === 0) return state;
      const previous = state.history[state.history.length - 1];
      return {
        regions: previous,
        history: state.history.slice(0, -1),
      };
    });
  },
}));
