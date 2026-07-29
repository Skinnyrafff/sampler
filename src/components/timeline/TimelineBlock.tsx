import { useEffect, useMemo, useRef, useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { useProjectStore } from '../../state/projectStore';
import { useTimelineStore, type TimelineBlock } from '../../state/timelineStore';
import { DRAG_TYPE_TIMELINE_BLOCK, type TimelineBlockDragData } from '../../lib/dragTypes';
import { audioEngine } from '../../audio-engine/AudioEngine';
import { computePeaks } from '../../audio-engine/waveformPeaks';
import { PIXELS_PER_SECOND } from './MasterTimeline';

const MIN_DURATION_SECONDS = 0.05;
const PEAK_POINTS = 100;

interface TimelineBlockProps {
  block: TimelineBlock;
}

function BlockWaveform({ startSample, endSample }: { startSample: number; endSample: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bufferVersion = useProjectStore((s) => s.bufferVersion);
  const peaks = useMemo(() => {
    const buffer = audioEngine.getBuffer();
    if (!buffer) return null;
    return computePeaks(buffer, startSample, endSample, PEAK_POINTS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startSample, endSample, bufferVersion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    if (!peaks) return;
    ctx.fillStyle = 'rgba(16, 19, 26, 0.55)';
    const numPoints = peaks.length / 2;
    const mid = height / 2;
    for (let i = 0; i < numPoints; i++) {
      const min = peaks[i * 2];
      const max = peaks[i * 2 + 1];
      const x = (i / numPoints) * width;
      const barWidth = width / numPoints;
      const yTop = mid - max * mid;
      const yBottom = mid - min * mid;
      ctx.fillRect(x, yTop, Math.max(1, barWidth), Math.max(1, yBottom - yTop));
    }
  }, [peaks]);

  return <canvas ref={canvasRef} width={PEAK_POINTS} height={40} className="timeline-block-waveform" />;
}

export function TimelineBlockView({ block }: TimelineBlockProps) {
  const removeBlock = useTimelineStore((s) => s.removeBlock);
  const trimBlock = useTimelineStore((s) => s.trimBlock);
  const sampleRate = useProjectStore((s) => s.sampleRate);

  const [preview, setPreview] = useState<{ startTime: number; startSample: number; endSample: number } | null>(
    null
  );
  const dragState = useRef<{
    edge: 'left' | 'right';
    startClientX: number;
    startTime: number;
    sourceStartSample: number;
    sourceEndSample: number;
  } | null>(null);
  const latestPreviewRef = useRef<{ startTime: number; startSample: number; endSample: number } | null>(null);

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `timelineblock-${block.id}`,
    data: { type: DRAG_TYPE_TIMELINE_BLOCK, blockId: block.id } satisfies TimelineBlockDragData,
  });

  const startTime = preview?.startTime ?? block.startTime;
  const sourceStartSample = preview?.startSample ?? block.sourceStartSample;
  const sourceEndSample = preview?.endSample ?? block.sourceEndSample;
  const duration = (sourceEndSample - sourceStartSample) / sampleRate;

  const style: React.CSSProperties = {
    left: startTime * PIXELS_PER_SECOND,
    width: Math.max(6, duration * PIXELS_PER_SECOND),
    transform: transform ? `translateX(${transform.x}px)` : undefined,
  };

  const handleResizePointerDown = (edge: 'left' | 'right') => (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const buffer = audioEngine.getBuffer();
    const bufferLength = buffer ? buffer.length : block.sourceEndSample;
    const minSamples = Math.max(1, Math.round(MIN_DURATION_SECONDS * sampleRate));

    dragState.current = {
      edge,
      startClientX: e.clientX,
      startTime: block.startTime,
      sourceStartSample: block.sourceStartSample,
      sourceEndSample: block.sourceEndSample,
    };

    const onMove = (moveEvent: PointerEvent) => {
      const drag = dragState.current;
      if (!drag) return;
      const deltaPx = moveEvent.clientX - drag.startClientX;
      const deltaSamples = Math.round((deltaPx / PIXELS_PER_SECOND) * sampleRate);

      let next: { startTime: number; startSample: number; endSample: number };
      if (drag.edge === 'left') {
        const newStart = Math.min(
          Math.max(0, drag.sourceStartSample + deltaSamples),
          drag.sourceEndSample - minSamples
        );
        const newStartTime = Math.max(0, drag.startTime + (newStart - drag.sourceStartSample) / sampleRate);
        next = { startTime: newStartTime, startSample: newStart, endSample: drag.sourceEndSample };
      } else {
        const newEnd = Math.max(
          Math.min(bufferLength, drag.sourceEndSample + deltaSamples),
          drag.sourceStartSample + minSamples
        );
        next = { startTime: drag.startTime, startSample: drag.sourceStartSample, endSample: newEnd };
      }
      latestPreviewRef.current = next;
      setPreview(next);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dragState.current = null;
      const finalPreview = latestPreviewRef.current;
      latestPreviewRef.current = null;
      setPreview(null);
      if (finalPreview) {
        trimBlock(block.id, finalPreview.startSample, finalPreview.endSample, finalPreview.startTime);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div
      ref={setNodeRef}
      className={`timeline-block${isDragging ? ' dragging' : ''}`}
      style={style}
      {...listeners}
      {...attributes}
    >
      <div
        className="timeline-block-handle timeline-block-handle-left"
        onPointerDown={handleResizePointerDown('left')}
      />
      <BlockWaveform startSample={sourceStartSample} endSample={sourceEndSample} />
      <span className="timeline-block-label">Pad {block.padIndex + 1}</span>
      <button
        type="button"
        className="timeline-block-remove"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => removeBlock(block.id)}
      >
        ✕
      </button>
      <div
        className="timeline-block-handle timeline-block-handle-right"
        onPointerDown={handleResizePointerDown('right')}
      />
    </div>
  );
}
