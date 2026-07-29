import { create } from 'zustand';
import { audioEngine } from '../audio-engine/AudioEngine';

interface ProjectState {
  fileName: string | null;
  fileUrl: string | null;
  duration: number;
  sampleRate: number;
  numberOfChannels: number;
  isLoaded: boolean;
  isLoading: boolean;
  error: string | null;
  loadFile: (file: File) => Promise<void>;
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

  loadFile: async (file: File) => {
    set({ isLoading: true, error: null });
    try {
      const buffer = await audioEngine.loadFile(file);
      const previousUrl = get().fileUrl;
      if (previousUrl) URL.revokeObjectURL(previousUrl);
      set({
        fileName: file.name,
        fileUrl: URL.createObjectURL(file),
        duration: buffer.duration,
        sampleRate: buffer.sampleRate,
        numberOfChannels: buffer.numberOfChannels,
        isLoaded: true,
        isLoading: false,
      });
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'No se pudo cargar el archivo',
        isLoading: false,
      });
    }
  },
}));
