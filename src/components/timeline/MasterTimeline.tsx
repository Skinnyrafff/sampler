import { useTimelineStore } from '../../state/timelineStore';
import { useTransportStore } from '../../state/transportStore';
import { useProjectStore } from '../../state/projectStore';
import { useAudioEngine } from '../../hooks/useAudioEngine';
import { TimelineTrack } from './TimelineTrack';

export const PIXELS_PER_SECOND = 60;
const MIN_SECONDS = 30;

export function MasterTimeline() {
  const trackCount = useTimelineStore((s) => s.trackCount);
  const blocks = useTimelineStore((s) => s.blocks);
  const addTrack = useTimelineStore((s) => s.addTrack);
  const isPlaying = useTransportStore((s) => s.isPlaying);
  const currentTime = useTransportStore((s) => s.currentTime);
  const sampleRate = useProjectStore((s) => s.sampleRate);
  const { playMaster, stopMaster, seekMaster } = useAudioEngine();

  const maxEnd = blocks.reduce(
    (max, b) => Math.max(max, b.startTime + (b.sourceEndSample - b.sourceStartSample) / sampleRate),
    0
  );
  const widthSeconds = Math.max(MIN_SECONDS, maxEnd + 5);
  const widthPx = widthSeconds * PIXELS_PER_SECOND;

  const handleSeekClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('.timeline-block')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    seekMaster((e.clientX - rect.left) / PIXELS_PER_SECOND);
  };

  return (
    <div className="master-timeline">
      <div className="master-timeline-header">
        <h2>Master</h2>
        <button type="button" onClick={() => (isPlaying ? stopMaster() : playMaster())}>
          {isPlaying ? 'Stop' : 'Play'}
        </button>
        <button type="button" onClick={addTrack}>
          + Pista
        </button>
        <span className="master-timeline-time">{currentTime.toFixed(2)}s</span>
      </div>
      <div className="master-timeline-tracks" style={{ width: widthPx }} onClick={handleSeekClick}>
        <div className="master-timeline-playhead" style={{ left: currentTime * PIXELS_PER_SECOND }} />
        {Array.from({ length: trackCount }, (_, i) => (
          <TimelineTrack key={i} trackIndex={i} blocks={blocks.filter((b) => b.trackIndex === i)} widthPx={widthPx} />
        ))}
      </div>
    </div>
  );
}
