---
name: web-audio-synth
description: Música y efectos procedurales con Tone.js sin archivos externos. Consultar antes de tocar src/audio o cualquier sonido del juego.
---

# Audio procedural

## Ciclo de vida
- `AudioManager` es un singleton. No crea nodos hasta `unlock()`.
- `unlock()` llama a `Tone.start()` dentro de un gesto del usuario y es idempotente. Si falla, el juego sigue en silencio.
- Las llamadas anteriores al desbloqueo no fallan: se recuerda solo el último bioma pedido.
- Cargar Tone con `import()` dinámico para no inflar el arranque.

## Mezcla
- Cadena: voces → bus de música o efectos → limitador → salida.
- Volumen de 0 a 1 convertido con `gainToDb`. Silenciar con `mute`, sin perder el volumen elegido.
- Cambios con `rampTo` para evitar chasquidos.

## Música
- Cada bioma define tempo, escala, acordes, timbre y densidad como datos.
- Crossfade de 1,5 s entre biomas; al terminar, `dispose()` de la pista saliente.
- Las secuencias usan `getTransport()`. El minijuego de ritmo toma el transporte en exclusiva y después lo devuelve.

## Efectos
- Sonidos: paso, letra, fragmento, objeto, clima, acierto, fallo, golpe, victoria.
- Limitar la frecuencia de pasos y letras. Reutilizar sintetizadores en lugar de crear uno por sonido.
- Programar tiempos estrictamente crecientes en sintetizadores monofónicos.
- Ninguna información debe depender solo del sonido.
