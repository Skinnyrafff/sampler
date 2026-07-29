# Sampler — Estado del proyecto y guía de continuación

Este archivo es para que otro agente (u otra sesión de Claude Code) pueda retomar el desarrollo sin el contexto de la conversación original. Repo: https://github.com/Skinnyrafff/sampler

## Qué es esto

Web app de audio tipo "Edison + SP-404 + FL Studio": cargar un MP3/WAV, ver su forma de onda, cortar regiones, arrastrarlas a un grid de 16 pads, dispararlas en vivo, y organizarlas en una master timeline tipo grabadora de performance. 100% client-side, sin backend, pensada para uso local (`npm run dev`).

## Stack

- React 19 + TypeScript + Vite (`sampler-app/`, proyecto raíz del repo)
- `wavesurfer.js` v7 (+ plugin `regions`) para el editor de waveform
- `@dnd-kit/core` para drag-and-drop
- `zustand` para estado (stores separados por dominio)
- `idb` ya instalado pero **sin usar todavía** (ver "Qué falta")
- Web Audio API nativa para todo el motor de audio (sin Tone.js ni libs de audio)

Comandos: `npm run dev` (servidor de desarrollo), `npx tsc --noEmit -p tsconfig.app.json` (chequeo de tipos, no hay tests automatizados todavía).

## Arquitectura

Separación estricta en tres capas:

```
src/
├── audio-engine/     # Clases TS puras, SIN imports de React ni de state/
├── state/            # Zustand stores — solo metadata serializable
└── components/       # UI, organizada por feature (waveform/, pads/, timeline/, layout/)
├── hooks/             # Puente entre audio-engine y state (useAudioEngine, useKeyboardTrigger)
└── lib/               # Utilidades compartidas sin estado propio (dragTypes, regionPlacement)
```

**Regla de oro**: `audio-engine/` nunca importa de `state/` ni de `components/`. Los stores de Zustand nunca guardan el `AudioBuffer` binario ni nodos de Web Audio — solo IDs, samples (números) y metadata. El motor (`AudioEngine.ts`) es un singleton (`export const audioEngine = new AudioEngine()`) que guarda internamente el `AudioContext`, el `AudioBuffer` decodificado, y los `GainNode` persistentes por pad.

### Archivos clave

| Archivo | Rol |
|---|---|
| `src/audio-engine/AudioEngine.ts` | Singleton: `AudioContext`, decode, `triggerRegion`/`triggerPad` (con declick de 5ms), `stopAllVoices` (para autocut), gain por canal de pad |
| `src/audio-engine/Scheduler.ts` | Look-ahead scheduler genérico (solo un `setInterval` que llama a un callback — la lógica de qué disparar vive en el consumidor) |
| `src/hooks/useAudioEngine.ts` | Puente entre stores y `audioEngine`: `triggerPad` (click/teclado + captura en vivo), `playMaster`/`stopMaster`/`seekMaster` (scheduling de la master timeline) |
| `src/lib/regionPlacement.ts` | Lógica compartida de "colocar región/pad en un pad o en una pista" — usada tanto por el `DndContext` de `App.tsx` como por el drag nativo desde la waveform |
| `src/components/waveform/attachRegionExternalDrag.ts` | Drag-and-drop **nativo** (no dnd-kit) desde la región dentro de la waveform hacia un pad o track. Ver sección de gotchas abajo — es la pieza más delicada del proyecto |
| `src/state/timelineStore.ts` | `TimelineBlock` guarda `sourceStartSample`/`sourceEndSample` como **snapshot independiente** de la región/pad de origen, para poder recortar el bloque en el master sin afectar el pad |

## Qué está implementado (todo verificado en navegador con Playwright, sin errores de consola)

1. **Carga de archivo** (MP3/WAV) → decodificado por `AudioEngine`, metadata en `projectStore`.
2. **Waveform editor**: `wavesurfer.js`, zoom **solo** con Ctrl+rueda (sin slider visual — se sacó a pedido del usuario), rueda sola = pan horizontal, zoom-out se frena automáticamente en el punto donde entra todo el archivo.
3. **Corte de regiones**: drag-select sobre la waveform, resize de bordes habilitado, lista lateral con rename/delete/undo (historial simple de hasta 20 pasos, solo cubre add/remove).
4. **Pad grid 4×4** (56×56px, compacto): asignación por drag-and-drop (no por dropdown), mini-waveform por pad, trigger por click o teclado (`1234/qwer/asdf/zxcv`, mapeo en `PAD_KEYS` de `useKeyboardTrigger.ts`).
5. **Drag-and-drop multi-origen**: una región se puede arrastrar (a) desde la lista lateral (dnd-kit), (b) **directamente desde la waveform** (mecanismo nativo, ver gotchas), hacia un pad **o** directamente a una pista del master (auto-asigna un pad libre si hace falta).
6. **Master timeline**: N pistas (4 por defecto, botón "+ Pista"), bloques con su propia mini-waveform, resize independiente (trim) que NO afecta el pad/región original (usa el snapshot `sourceStartSample/sourceEndSample`), mover bloques arrastrando, click en la timeline para seek, Stop resetea el playhead a 0, modo "captura en vivo" (tocar un pad mientras el master está en play crea un bloque automáticamente en la pista 0).
7. **Autocut**: toggle en el pad grid — si está activo, disparar cualquier pad corta (con fade) todas las demás voces activas (choke global), tanto en triggers en vivo como en la reproducción del master.

