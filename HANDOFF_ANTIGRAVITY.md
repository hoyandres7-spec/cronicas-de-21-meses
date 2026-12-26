# Handoff a Antigravity: Crónicas de 21 Meses

Cierre de la Etapa 1. El juego está completo y se puede jugar de principio a fin. Todo el arte y el sonido son procedurales: no hay imágenes ni audios externos. Este documento indica dónde mejorarlos sin tocar la lógica.

## Pendiente antes de entregar el regalo

**La dedicatoria final la escribe Miguel.** Está en `src/data/lore.json`, en `letter.FINAL_SECRET_MESSAGE`:

```json
"FINAL_SECRET_MESSAGE": [
  "Primera página.\n\nSegundo párrafo de la misma página.",
  "Segunda página."
]
```

Cada texto de la lista es una página de la carta y `\n` separa líneas. Hoy contiene una frase provisional. No la reescribas ni inventes otra.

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

- `playTrack(id)` de `src/audio/AudioManager.ts` crea un `Player` por zona. Sustitúyelo por `Tone.Player` y conserva `stop`, `release` y el bus `music`, para que sigan funcionando el fundido y el volumen.
- Los efectos pasan por `effect(nombre)`; la lista es `EFFECTS`.
- El minijuego de ritmo toma el transporte con `setExclusive(true)`. Una canción grabada debe coincidir con el `bpm` y los compases de `src/rhythm/chart.ts`.
- Usa solo música con licencia. Las piezas actuales son originales.

## Lista de verificación para el despliegue

- [ ] Dedicatoria de Miguel escrita en `FINAL_SECRET_MESSAGE`
- [ ] `npm run typecheck`, `npm run lint`, `npm test` y `npm run build` sin errores
- [ ] Partida nueva completa jugada a mano, de principio a fin
- [ ] Controles táctiles probados en un teléfono real (en la Etapa 1 no se probaron en uno)
- [ ] Sonido probado en Safari de iPhone, donde el audio exige un toque previo
- [ ] Publicar `dist/` como sitio estático en la raíz del dominio; para una subcarpeta, configurar `base` en `vite.config.ts`
- [ ] Decidir quién puede abrir el enlace: los textos son personales
- [ ] `contexto_privado/` sigue fuera de git y del despliegue

Las partidas se guardan en el navegador de cada equipo, por lo que no pasan de un dispositivo a otro.
