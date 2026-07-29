import { useDraggable } from '@dnd-kit/core';
import { useProjectStore } from '../../state/projectStore';
import { useRegionsStore, type RegionMeta } from '../../state/regionsStore';
import { useUndoRedo } from '../../hooks/useUndoRedo';
import { DRAG_TYPE_REGION, type RegionDragData } from '../../lib/dragTypes';

function RegionItem({ region }: { region: RegionMeta }) {
  const renameRegion = useRegionsStore((s) => s.renameRegion);
  const removeRegion = useRegionsStore((s) => s.removeRegion);
  const sampleRate = useProjectStore((s) => s.sampleRate);

  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `region-${region.id}`,
    data: { type: DRAG_TYPE_REGION, regionId: region.id } satisfies RegionDragData,
  });

  return (
    <li className={`region-item${isDragging ? ' dragging' : ''}`}>
      <span className="region-drag-handle" ref={setNodeRef} {...listeners} {...attributes}>
        ⠿
      </span>
      <input type="text" value={region.name} onChange={(e) => renameRegion(region.id, e.target.value)} />
      <span className="region-item-range">
        {(region.startSample / sampleRate).toFixed(2)}s – {(region.endSample / sampleRate).toFixed(2)}s
      </span>
      <button type="button" onClick={() => removeRegion(region.id)} aria-label={`Borrar ${region.name}`}>
        ✕
      </button>
    </li>
  );
}

export function RegionList() {
  const regions = useRegionsStore((s) => s.regions);
  const { canUndo, undo } = useUndoRedo();

  return (
    <div className="region-list">
      <div className="region-list-header">
        <h2>Regiones</h2>
        <button type="button" onClick={undo} disabled={!canUndo}>
          Deshacer
        </button>
      </div>
      {regions.length === 0 && (
        <p className="region-list-empty">Seleccioná un tramo en la onda y presioná "Cortar" para crear una región.</p>
      )}
      <ul>
        {regions.map((region) => (
          <RegionItem key={region.id} region={region} />
        ))}
      </ul>
    </div>
  );
}
