import { useRef, useState } from 'react';
import { useProjectStore } from '../../state/projectStore';

export function FileImport() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const loadFile = useProjectStore((s) => s.loadFile);
  const isLoading = useProjectStore((s) => s.isLoading);
  const error = useProjectStore((s) => s.error);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    void loadFile(file);
  };

  return (
    <div
      className={`file-import${isDragging ? ' dragging' : ''}`}
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleFile(e.dataTransfer.files[0]);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="audio/mpeg,audio/wav,audio/wave,.mp3,.wav"
        hidden
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      <p>{isLoading ? 'Cargando…' : 'Arrastrá un MP3/WAV acá o hacé click para elegir un archivo'}</p>
      {error && <p className="file-import-error">{error}</p>}
    </div>
  );
}
