import { create } from 'zustand';

interface PitchState {
  semitones: number;
  targetBpm: number | null;
  isProcessing: boolean;
  setSemitones: (v: number) => void;
  setTargetBpm: (v: number | null) => void;
  setProcessing: (v: boolean) => void;
  reset: () => void;
}

export const usePitchStore = create<PitchState>((set) => ({
  semitones: 0,
  targetBpm: null,
  isProcessing: false,
  setSemitones: (semitones) => set({ semitones }),
  setTargetBpm: (targetBpm) => set({ targetBpm }),
  setProcessing: (isProcessing) => set({ isProcessing }),
  reset: () => set({ semitones: 0, targetBpm: null, isProcessing: false }),
}));
