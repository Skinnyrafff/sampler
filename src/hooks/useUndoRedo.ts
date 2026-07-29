import { useRegionsStore } from '../state/regionsStore';

export function useUndoRedo() {
  const canUndo = useRegionsStore((s) => s.history.length > 0);
  const undo = useRegionsStore((s) => s.undo);
  return { canUndo, undo };
}
