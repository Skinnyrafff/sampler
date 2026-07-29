import { useEffect, useRef } from 'react';
import { useProjectStore } from '../../state/projectStore';
import { usePitchStore } from '../../state/pitchStore';
import { audioEngine } from '../../audio-engine/AudioEngine';
import { renderPitchShiftedBuffer } from '../../audio-engine/pitchStretch';

const DEBOUNCE_MS = 400;

export function PitchControls() {
  const fileUrl = useProjectStore((s) => s.fileUrl);
  const bpm = useProjectStore((s) => s.bpm);
  const isDetectingBpm = useProjectStore((s) => s.isDetectingBpm);
  const notifyBufferChanged = useProjectStore((s) => s.notifyBufferChanged);

  const semitones = usePitchStore((s) => s.semitones);
  const targetBpm = usePitchStore((s) => s.targetBpm);
  const isProcessing = usePitchStore((s) => s.isProcessing);
  const setSemitones = usePitchStore((s) => s.setSemitones);
  const setTargetBpm = usePitchStore((s) => s.setTargetBpm);
  const setProcessing = usePitchStore((s) => s.setProcessing);
  const reset = usePitchStore((s) => s.reset);

  const debounceRef = useRef<number | null>(null);
  const requestIdRef = useRef(0);

  // Nuevo archivo: volver a pitch neutro.
  useEffect(() => {
    reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileUrl]);

  // Aplica el pitch-shift offline con debounce, siempre partiendo del buffer
  // original (nunca del ya repitchado, para no acumular artefactos).
  useEffect(() => {
    if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);

    debounceRef.current = window.setTimeout(() => {
      const original = audioEngine.getOriginalBuffer();
      if (!original) return;

      const requestId = ++requestIdRef.current;
      setProcessing(true);
      renderPitchShiftedBuffer(original, semitones, 1.0).then((buffer) => {
        if (requestIdRef.current !== requestId) return; // superado por un cambio más nuevo
        audioEngine.setActiveBuffer(buffer);
        notifyBufferChanged();
        setProcessing(false);
      });
    }, DEBOUNCE_MS);

    return () => {
      if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semitones, fileUrl]);

  if (!fileUrl) return null;

  const tempoNeeded = bpm && targetBpm ? (targetBpm / bpm - 1) * 100 : null;

  return (
    <div className="pitch-controls">
      <div className="pitch-controls-row">
        <span className="pitch-bpm">
          {isDetectingBpm ? 'Detectando BPM…' : bpm ? `${Math.round(bpm)} BPM` : 'No se detectó un pulso claro'}
        </span>
        {isProcessing && <span className="pitch-processing">Procesando pitch…</span>}
      </div>
      <label className="pitch-controls-row">
        Pitch
        <input
          type="range"
          min={-12}
          max={12}
          step={1}
          value={semitones}
          onChange={(e) => setSemitones(Number(e.target.value))}
        />
        <span className="pitch-value">{semitones > 0 ? `+${semitones}` : semitones} st</span>
      </label>
      <label className="pitch-controls-row">
        BPM objetivo
        <input
          type="number"
          className="pitch-target-bpm"
          placeholder="ej. 140"
          disabled={!bpm}
          value={targetBpm ?? ''}
          onChange={(e) => setTargetBpm(e.target.value ? Number(e.target.value) : null)}
        />
        {tempoNeeded !== null && (
          <span className="pitch-tempo-hint">
            Necesitarías {tempoNeeded >= 0 ? '+' : ''}
            {tempoNeeded.toFixed(1)}% de tempo (no se aplica automáticamente — cambiaría la duración y desalinearía
            las regiones ya cortadas)
          </span>
        )}
      </label>
    </div>
  );
}
