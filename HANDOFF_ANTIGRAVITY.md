# Handoff a Antigravity: Crónicas de 21 Meses

Cierre de la Etapa 1. El juego está completo y se puede jugar de principio a fin. Todo el arte y el sonido son procedurales: no hay imágenes ni audios externos. Este documento indica dónde mejorarlos sin tocar la lógica.

## La dedicatoria

**La dedicatoria final la escribió Miguel.** Está en `src/data/lore.json`, en `letter.FINAL_SECRET_MESSAGE`:

```json
"FINAL_SECRET_MESSAGE": [
  "Primera página.\n\nSegundo párrafo de la misma página.",
  "Segunda página."
]
```

Cada texto de la lista es una página de la carta y `\n` separa líneas. Es su texto definitivo: no lo reescribas ni lo corrijas.

## Puesta en marcha

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck && npm run lint && npm test && npm run build
```

`typecheck` usa `tsc -b --noEmit`: con referencias de proyecto, `tsc --noEmit` no revisa nada.

## Arquitectura

| Carpeta | Contenido |
| --- | --- |
| `src/engine` | Bucle a paso fijo de 1/60 s, cámara, entrada, colisiones, mapa, luces, partículas y `MapScene` |
| `src/biomes` | Mapas (`campus`, `fruteria`, `clima`, `cine`, `santuario`), reglas de cada zona y paletas en `themes.ts` |
| `src/combat` | Ataques (`hazards`), arena, turnos (`Battle`), dibujo de jefes y de la arena |
| `src/rhythm` | Partituras, juicio de precisión y minijuego sincronizado con Tone.js |
| `src/audio` | `AudioManager`, recetas musicales (`music.ts`), señales según el estado (`cues.ts`) y preferencias |
| `src/puzzles` | Lógica y esquemas de cerradura, orden, interruptores y deducción |
| `src/dialogue` | Esquema y avance de los diálogos |
| `src/store` | Zustand, guardado validado, objetos y `balance.ts` |
| `src/data` | `lore.json`, con todos los textos, y su esquema Zod en `lore.ts` |
| `src/ui` | Pantallas de React con Motion |
| `src/types` | Tipos compartidos |

`src/puzzles` se añadió a la estructura de `CLAUDE.md` para separar los acertijos de la interfaz.

### Reglas que conviene conservar

- El motor lee con `useGameStore.getState()` y nunca escribe en React por fotograma.
- Todo texto visible sale de `lore.json`. El esquema es estricto: una clave nueva se añade también en `lore.ts`.
- Toda la dificultad está en `src/store/balance.ts`, con valores normales y de Modo Historia.
- El progreso son banderas en `progress.decisions`: `jefe/<id>`, `ritmo/<id>`, `acertijo/<id>`, `hallazgo/<zona>/<id>`, `melodia/<n>`, `modo/historia`, `final/visto`. Cambiar sus nombres invalida partidas guardadas.

## Flujo de estados

```text
MENU ──► EXPLORING ◄──► DIALOGUE ──► PUZZLE | COMBAT | RHYTHM | ENDING
             │
             ├──► PUZZLE | COMBAT | RHYTHM ──► EXPLORING | DIALOGUE
             └──► ENDING ──► EXPLORING | MENU
