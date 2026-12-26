---
name: rpg-ui-polish
description: Interfaces RPG con Tailwind y Motion (HUD, diálogos, inventario, Códice, mapa, pausa y Carta Final). Consultar antes de tocar src/ui o src/dialogue.
---

# Interfaz

## Dirección visual
- Un álbum nocturno: superficies azul noche, papel cálido solo en la carta y oro reservado para los Fragmentos.
- Serif con carácter para títulos y narrativa, sans legible para controles. Sin fuentes remotas obligatorias.
- El mundo manda: el HUD ocupa las esquinas y no tapa al personaje.
- Evitar tarjetas idénticas, etiquetas en mayúsculas espaciadas y brillos en todo.

## Diálogos
- Máquina de escribir por tiempo, con pausa mayor en `. , ; : ? ! …`.
- Primera pulsación completa el texto; la segunda avanza.
- Retratos: feliz, sorprendida, bromista, pensativa, emotiva.
- Las opciones se eligen con teclado, ratón o tacto.
- El texto viene de `src/data/lore.json`, nunca del componente.

## Pantallas
- Inventario: cuadrícula con descripción y efecto del objeto enfocado.
- Códice: 21 espacios que no revelan el contenido bloqueado; constelación en SVG.
- Carta Final: páginas navegables en ambos sentidos.

## Movimiento y accesibilidad
- Importar desde `motion/react`. Animar `transform` y `opacity`; 150 a 300 ms en menús.
- Respetar `useReducedMotion`.
- Un solo panel modal a la vez. `Esc` lo cierra, el foco entra al abrir y vuelve al cerrar.
- Botones reales, foco visible, contraste AA y objetivos táctiles de 44 px.
- Seleccionar porciones pequeñas del store para no volver a renderizar toda la interfaz.