## Qué falta (lo que quedó pendiente de la Fase 7 original del plan)

1. **Gain/mute/loop por pad**: `padsStore.ts` hoy solo tiene `{ regionId }`. Falta agregar `{ gain, mute, loop }`, UI de sliders/toggles en `Pad.tsx`, y conectar con `audioEngine.setPadGain()` (ya existe el método en el engine, solo falta usarlo) con rampas anti-click (ya implementadas en `AudioEngine.setChannelGain`).
2. **Persistencia con IndexedDB** (`idb` ya está instalado, no usado): guardar el Blob del archivo original + JSON de regiones/pads/timeline, y restaurarlo al recargar la página. Iba a vivir en `src/state/persistence/db.ts` + `autosave.ts` según el plan original.
3. **Transport controls dedicados**: hoy el play/stop del master está inline en `MasterTimeline.tsx` (`.master-timeline-header`). El plan original preveía un `TransportControls.tsx` separado — quedó fusionado por pragmatismo. Si se agrega loop de master, probablemente ahí.

Fuera de alcance (decisión explícita del usuario original, no reevaluada): importación desde YouTube, exportar/bounce de audio, time-stretch/pitch-shift, reverse.

## Gotchas importantes para no perder tiempo re-descubriéndolos

- **`wavesurfer.js` regions y `stopPropagation`**: el plugin de regiones de wavesurfer detiene la propagación de su propio `pointermove` interno (para su lógica de resize) **aunque se pase `drag:false`** en las opciones de la región. Por eso `attachRegionExternalDrag.ts` registra sus listeners de `pointermove`/`pointerup` en `window` con `{ capture: true }` — en fase de bubble nunca llegan a dispararse. Si se toca ese archivo, cualquier `addEventListener`/`removeEventListener` debe mantener el flag `capture` **exactamente igual** en ambos lados (un mismatch ahí causó un bug real de listeners fantasma que quedaban pegados entre drags — ver historial de commits/conversación si hace falta el detalle).
- **`region.element` vive dentro de un Shadow DOM** (wavesurfer usa `attachShadow` internamente). `document.querySelector` normal NO lo encuentra; hay que usar la referencia directa (`region.element`) o un selector que Playwright sí puede atravesar (`page.locator`). Por eso se le puso el atributo `data-region-drag` al elemento — solo para poder testearlo, pero también sirve como hook útil a futuro.
- **`decodeAudioData` resamplea al sample rate del `AudioContext`** (normalmente 48000Hz), no al sample rate original del archivo. Es esperado — todo el código deriva `sampleRate` del buffer decodificado, nunca asume el del archivo original, así que es consistente internamente.
- **`regionsStore` no se limpia al cargar un archivo nuevo.** Si el usuario carga un segundo archivo con regiones ya cortadas del primero, esas regiones quedan con offsets de samples que ya no corresponden al nuevo buffer. No se identificó como bug bloqueante porque el flujo asumido es un archivo por sesión, pero es una arista a resolver si se agrega soporte multi-archivo.
- **AudioContext se crea de forma lazy** (`AudioEngine.ensureContext()`), no en el import del módulo, para evitar el warning de "AudioContext not allowed to start" antes de un gesto de usuario.
- El fixture de audio usado para probar manualmente (`sampler-app/test-tone.wav`, un tono senoidal de 2s generado por script) está en `.gitignore` — no se subió al repo. Para reproducir las pruebas hay que regenerarlo o usar cualquier MP3/WAV real.

## Cómo verificar cambios

No hay suite de tests automatizada. La verificación se hizo manualmente con Playwright headless (Chromium) vía scripts ad-hoc en un scratchpad (no versionados). Patrón usado:

```js
const { chromium } = require('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 1600 } }); // viewport alto: el pad grid + master timeline no entran en 720px por defecto
// ... cargar archivo con page.setInputFiles('input[type=file]', rutaAlArchivo)
// ... simular drags con page.mouse.move/down/move/up (no hay soporte de fixtures de audio real, un WAV sintético alcanza)
```

Si se instala Playwright para esto, no está como devDependency del proyecto — se instaló ad-hoc en un scratchpad fuera del repo.

## Estado de git

- Repo inicializado en `sampler-app/` (no en la carpeta padre), rama `main`, remoto `origin` → `https://github.com/Skinnyrafff/sampler.git`.
- Un solo commit hecho hasta ahora ("Initial commit: sampler MVP..."), que ya incluye TODO lo listado arriba (fases 1-6 + autocut + drag nativo + rediseño del master) — se hizo el commit después de tener todo eso funcionando. Este archivo (`HANDOFF.md`) se agrega en un commit posterior.