```

Todos los estados pueden volver a `MENU`. La tabla `TRANSITIONS` de `src/store/gameStore.ts` rechaza cualquier otro cambio. La pausa y los paneles son capas aparte, no estados.

### Recorrido

| Zona | Fragmentos | Para avanzar |
| --- | --- | --- |
| Campus | 1 a 4 | Tablero de deducción, que crea el puente |
| Ruta de la Frutería | 5 a 8 | Guardián de la Aduana (`jefe/aduana`) |
| Clima | 9 a 12 | Fenómeno del Niño (`jefe/nino`) |
| Cine | 13 a 16 | Canción `clic` y Eco de la Distancia (`jefe/eco`) |
| Santuario | 17 a 21 | 20 fragmentos y tocar el árbol |

## Dónde mejorar

### Sprites

| Elemento | Punto de entrada | Contrato |
| --- | --- | --- |
| Vanesa | `drawVanesa` en `src/engine/vanesaSprite.ts` | `(ctx, x, y, { facing, pose, stride, time })`; `x, y` es el punto entre los pies |
| Suelos y objetos | `drawProp` y tiles en `src/engine/TileRenderer.ts` | Tile de 32 px, colores tomados de `Palette` |
| Objetos del suelo | `src/engine/pickupSprites.ts` | `drawPickup` |
| Jefes | `drawBoss` en `src/combat/bossSprites.ts` | `(ctx, id, look)` |
| Arena y ataques | `src/combat/arenaView.ts` | Si cambia el tamaño visible, conserva la zona de golpe de `hazards.ts` |
| Retratos | `src/ui/Portrait.tsx` | `speaker` y `mood` |
| Paletas | `src/biomes/themes.ts` | Una por zona, más las variantes de calor |

Para usar hojas de sprites, carga las imágenes antes de `engine.start()` en `src/ui/GameCanvas.tsx` y cambia solo el interior de cada función. Vanesa tiene el pelo castaño.

### Luz y shaders

- `src/engine/Lighting.ts` compone la oscuridad y las luces en 2D.
- `src/engine/GameEngine.ts` es el lugar para un posproceso: el Canvas terminado puede pasarse como textura a una capa WebGL colocada encima.
- `src/engine/Particles.ts` usa una reserva fija. Respeta `density`, que baja con «reducir movimiento».
- `src/ui/FinaleSky.tsx` dibuja el final; los tiempos están en `src/ui/finale.ts`.

### Música real

- `playTrack(id)` en `src/audio/AudioManager.ts` detecta automáticamente archivos opcionales en `public/audio/<id>.mp3` (respetando `import.meta.env.BASE_URL`) mediante una consulta `HEAD` que descarta respuestas `text/html` de reserva de SPA.
- Si el archivo existe y se decodifica, lo reproduce en bucle con `Tone.Player` (`FilePlayer`), conservando `stop`, `release`, el fundido cruzado de `1.5 s` y el bus `music` (reverb espacial paralela, compresor suave, volumen y limitador a `-1.5 dB`). Si falta o falla, guarda el resultado en caché y hace *fallback* automático a la síntesis procedural con capas dinámicas de `src/audio/music.ts`.
- Las pistas grabadas se reproducen íntegras (las 4 capas dinámicas de `music.ts` aplican solo al modo procedural).
- Los efectos pasan por `effect(nombre)`; la lista es `EFFECTS`.
- El minijuego de ritmo toma el transporte con `setExclusive(true)` y usa directamente `src/rhythm/chart.ts` (no `playTrack`). Una canción grabada para ritmo debe coincidir con el `bpm` y los compases exactos de `chart.ts`.
- Usa solo música con licencia. Las piezas actuales son originales.

| Archivo opcional | Uso | BPM | Compás / pasos | Acorde inicial | Reverb (música / fx) |
| --- | --- | --- | --- | --- | --- |
| `public/audio/campus.mp3` | Campus y menú principal | `72` | 4/4 (`8` corcheas) | Am (`[57, 60, 64]`) | `0.24` / `0.14` |
| `public/audio/fruteria.mp3` | Ruta de la Frutería | `112` | 4/4 (`8` corcheas) | D (`[50, 54, 57]`) | `0.15` / `0.10` |
| `public/audio/clima.mp3` | Clima | `84` | 4/4 (`8` corcheas) | Em (`[52, 55, 59]`) | `0.30` / `0.18` |
| `public/audio/cine.mp3` | Cine | `96` | 3/4 o 6/8 (`6` corcheas) | Fmaj7 (`[53, 57, 60, 64]`) | `0.28` / `0.16` |
| `public/audio/santuario.mp3` | Santuario | `64` | 4/4 (`8` corcheas) | Fmaj7 (`[53, 57, 60, 64]`) | `0.38` / `0.22` |
| `public/audio/combate.mp3` | Combates contra jefes | `132` | 4/4 (`8` corcheas) | Am (`[45, 48, 52]`) | `0.12` / `0.08` |
| `public/audio/final.mp3` | Escena final y créditos | `60` | 4/4 (`8` corcheas) | C abierta (`[48, 55, 60, 64]`) | `0.40` / `0.22` |

Canciones del minijuego de ritmo (`src/rhythm/chart.ts`, actualmente sintetizadas sobre el transporte exclusivo):

| Id | BPM | Compases | Duración aprox. |
| --- | --- | --- | --- |
| `clic` | `104` | `24` compases (4/4) | `55.4 s` |
| `latido` | `92` | `8` compases (4/4) | `20.9 s` |

## Lista de verificación para el despliegue

- [x] Dedicatoria de Miguel escrita en `FINAL_SECRET_MESSAGE`
- [ ] `npm run typecheck`, `npm run lint`, `npm test` y `npm run build` sin errores
- [ ] Partida nueva completa jugada a mano, de principio a fin
- [ ] Controles táctiles probados en un teléfono real (en la Etapa 1 no se probaron en uno)
- [ ] Sonido probado en Safari de iPhone, donde el audio exige un toque previo
- [ ] Publicar `dist/` como sitio estático en la raíz del dominio; para una subcarpeta, configurar `base` en `vite.config.ts`
- [ ] Decidir quién puede abrir el enlace: los textos son personales
- [ ] `contexto_privado/` sigue fuera de git y del despliegue

Las partidas se guardan en el navegador de cada equipo, por lo que no pasan de un dispositivo a otro.
