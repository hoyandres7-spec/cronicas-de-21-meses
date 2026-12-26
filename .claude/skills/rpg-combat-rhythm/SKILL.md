---
name: rpg-combat-rhythm
description: Combate híbrido por turnos con esquiva y minijuego de ritmo de cuatro carriles. Consultar antes de tocar src/combat o src/rhythm.
---

# Combate y ritmo

## Combate
- Máquina de estados explícita: intro, menú, acción, esquiva, resolución, victoria, derrota.
- Menú: Hablar/Razonar, Recuerdo, Objeto, Escudo. Cada opción muestra su efecto antes de confirmar.
- La esquiva dura 8 s. La hitbox del corazón es menor que su dibujo.
- Tras un golpe, 1 s de invulnerabilidad visible con parpadeo.
- Los patrones reciben un generador aleatorio con semilla para poder probarlos.
- Justicia: aviso de al menos 0,5 s antes de cada ataque, siempre un hueco mayor que dos hitboxes y nada aparece encima del jugador.
- Perder permite reintentar de inmediato sin gastar objetos ni progreso.
- Los jefes se resuelven con palabras o mecánicas, no por violencia.

## Ritmo
- El reloj es el audio: `getTransport().seconds`. Nunca acumular `dt` para la canción.
- En Tone 15 usar `getTransport()` y `getDraw()`; `Tone.Transport` está obsoleto.
- Ventanas: Perfecto ±50 ms, Bien ±110 ms, Fallo después de 110 ms. Modo Historia las amplía.
- Cada pulsación consume la nota pendiente más cercana de su carril. Ignorar `event.repeat`.
- Notas en `D F J K` o flechas. Posición visual derivada de la hora de la nota menos la hora actual.
- La lógica de juicio es una función pura con pruebas, incluidos los límites de cada ventana.
- Al pausar se detiene el transporte; al salir se cancelan los eventos programados.

## Dificultad
- Todos los números ajustables viven en un solo módulo de balance.
- Modo Historia: más energía, proyectiles más lentos y ventanas más amplias, sin cambiar la narrativa.
