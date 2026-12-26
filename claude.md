# CLAUDE.md — Crónicas de 21 Meses

Este archivo define las instrucciones maestras, la arquitectura, los **5 repositorios integrados**, las **5 skills especializadas** y el flujo de trabajo para que **Claude Code** construya el videojuego RPG Top-Down 2D **"Crónicas de 21 Meses"** ejecutando secuencialmente el plan definido en `prompts_etapa1_neon.md` y sincronizando todo automáticamente con **GitHub**.

## 1. Objetivo del Proyecto

Construir un videojuego web complejo, fluido (60 FPS) y altamente pulido en **React + TypeScript + HTML5 Canvas**, con:

* Exploración Top-Down en 5 biomas interconectados.
* Iluminación dinámica 2D, partículas y sprites procedurales.
* Motor de diálogos RPG, inventario temático y Códice de 21 Fragmentos.
* Mecánicas únicas por bioma (linterna, rutas cronometradas, cambio de clima Frío/Calor, minijuego de ritmo).
* Combate híbrido por turnos + esquiva en tiempo real contra jefes simbólicos.
* Audio procedural y sincronización musical precisa.
* Arquitectura limpia, versionada en GitHub y documentada lista para el acabado final en **Antigravity**.

## 2. Los 5 Repositorios Integrados (Dependencias y Referencias)

Este proyecto se apoya en **5 repositorios open-source** probados en producción para elevar la calidad gráfica, sonora y arquitectónica:

1. **Anthropic Skills (`https://github.com/anthropics/skills`)**
   * **Rol:** Repositorio oficial de skills de Claude Code para buenas prácticas de diseño frontend, arquitectura modular y pruebas.
2. **Zustand (`https://github.com/pmndrs/zustand`)**
   * **Rol:** Estado global ligero que permite leer y escribir estado desde el bucle del Canvas (`useGameStore.getState()`) sin provocar re-renderizados innecesarios en React.
3. **Tone.js (`https://github.com/Tonejs/Tone.js`)**
   * **Rol:** Motor avanzado sobre Web Audio API para síntesis procedural de música ambiental por bioma, efectos de sonido y sincronización precisa al milisegundo en el minijuego de ritmo del Bioma 4.
4. **Zod (`https://github.com/colinhacks/zod`)**
   * **Rol:** Validación estricta de esquemas en tiempo de ejecución para `src/data/lore.json` y los datos guardados en `localStorage` (evita partidas corruptas).
5. **Motion (`https://github.com/motiondivision/motion`)**
   * **Rol:** Animaciones fluidas y cinematográficas para el HUD, transiciones de bioma, caja de diálogos RPG, el Códice de 21 Fragmentos y la Carta Final interactiva.

## 3. Inicialización del Repositorio, Dependencias y GitHub (Paso 0)

Si el proyecto aún no está inicializado en el directorio actual, ejecuta estos comandos antes de comenzar con el Prompt 1:

```bash
# 1. Crear proyecto Vite + React + TypeScript
npm create vite@latest . -- --template react-ts

# 2. Instalar dependencias base y librerías de los repositorios integrados
npm install
npm install lucide-react zustand zod tone motion
npm install -D tailwindcss @tailwindcss/vite vitest @types/node

# 3. Clonar referencia de skills oficiales de Anthropic en una carpeta temporal (opcional si hay acceso a red)
mkdir -p .claude/skills
git clone --depth 1 https://github.com/anthropics/skills.git .claude/vendor-skills || true

# 4. Inicializar control de versiones local
git init -b main
echo ".claude/vendor-skills/" >> .gitignore
git add .
git commit -m "chore: bootstrap Vite + React + TS with core repos"

# 5. Crear repositorio PRIVADO en GitHub y subir el commit inicial
# Requiere GitHub CLI (gh) autenticado (`gh auth status`).
# Si `gh` no está autenticado o no existe remoto, detente y pídele al usuario la URL del repositorio o ejecutar `gh auth login`.
gh repo create cronicas-de-21-meses --private --source=. --remote=origin --push
```

### Scripts requeridos en `package.json`

Asegúrate de que `package.json` incluya:

```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  }
}
```

## 4. Las 5 Skills Especializadas (`.claude/skills/`)

Antes de iniciar la Fase 1, crea y configura estas **5 skills locales** dentro de `.claude/skills/`. Claude Code deberá consultar la skill correspondiente antes de implementar cada subsistema:

1. **`.claude/skills/canvas-engine/SKILL.md`**
   * **Enfoque:** Game loop a 60 FPS con `deltaTime` limitado (`Math.min(dt, 0.05)`), sistema de *tilemaps* multicapa, colisiones AABB con *corner sliding*, cámara con *lerp* y *screen shake*, y desacople total entre el motor Canvas y React usando `useGameStore.getState()`.
2. **`.claude/skills/procedural-art-lighting/SKILL.md`**
   * **Enfoque:** Dibujo procedural detallado en Canvas 2D (sprites con animaciones de 4 direcciones, sombras proyectadas, paletas atmosféricas por bioma), iluminación dinámica con `globalCompositeOperation` (linterna, faroles, portales) y sistema de partículas con *object pooling*.
