import { useDroppable } from '@dnd-kit/core';
import type { TimelineBlock } from '../../state/timelineStore';
import type { TrackDropData } from '../../lib/dragTypes';
import { TimelineBlockView } from './TimelineBlock';

interface TimelineTrackProps {
  trackIndex: number;
  blocks: TimelineBlock[];
  widthPx: number;
}

export function TimelineTrack({ trackIndex, blocks, widthPx }: TimelineTrackProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `track-${trackIndex}`,
    data: { trackIndex } satisfies TrackDropData,
  });

  return (
    <div
      ref={setNodeRef}
      data-track-index={trackIndex}
      className={`timeline-track${isOver ? ' drop-over' : ''}`}
      style={{ width: widthPx }}
    >
      {blocks.map((block) => (
        <TimelineBlockView key={block.id} block={block} />
      ))}
    </div>
  );
}
