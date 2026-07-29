import { useMemo } from 'react';
import { useDroppable, useDraggable } from '@dnd-kit/core';
import { usePadsStore } from '../../state/padsStore';
import { useRegionsStore } from '../../state/regionsStore';
import { useProjectStore } from '../../state/projectStore';
import { useAudioEngine } from '../../hooks/useAudioEngine';
import { PAD_KEYS } from '../../hooks/useKeyboardTrigger';
import { audioEngine } from '../../audio-engine/AudioEngine';
import { computePeaks } from '../../audio-engine/waveformPeaks';
import { MiniWaveform } from './MiniWaveform';
import { DRAG_TYPE_PAD, type PadDragData, type PadDropData } from '../../lib/dragTypes';

const PEAK_POINTS = 60;

interface PadProps {
  index: number;
}

export function Pad({ index }: PadProps) {
  const pad = usePadsStore((s) => s.pads[index]);
  const regions = useRegionsStore((s) => s.regions);
  const bufferVersion = useProjectStore((s) => s.bufferVersion);
  const { triggerPad } = useAudioEngine();

  const assignedRegion = regions.find((r) => r.id === pad.regionId);

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: `pad-${index}`,
    data: { index } satisfies PadDropData,
  });

  const { attributes, listeners, setNodeRef: setDragRef, isDragging } = useDraggable({
    id: `padsource-${index}`,
    data: { type: DRAG_TYPE_PAD, padIndex: index } satisfies PadDragData,
    disabled: !pad.regionId,
  });

  const setNodeRef = (node: HTMLElement | null) => {
    setDropRef(node);
    setDragRef(node);
  };

  const peaks = useMemo(() => {
    if (!assignedRegion) return null;
    const buffer = audioEngine.getBuffer();
    if (!buffer) return null;
    return computePeaks(buffer, assignedRegion.startSample, assignedRegion.endSample, PEAK_POINTS);
  }, [assignedRegion?.id, assignedRegion?.startSample, assignedRegion?.endSample, bufferVersion]);

  return (
    <div
      ref={setNodeRef}
      data-pad-index={index}
      className={`pad${isOver ? ' drop-over' : ''}${isDragging ? ' dragging' : ''}`}
      {...listeners}
      {...attributes}
    >
      <button
        type="button"
        className="pad-trigger"
        disabled={!pad.regionId}
        onClick={() => triggerPad(index)}
      >
        <span className="pad-key">{PAD_KEYS[index]}</span>
        {assignedRegion ? (
          <>
            <MiniWaveform peaks={peaks} />
            <span className="pad-name">{assignedRegion.name}</span>
          </>
        ) : (
          <span className="pad-name pad-name-empty">Vacío</span>
        )}
      </button>
    </div>
  );
}
