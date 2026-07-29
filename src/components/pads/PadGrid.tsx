import { Pad } from './Pad';
import { useKeyboardTrigger } from '../../hooks/useKeyboardTrigger';
import { useAutocutStore } from '../../state/autocutStore';

const PAD_COUNT = 16;

export function PadGrid() {
  useKeyboardTrigger();
  const autocutEnabled = useAutocutStore((s) => s.enabled);
  const toggleAutocut = useAutocutStore((s) => s.toggle);

  return (
    <div className="pad-grid-section">
      <div className="pad-grid-header">
        <h2>Pads</h2>
        <button
          type="button"
          className={`autocut-toggle${autocutEnabled ? ' active' : ''}`}
          onClick={toggleAutocut}
          title="Al activarlo, disparar un pad corta cualquier otro sonido en reproducción"
        >
          Autocut {autocutEnabled ? 'ON' : 'OFF'}
        </button>
      </div>
      <div className="pad-grid">
        {Array.from({ length: PAD_COUNT }, (_, i) => (
          <Pad key={i} index={i} />
        ))}
      </div>
    </div>
  );
}
