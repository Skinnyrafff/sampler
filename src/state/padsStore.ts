import { create } from 'zustand';

export interface PadMeta {
  regionId: string | null;
}

const PAD_COUNT = 16;

interface PadsState {
  pads: PadMeta[];
  assignRegion: (index: number, regionId: string | null) => void;
}

export const usePadsStore = create<PadsState>((set) => ({
  pads: Array.from({ length: PAD_COUNT }, () => ({ regionId: null })),

  assignRegion: (index, regionId) =>
    set((state) => ({
      pads: state.pads.map((p, i) => (i === index ? { ...p, regionId } : p)),
    })),
}));
