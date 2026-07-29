import { usePadsStore } from '../state/padsStore';
import { useRegionsStore } from '../state/regionsStore';
import { useTimelineStore } from '../state/timelineStore';

export function assignRegionToPad(regionId: string, padIndex: number): void {
  usePadsStore.getState().assignRegion(padIndex, regionId);
}

function regionBounds(regionId: string): { startSample: number; endSample: number } | null {
  const region = useRegionsStore.getState().regions.find((r) => r.id === regionId);
  if (!region) return null;
  return { startSample: region.startSample, endSample: region.endSample };
}

export function placeRegionOnTrack(regionId: string, trackIndex: number, startTime: number): void {
  const pads = usePadsStore.getState().pads;
  let padIndex = pads.findIndex((p) => p.regionId === regionId);
  if (padIndex === -1) padIndex = pads.findIndex((p) => p.regionId === null);
  if (padIndex === -1) return;
  if (pads[padIndex].regionId !== regionId) {
    assignRegionToPad(regionId, padIndex);
  }
  const bounds = regionBounds(regionId);
  if (!bounds) return;
  useTimelineStore.getState().addBlock({
    trackIndex,
    padIndex,
    startTime: Math.max(0, startTime),
    sourceStartSample: bounds.startSample,
    sourceEndSample: bounds.endSample,
  });
}

export function placePadOnTrack(padIndex: number, trackIndex: number, startTime: number): void {
  const pad = usePadsStore.getState().pads[padIndex];
  if (!pad?.regionId) return;
  const bounds = regionBounds(pad.regionId);
  if (!bounds) return;
  useTimelineStore.getState().addBlock({
    trackIndex,
    padIndex,
    startTime: Math.max(0, startTime),
    sourceStartSample: bounds.startSample,
    sourceEndSample: bounds.endSample,
  });
}
