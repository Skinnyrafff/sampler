import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { FileImport } from './components/layout/FileImport';
import { WaveformEditor } from './components/waveform/WaveformEditor';
import { PadGrid } from './components/pads/PadGrid';
import { MasterTimeline, PIXELS_PER_SECOND } from './components/timeline/MasterTimeline';
import { useProjectStore } from './state/projectStore';
import { useTimelineStore } from './state/timelineStore';
import { assignRegionToPad, placePadOnTrack, placeRegionOnTrack } from './lib/regionPlacement';
import {
  DRAG_TYPE_PAD,
  DRAG_TYPE_REGION,
  DRAG_TYPE_TIMELINE_BLOCK,
  type PadDragData,
  type PadDropData,
  type RegionDragData,
  type TimelineBlockDragData,
  type TrackDropData,
} from './lib/dragTypes';
import './App.css';

function isPadDrop(data: unknown): data is PadDropData {
  return !!data && typeof (data as PadDropData).index === 'number';
}

function isTrackDrop(data: unknown): data is TrackDropData {
  return !!data && typeof (data as TrackDropData).trackIndex === 'number';
}

function dropStartTime(event: DragEndEvent): number {
  const trackRect = event.over!.rect;
  const pointerLeft = event.active.rect.current.translated?.left ?? trackRect.left;
  const relativeX = Math.max(0, pointerLeft - trackRect.left);
  return relativeX / PIXELS_PER_SECOND;
}

function App() {
  const { fileName, isLoaded, duration, sampleRate, numberOfChannels } = useProjectStore();

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const dragData = active.data.current as
      | RegionDragData
      | PadDragData
      | TimelineBlockDragData
      | undefined;
    if (!dragData) return;
    const dropData = over.data.current;

    if (dragData.type === DRAG_TYPE_REGION) {
      if (isPadDrop(dropData)) {
        assignRegionToPad(dragData.regionId, dropData.index);
      } else if (isTrackDrop(dropData)) {
        placeRegionOnTrack(dragData.regionId, dropData.trackIndex, dropStartTime(event));
      }
      return;
    }

    if (dragData.type === DRAG_TYPE_PAD) {
      if (isTrackDrop(dropData)) {
        placePadOnTrack(dragData.padIndex, dropData.trackIndex, dropStartTime(event));
      }
      return;
    }

    if (dragData.type === DRAG_TYPE_TIMELINE_BLOCK) {
      if (!isTrackDrop(dropData)) return;
      const block = useTimelineStore.getState().blocks.find((b) => b.id === dragData.blockId);
      if (!block) return;
      const newStartTime = Math.max(0, block.startTime + event.delta.x / PIXELS_PER_SECOND);
      useTimelineStore.getState().moveBlock(block.id, newStartTime, dropData.trackIndex);
    }
  };

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="app-shell">
        <FileImport />
        <WaveformEditor />
        {isLoaded && (
          <dl className="project-info">
            <dt>Archivo</dt>
            <dd>{fileName}</dd>
            <dt>Duración</dt>
            <dd>{duration.toFixed(2)} s</dd>
            <dt>Sample rate</dt>
            <dd>{sampleRate} Hz</dd>
            <dt>Canales</dt>
            <dd>{numberOfChannels}</dd>
          </dl>
        )}
        <PadGrid />
        <MasterTimeline />
      </div>
    </DndContext>
  );
}

export default App;
