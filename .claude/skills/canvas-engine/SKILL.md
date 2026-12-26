---
name: canvas-engine
description: Reglas del motor Canvas de Crónicas de 21 Meses (game loop, tilemaps, colisiones, cámara, input y puente con Zustand). Consultar antes de tocar src/engine o src/biomes.
---

# Motor Canvas

## Bucle
- Un único `requestAnimationFrame` en `GameEngine`. `dt = Math.min((ahora - previo) / 1000, 0.05)`.
- La física avanza en pasos fijos de 1/60 s con acumulador; el render ocurre una vez por frame.
- `start()` y `stop()` son idempotentes: StrictMode monta los efectos dos veces en desarrollo.
- Al ocultar la pestaña se limpia el input y se descarta el tiempo acumulado.

## Puente con React
- El motor lee con `useGameStore.getState()` y nunca usa hooks.
- Escribe en el store solo si el valor visible cambió. Nada de `setState` por frame.
- Posición, velocidad, partículas y cámara viven en clases, no en el store. La posición se copia al guardar.
- React monta el `<canvas>` y las interfaces; no dibuja el mundo.

## Mapas
- Tile de 32 px. Capas: suelo, decoración, colisiones, objetos, superior.
- Dibujar solo los tiles visibles. Los objetos altos y el personaje se ordenan por la Y de sus pies.
- La capa superior se pinta después del personaje.
- Todo mapa debe tener bordes sólidos y un punto de aparición libre. Probar con BFS que los objetivos son alcanzables.

## Colisiones
- AABB de los pies, no del sprite completo. Resolver primero X y luego Y.
- Corner sliding: si un eje queda bloqueado y el otro no tiene input, empujar hasta 8 px hacia el hueco libre.
- Subdividir desplazamientos mayores que medio tile para que el dash no atraviese muros.

## Cámara y lienzo
- Lerp independiente de FPS: `1 - Math.exp(-k * dt)`. Limitar a los bordes del mapa.
- El shake decae con el tiempo y se suma al final, sin alterar la posición base.
- Escalar por `devicePixelRatio` (máximo 2), `imageSmoothingEnabled = false` y redondear la cámara a píxel físico.

## Input
- Usar `event.code`. Distinguir `isDown` de `wasPressed`, que se consume una vez por paso.
- Limpiar todas las teclas en `blur`. Prevenir el scroll solo mientras el juego usa la tecla.
