import { create } from 'zustand';

interface AutocutState {
  enabled: boolean;
  toggle: () => void;
}

export const useAutocutStore = create<AutocutState>((set) => ({
  enabled: false,
  toggle: () => set((s) => ({ enabled: !s.enabled })),
}));
