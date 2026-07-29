import { useCallback, useEffect, useRef } from 'react';
import WaveSurfer from 'wavesurfer.js';
import RegionsPlugin, { type Region } from 'wavesurfer.js/plugins/regions';
import { useProjectStore } from '../../state/projectStore';
import { useRegionsStore } from '../../state/regionsStore';
import { RegionList } from './RegionList';
import { attachRegionExternalDrag } from './attachRegionExternalDrag';

const ABSOLUTE_MIN_PX_PER_SEC = 1;
const DEFAULT_PX_PER_SEC = 50;
const MAX_PX_PER_SEC = 500;
const WHEEL_ZOOM_FACTOR = 1.15;

let regionCounter = 0;

export function WaveformEditor() {
  const containerRef = useRef<HTMLDivElement>(null);
  const wavesurferRef = useRef<WaveSurfer | null>(null);
  const wsRegionMapRef = useRef<Map<string, Region>>(new Map());
  const externalDragCleanupRef = useRef<Map<string, () => void>>(new Map());
  const zoomRef = useRef(DEFAULT_PX_PER_SEC);
  const minZoomRef = useRef(ABSOLUTE_MIN_PX_PER_SEC);
  const fileUrl = useProjectStore((s) => s.fileUrl);
  const regions = useRegionsStore((s) => s.regions);
  const addRegion = useRegionsStore((s) => s.addRegion);
  const updateBounds = useRegionsStore((s) => s.updateBounds);

  const applyZoom = useCallback((value: number) => {
    const clamped = Math.min(MAX_PX_PER_SEC, Math.max(minZoomRef.current, value));
    zoomRef.current = clamped;
    wavesurferRef.current?.zoom(clamped);
  }, []);

  useEffect(() => {
    if (!containerRef.current || !fileUrl) return;

    const wsRegions = RegionsPlugin.create();
    const wavesurfer = WaveSurfer.create({
      container: containerRef.current,
      waveColor: '#6c8cff',
      progressColor: '#3a52a8',
      cursorColor: '#e0e0e0',
      height: 120,
      url: fileUrl,
      minPxPerSec: DEFAULT_PX_PER_SEC,
      plugins: [wsRegions],
    });
    wavesurferRef.current = wavesurfer;
    wsRegionMapRef.current = new Map();
    zoomRef.current = DEFAULT_PX_PER_SEC;

    // Piso dinámico del zoom: el punto en el que el archivo completo entra en
    // el contenedor visible, para que "zoom out" pare justo ahí en vez de
    // seguir achicando sin efecto visible.
    const duration = useProjectStore.getState().duration;
    const containerWidth = containerRef.current.clientWidth || 600;
    minZoomRef.current = duration > 0 ? Math.min(DEFAULT_PX_PER_SEC, containerWidth / duration) : ABSOLUTE_MIN_PX_PER_SEC;

    // drag: false porque el gesto de arrastrar la región no la mueve dentro de
    // la waveform — se reutiliza como drag-and-drop hacia un pad o la timeline
    // (ver attachRegionExternalDrag). El resize de los bordes sigue habilitado.
    wsRegions.enableDragSelection({ color: 'rgba(108, 140, 255, 0.25)', drag: false });

    wsRegions.on('region-created', (region: Region) => {
      wsRegionMapRef.current.set(region.id, region);
      externalDragCleanupRef.current.set(region.id, attachRegionExternalDrag(region));
      const sampleRate = useProjectStore.getState().sampleRate;
      regionCounter += 1;
      const name = `Región ${regionCounter}`;
      region.setContent(name);
      addRegion({
        id: region.id,
        name,
        startSample: Math.round(region.start * sampleRate),
        endSample: Math.round(region.end * sampleRate),
      });
    });

    wsRegions.on('region-updated', (region: Region) => {
      const sampleRate = useProjectStore.getState().sampleRate;
      updateBounds(region.id, Math.round(region.start * sampleRate), Math.round(region.end * sampleRate));
    });

    // Ctrl+rueda = zoom in/out; rueda sola = pan horizontal. Reemplaza el scroll
    // vertical nativo de la página mientras el cursor está sobre la waveform,
    // que es el trade-off estándar en editores de audio tipo DAW.
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey) {
        const factor = e.deltaY < 0 ? WHEEL_ZOOM_FACTOR : 1 / WHEEL_ZOOM_FACTOR;
        applyZoom(zoomRef.current * factor);
      } else {
        wavesurfer.setScroll(wavesurfer.getScroll() + e.deltaY);
      }
    };
    containerRef.current.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      containerRef.current?.removeEventListener('wheel', handleWheel);
      wavesurfer.destroy();
      wavesurferRef.current = null;
      wsRegionMapRef.current.clear();
      externalDragCleanupRef.current.forEach((cleanup) => cleanup());
      externalDragCleanupRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileUrl]);

  useEffect(() => {
    const map = wsRegionMapRef.current;
    for (const [id, wsRegion] of map.entries()) {
      const meta = regions.find((r) => r.id === id);
      if (!meta) {
        wsRegion.remove();
        map.delete(id);
        externalDragCleanupRef.current.get(id)?.();
        externalDragCleanupRef.current.delete(id);
      } else {
        wsRegion.setContent(meta.name);
      }
    }
  }, [regions]);

  if (!fileUrl) return null;

  return (
    <div className="waveform-editor">
      <div ref={containerRef} className="waveform-container" />
      <p className="waveform-hint">Ctrl + rueda: zoom · Rueda: desplazar</p>
      <RegionList />
    </div>
  );
}
