import { create } from 'zustand';
import { audioEngine } from '../audio-engine/AudioEngine';
import { detectBpm } from '../audio-engine/bpmDetect';

interface ProjectState {
  fileName: string | null;
  fileUrl: string | null;
  duration: number;
  sampleRate: number;
  numberOfChannels: number;
  isLoaded: boolean;
  isLoading: boolean;
  error: string | null;
  bpm: number | null;
  isDetectingBpm: boolean;
  /** Se incrementa cada vez que el buffer activo cambia (ej. tras repitchar), para
   *  que componentes que leen audioEngine.getBuffer() imperativamente sepan cuándo
   *  volver a dibujar/recalcular. */
  bufferVersion: number;
  loadFile: (file: File) => Promise<void>;
  notifyBufferChanged: () => void;
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  fileName: null,
  fileUrl: null,
  duration: 0,
  sampleRate: 0,
  numberOfChannels: 0,
  isLoaded: false,
  isLoading: false,
  error: null,
  bpm: null,
  isDetectingBpm: false,
  bufferVersion: 0,

  loadFile: async (file: File) => {
    set({ isLoading: true, error: null, bpm: null });
    try {
      const buffer = await audioEngine.loadFile(file);
      const previousUrl = get().fileUrl;
      if (previousUrl) URL.revokeObjectURL(previousUrl);
      set((state) => ({
        fileName: file.name,
        fileUrl: URL.createObjectURL(file),
        duration: buffer.duration,
        sampleRate: buffer.sampleRate,
        numberOfChannels: buffer.numberOfChannels,
        isLoaded: true,
        isLoading: false,
        bufferVersion: state.bufferVersion + 1,
      }));

      set({ isDetectingBpm: true });
      const bpm = await detectBpm(buffer);
      set({ bpm, isDetectingBpm: false });
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'No se pudo cargar el archivo',
        isLoading: false,
        isDetectingBpm: false,
      });
    }
  },

  notifyBufferChanged: () => set((state) => ({ bufferVersion: state.bufferVersion + 1 })),
}));
