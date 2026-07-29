import { create } from 'zustand';

export interface TimelineBlock {
  id: string;
  trackIndex: number;
  padIndex: number;
  startTime: number;
  /** Snapshot de los límites en samples al momento de colocar el bloque —
   *  independiente del pad/región de origen, para poder recortarlo en el
   *  master sin afectar la asignación del pad. */
  sourceStartSample: number;
  sourceEndSample: number;
}

interface TimelineState {
  trackCount: number;
  blocks: TimelineBlock[];
  addTrack: () => void;
  addBlock: (block: Omit<TimelineBlock, 'id'>) => void;
  moveBlock: (id: string, startTime: number, trackIndex: number) => void;
  trimBlock: (id: string, sourceStartSample: number, sourceEndSample: number, startTime: number) => void;
  removeBlock: (id: string) => void;
}

const DEFAULT_TRACK_COUNT = 4;
let blockCounter = 0;

export const useTimelineStore = create<TimelineState>((set) => ({
  trackCount: DEFAULT_TRACK_COUNT,
  blocks: [],

  addTrack: () => set((state) => ({ trackCount: state.trackCount + 1 })),

  addBlock: (block) => {
    blockCounter += 1;
    const id = `block-${blockCounter}`;
    set((state) => ({ blocks: [...state.blocks, { ...block, id }] }));
  },

  moveBlock: (id, startTime, trackIndex) =>
    set((state) => ({
      blocks: state.blocks.map((b) => (b.id === id ? { ...b, startTime, trackIndex } : b)),
    })),

  trimBlock: (id, sourceStartSample, sourceEndSample, startTime) =>
    set((state) => ({
      blocks: state.blocks.map((b) =>
        b.id === id ? { ...b, sourceStartSample, sourceEndSample, startTime } : b
      ),
    })),

  removeBlock: (id) => set((state) => ({ blocks: state.blocks.filter((b) => b.id !== id) })),
}));
