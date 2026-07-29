import { useCallback } from 'react';
import { audioEngine, type Voice } from '../audio-engine/AudioEngine';
import { Scheduler, SCHEDULE_AHEAD_S } from '../audio-engine/Scheduler';
import { usePadsStore } from '../state/padsStore';
import { useRegionsStore } from '../state/regionsStore';
import { useTimelineStore, type TimelineBlock } from '../state/timelineStore';
import { useTransportStore } from '../state/transportStore';
import { useAutocutStore } from '../state/autocutStore';

function getRegionForPad(index: number) {
  const pad = usePadsStore.getState().pads[index];
  if (!pad?.regionId) return null;
  return useRegionsStore.getState().regions.find((r) => r.id === pad.regionId) ?? null;
}

function afterTrigger(voice: Voice | null): Voice | null {
  if (voice && useAutocutStore.getState().enabled) {
    audioEngine.stopAllVoices(voice);
  }
  return voice;
}

function triggerPadNow(index: number): Voice | null {
  const region = getRegionForPad(index);
  if (!region) return null;
  return afterTrigger(audioEngine.triggerPad(index, region));
}

/** Dispara un bloque de la master timeline usando SU PROPIO snapshot de samples
 *  (no la región actualmente asignada al pad), para que el trim del bloque sea
 *  independiente de lo que pase después con el pad. */
function triggerBlockNow(block: TimelineBlock, when: number): Voice | null {
  const blockRegion = {
    id: block.id,
    startSample: block.sourceStartSample,
    endSample: block.sourceEndSample,
  };
  return afterTrigger(audioEngine.triggerPad(block.padIndex, blockRegion, { when }));
}

// --- Reproducción de la master timeline (look-ahead scheduler) ---

let ctxStartTime = 0;
let transportStartTime = 0;
const dispatchedBlockIds = new Set<string>();

const masterScheduler = new Scheduler(() => {
  const horizon = audioEngine.currentTime + SCHEDULE_AHEAD_S;
  const { blocks } = useTimelineStore.getState();

  for (const block of blocks) {
    if (dispatchedBlockIds.has(block.id)) continue;
    const absoluteTime = ctxStartTime + (block.startTime - transportStartTime);
    if (absoluteTime < horizon) {
      dispatchedBlockIds.add(block.id);
      triggerBlockNow(block, Math.max(absoluteTime, audioEngine.currentTime));
    }
  }

  const elapsedTransportTime = transportStartTime + (audioEngine.currentTime - ctxStartTime);
  useTransportStore.getState().setCurrentTime(elapsedTransportTime);
});

function reanchor(time: number): void {
  const clamped = Math.max(0, time);
  ctxStartTime = audioEngine.currentTime;
  transportStartTime = clamped;
  dispatchedBlockIds.clear();
  for (const block of useTimelineStore.getState().blocks) {
    if (block.startTime < clamped) dispatchedBlockIds.add(block.id);
  }
}

function playMaster(): void {
  reanchor(useTransportStore.getState().currentTime);
  useTransportStore.getState().setIsPlaying(true);
  masterScheduler.start();
}

function stopMaster(): void {
  masterScheduler.stop();
  const transport = useTransportStore.getState();
  transport.setIsPlaying(false);
  transport.setCurrentTime(0);
}

function seekMaster(time: number): void {
  const clamped = Math.max(0, time);
  useTransportStore.getState().setCurrentTime(clamped);
  if (useTransportStore.getState().isPlaying) {
    reanchor(clamped);
  }
}

export function useAudioEngine() {
  const triggerPad = useCallback((index: number) => {
    const pad = usePadsStore.getState().pads[index];
    if (!pad?.regionId) return;
    const region = useRegionsStore.getState().regions.find((r) => r.id === pad.regionId);
    if (!region) return;

    triggerPadNow(index);

    const transport = useTransportStore.getState();
    if (transport.isPlaying) {
      useTimelineStore.getState().addBlock({
        trackIndex: 0,
        padIndex: index,
        startTime: transport.currentTime,
        sourceStartSample: region.startSample,
        sourceEndSample: region.endSample,
      });
    }
  }, []);

  return { triggerPad, playMaster, stopMaster, seekMaster };
}
