---
name: procedural-art-lighting
description: Arte procedural, iluminación 2D y partículas de Crónicas de 21 Meses. Consultar antes de dibujar sprites, tiles, luces o efectos en Canvas.
---

# Arte, luz y partículas

## Sprites
- Dibujar con formas simples en coordenadas enteras, origen en los pies. Cuatro direcciones; izquierda y derecha se reflejan.
- Animar por tiempo: respiración en reposo, piernas y brazos opuestos al caminar, brazo extendido al interactuar.
- La sombra es una elipse aparte, orientada según la luz más cercana.
- La variación de tiles sale de un hash de (x, y). Nunca `Math.random()` al dibujar: parpadea.
- Prerenderizar lo estático en canvas auxiliares. No crear gradientes por tile y frame.

## Paletas
| Bioma | Base | Acento |
|---|---|---|
| Campus | azul noche, verde profundo | ámbar de ventana |
| Frutería | verde hoja, tierra clara | mango y sandía |
| Clima | azul hielo / ocre | cian / brasa |
| Cine | ciruela, telón | luz de proyector |
| Santuario | añil, jade | oro |

## Iluminación
1. Canvas auxiliar a media resolución relleno con la oscuridad ambiental.
2. `destination-out` con gradientes radiales para cada luz; cono con `clip` para la linterna.
3. Componer sobre la escena y añadir el tinte de cada luz con `lighter`.
- Descartar luces fuera de pantalla. Restaurar siempre `globalCompositeOperation` y `globalAlpha`.
- El jugador y los objetivos deben seguir siendo legibles en la zona más oscura.

## Partículas
- Pool de tamaño fijo creado al inicio; `emit` reutiliza y no reserva memoria por frame.
- Si el pool está lleno se descarta la emisión nueva.
- Tipos: polvo, lluvia, chispa, pétalo, nieve, destello.
- Con `prefers-reduced-motion`, reducir emisión y anular el screen shake.