3. **`.claude/skills/rpg-combat-rhythm/SKILL.md`**
   * **Enfoque:** Combate híbrido (menú táctico por turnos + arena *bullet-hell* con invulnerabilidad breve y patrones justos) y minijuego de ritmo de 4 carriles sincronizado con `Tone.Transport` y ventanas de precisión (`Perfecto`, `Bien`, `Fallo`).
4. **`.claude/skills/web-audio-synth/SKILL.md`**
   * **Enfoque:** Síntesis procedural con **Tone.js** / Web Audio API sin depender de archivos `.mp3`/`.wav` externos, desbloqueo seguro del `AudioContext` en la primera interacción del usuario, crossfade suave entre biomas y control de volumen/silencio.
5. **`.claude/skills/rpg-ui-polish/SKILL.md`**
   * **Enfoque:** Diseño de interfaces RPG atmosféricas con Tailwind CSS y **Motion** (caja de diálogos con efecto máquina de escribir y retratos expresivos, inventario en cuadrícula, Códice con constelaciones interactivas y Carta Final con transiciones de página).

## 5. Arquitectura de Carpetas Obligatoria

Mantén esta estructura estricta durante todo el desarrollo:

```text
src/
├── audio/          # AudioManager (Tone.js / Web Audio API procedural)
├── biomes/         # Definición de mapas, tilemaps, eventos y puzles de los 5 biomas
├── combat/         # Motor de combate híbrido y lógica de los 3 jefes
├── data/           # lore.json + esquemas Zod (diálogos, acertijos, 21 fragmentos)
├── dialogue/       # Motor de diálogos, retratos y ramificaciones
├── engine/         # GameEngine, Camera, Input, Collision, Lighting, Particles
├── rhythm/         # Minijuego de ritmo del Bioma 4 (sincronizado con Tone.js)
├── store/          # Estado global (Zustand) y persistencia validada en localStorage
├── types/          # Tipos e interfaces TypeScript estrictas
└── ui/             # HUD, Inventario, Códice, Mapa General, Pausa y Carta Final (Motion)
```

## 6. Reglas de Ingeniería y Calidad

* **TypeScript Estricto:** Prohibido usar `any`. Todo estado, evento, mapa y entrada de `lore.json` debe estar tipado y validado con **Zod**.
* **Cero Bloqueo en React:** El bucle de juego (`requestAnimationFrame`) nunca debe disparar `setState` de React en cada frame. Usa refs/clases para el renderizado en Canvas y sincroniza con **Zustand** solo cuando cambien valores de UI.
* **Datos Separados del Código:** Todos los textos narrativos, diálogos, pistas y dedicatorias deben vivir en `src/data/lore.json`.
* **Soporte de Controles:** Teclado completo (`WASD` / Flechas, `E` interactuar, `Shift`/`Space` dash, `Q` cambio de clima, `D F J K` ritmo, `Esc` pausa).

## 7. Protocolo de Ejecución de los 25 Prompts y Sincronización con GitHub

El plan maestro reside en el archivo **`prompts_etapa1_neon.md`** en la raíz del repositorio. Sigue este ciclo estricto para cada uno de los 25 prompts:

1. **Leer el prompt actual** en `prompts_etapa1_neon.md` y cargar la skill relevante de `.claude/skills/`.
2. **Planificar brevemente** qué archivos se crearán o modificarán.
3. **Implementar** el código completo y funcional (sin `TODO`s ni funciones vacías).
4. **Verificar compilación:** Ejecuta obligatoriamente:
   ```bash
   npm run typecheck && npm run build
   ```
   Si hay errores de TypeScript o de compilación, corrígelos antes de continuar.
5. **Registrar progreso:** Actualiza un archivo `PROGRESS.md` marcando el prompt como completado (`[x] Prompt N`).
6. **Commit atómico y Push a GitHub:** Haz un commit limpio y súbelo inmediatamente a `origin/main` por cada prompt completado:
   ```bash
   git add .
   git commit -m "feat(prompt-XX): <resumen breve de lo implementado>"
   git push origin main
   ```

## 8. Criterio de Cierre y Handoff a Antigravity

Al completar el **Prompt 25**, verifica que:

* `npm run typecheck && npm run build` termine con código de salida `0` y cero advertencias críticas.
* `src/data/lore.json` pase la validación de su esquema Zod y contenga el marcador `FINAL_SECRET_MESSAGE` claramente identificado.
* Exista el archivo `HANDOFF_ANTIGRAVITY.md` en la raíz con el mapa completo de arquitectura y los puntos de extensión para sprites avanzados, shaders y música final.
* El repositorio remoto en GitHub esté 100% actualizado (`git status` limpio y `git push origin main` exitoso) y se cree una etiqueta de cierre de Etapa 1:
  ```bash
  git tag -a v1.0-etapa1 -m "Cierre Etapa 1: 25 prompts completados, listo para Antigravity"
  git push origin v1.0-etapa1
  ```