import type { Region } from 'wavesurfer.js/plugins/regions';
import { PIXELS_PER_SECOND } from '../timeline/MasterTimeline';
import { assignRegionToPad, placeRegionOnTrack } from '../../lib/regionPlacement';

const DRAG_THRESHOLD_PX = 4;

function clearHover(current: Element | null) {
  if (current) current.classList.remove('drop-over');
}

/**
 * Convierte el gesto de "arrastrar la región" (antes usado por wavesurfer para
 * moverla dentro de la waveform) en un drag-and-drop externo hacia un pad o
 * una pista de la master timeline, usando elementFromPoint en vez de dnd-kit
 * porque el elemento de la región vive fuera del árbol de React.
 */
export function attachRegionExternalDrag(region: Region): () => void {
  const el = region.element;
  if (!el) return () => {};

  el.style.cursor = 'grab';
  el.setAttribute('data-region-drag', region.id);

  let startX = 0;
  let startY = 0;
  let dragging = false;
  let ghost: HTMLDivElement | null = null;
  let hoverTarget: Element | null = null;

  const updateHover = (clientX: number, clientY: number) => {
    clearHover(hoverTarget);
    const under = document.elementFromPoint(clientX, clientY);
    hoverTarget = under?.closest('[data-pad-index], [data-track-index]') ?? null;
    hoverTarget?.classList.add('drop-over');
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!dragging) {
      if (Math.hypot(e.clientX - startX, e.clientY - startY) < DRAG_THRESHOLD_PX) return;
      dragging = true;
      el.style.opacity = '0.4';
      el.style.cursor = 'grabbing';
      ghost = document.createElement('div');
      ghost.className = 'region-drag-ghost';
      ghost.textContent = region.id;
      document.body.appendChild(ghost);
    }
    if (ghost) {
      ghost.style.left = `${e.clientX + 12}px`;
      ghost.style.top = `${e.clientY + 12}px`;
    }
    updateHover(e.clientX, e.clientY);
  };

  const onPointerUp = (e: PointerEvent) => {
    window.removeEventListener('pointermove', onPointerMove, { capture: true });
    window.removeEventListener('pointerup', onPointerUp, { capture: true });
    el.style.opacity = '';
    el.style.cursor = 'grab';
    clearHover(hoverTarget);
    ghost?.remove();
    ghost = null;

    if (!dragging) return;
    dragging = false;

    const under = document.elementFromPoint(e.clientX, e.clientY);
    const padEl = under?.closest<HTMLElement>('[data-pad-index]');
    const trackEl = under?.closest<HTMLElement>('[data-track-index]');

    if (padEl) {
      assignRegionToPad(region.id, Number(padEl.dataset.padIndex));
    } else if (trackEl) {
      const rect = trackEl.getBoundingClientRect();
      const startTime = (e.clientX - rect.left) / PIXELS_PER_SECOND;
      placeRegionOnTrack(region.id, Number(trackEl.dataset.trackIndex), startTime);
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('[part*="handle"]')) return;
    startX = e.clientX;
    startY = e.clientY;
    dragging = false;
    // Fase de captura: el plugin de regiones de wavesurfer detiene la
    // propagación (stopPropagation) de su propio pointermove interno una vez
    // que detecta movimiento, incluso con drag:false — así que hay que
    // escuchar ANTES de que el evento llegue al target, no en bubble.
    window.addEventListener('pointermove', onPointerMove, { capture: true });
    window.addEventListener('pointerup', onPointerUp, { once: true, capture: true });
  };

  el.addEventListener('pointerdown', onPointerDown, { capture: true });

  return () => {
    el.removeEventListener('pointerdown', onPointerDown, { capture: true });
    window.removeEventListener('pointermove', onPointerMove, { capture: true });
    window.removeEventListener('pointerup', onPointerUp, { capture: true });
    ghost?.remove();
  };
}
