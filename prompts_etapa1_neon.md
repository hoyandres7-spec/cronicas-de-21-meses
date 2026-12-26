# Secuencia de 25 Prompts — Etapa 1 (Gemini Neon)
## Proyecto: *Crónicas de 21 Meses* (RPG Top-Down de Exploración, Acertijos y Ritmo)

> **Instrucciones de uso:** Ejecuta estos prompts en orden estricto dentro de Gemini Neon. Cada prompt construye sobre la arquitectura anterior para lograr un juego complejo, pulido y modular, listo para la fase de expansión y acabado final en Antigravity.

---

## Fase 1: Arquitectura, Motor Base y Estética (Prompts 1–5)

### Prompt 1 — Arquitectura Base y Game Loop a 60 FPS
Crea la estructura inicial de un videojuego RPG Top-Down 2D en **React + TypeScript + HTML5 Canvas** titulado *"Crónicas de 21 Meses"*. Implementa un motor modular con:
- Un `GameEngine` basado en `requestAnimationFrame` con `deltaTime` fijo/limitado para física estable a 60 FPS.
- Un gestor de estados globales (`MENU`, `EXPLORING`, `DIALOGUE`, `PUZZLE`, `COMBAT`, `RHYTHM`, `ENDING`).
- Un sistema de cámara 2D con seguimiento suave (*lerp*) y efecto de *screen shake* configurable.
- Un lienzo responsivo con escalado nítido y paleta visual estilizada (iluminación atmosférica nocturna/cálida con partículas).

### Prompt 2 — Sistema de Tilemap, Capas y Colisiones
Añade un sistema de mapas basado en cuadrícula (*tilemap*) con soporte para múltiples capas: `suelo`, `decoración`, `colisiones`, `objetos interactivos` y `capa superior` (para que el personaje pase por detrás de árboles, arcos o techos). Implementa detección de colisiones AABB con deslizamiento suave en esquinas (*corner sliding*) para que el movimiento nunca se trabe.

### Prompt 3 — Controlador del Personaje (Vanesa) y Animación Procedural
Implementa el personaje jugable (**Vanesa**) con movimiento fluido en 8 direcciones (WASD / Flechas + soporte táctil opcional), velocidad de caminata y botón de *dash* ligero con enfriamiento (*cooldown*) y estela visual. Renderiza su sprite mediante dibujo procedural detallado en Canvas con animaciones de 4 direcciones (reposo, caminar, interactuar) y sombra dinámica proyectada en el suelo.

### Prompt 4 — Sistema de Iluminación Dinámica y Partículas
Crea un motor de iluminación 2D sobre el Canvas usando una capa de oscuridad ambiental con recortes de luz radial (*globalCompositeOperation*) para faroles, linternas, portales y luciérnagas. Añade un sistema de partículas reutilizable (polvo flotante, lluvia, chispas cálidas, pétalos, copos de frío y destellos dorados al recoger objetos).

### Prompt 5 — Sistema de Guardado Persistente y HUD Minimalista
Implementa un sistema de guardado automático en `localStorage` que almacene: bioma actual, posición, los **21 Fragmentos de Tiempo** recolectados, cantidad de **Mamoncillos**, objetos del inventario y decisiones tomadas. Diseña un HUD elegante y no invasivo que muestre la barra de energía, el contador de Fragmentos (`X / 21`), el contador de Mamoncillos y acceso rápido al inventario y al Códice.

---

## Fase 2: Narrativa, Inventario y Sistemas RPG (Prompts 6–10)

### Prompt 6 — Motor de Diálogos Estilo RPG con Retratos
Construye un sistema de diálogos interactivo con:
- Efecto máquina de escribir con velocidad variable y pausas dramáticas en signos de puntuación.
- Caja de diálogo con nombre del hablante, retrato expresivo (estados: feliz, sorprendida, bromista, pensativa, emotiva) y sonido sintético sutil por carácter.
- Soporte para diálogos ramificados con opciones de respuesta que disparen eventos o cambien reacciones de los NPCs.

### Prompt 7 — Sistema de Inventario y Objetos Temáticos
Implementa un inventario funcional en cuadrícula con descripciones narrativas y efectos reales en la jugabilidad. Incluye los siguientes objetos consumibles y clave:
- **Taza de Café:** restaura energía y aumenta la velocidad temporalmente.
- **Helado:** restaura salud y otorga resistencia al calor.
- **Plato de Pasta:** recuperación completa de energía.
- **Gotas de Pasiflora:** calma la barra de estrés/ansiedad en combates y ralentiza peligros durante unos segundos.
- **Mamoncillos:** moneda secreta y coleccionable disperso por todos los biomas.

### Prompt 8 — El Códice de los 21 Meses
Crea una pantalla de menú llamada **"El Códice"**, dividida en dos pestañas:
1. **Galería de los 21 Fragmentos:** 21 espacios numerados que comienzan bloqueados y se iluminan con un título, icono y breve dedicatoria cada vez que Vanesa encuentra un fragmento en el mundo.
2. **Constelación de Palabras:** un panel visual artístico donde aparecen estadísticas simbólicas y constelaciones construidas con palabras clave (*Amor*, *Vida*, *Cielo*) que brillan más a medida que avanza la aventura.

### Prompt 9 — Sistema de Interacción Contextual y Acertijos Base
Desarrolla un sistema de objetos interactivos en el mapa (carteles, bancos, máquinas, notas flotantes, cofres, puertas selladas) que muestre un indicador flotante `[E]` al acercarse. Crea una interfaz modular para minijuegos de acertijos (candados de combinación, ordenamiento de pistas y interruptores de presión) que puedan abrir puertas o liberar Fragmentos de Tiempo.

### Prompt 10 — Transiciones entre Zonas y Mapa General
Implementa portales de transición con fundido suave y título cinematográfico al entrar a cada bioma. Añade un mapa general interactivo que muestre las **5 Zonas del Mundo** conectadas entre sí, permitiendo ver cuántos Fragmentos y Mamoncillos faltan en cada área.

---

## Fase 3: Los 5 Biomas y sus Mecánicas Únicas (Prompts 11–17)

### Prompt 11 — Bioma 1: El Campus del Origen (Exploración y Linterna)
Diseña y construye el primer bioma: un campus universitario nocturno lleno de senderos, aulas iluminadas, jardines y carteles misteriosos. Implementa la mecánica de **Linterna de Enfoque**: Vanesa debe apuntar con su luz hacia zonas oscuras para revelar pistas ocultas, huellas y notas sobre *"El pequeño Albert"* y un curioso misterio ligado a publicaciones de una red universitaria. Incluye 4 Fragmentos de Tiempo ocultos.

### Prompt 12 — Acertijo Final del Bioma 1: El Algoritmo de las Pistas
Crea el desafío de cierre del Bioma 1: un tablero de deducción donde Vanesa debe conectar 4 pistas encontradas en el campus para demostrar que no fue una simple coincidencia ni "espionaje", sino el inicio de la historia. Al resolverlo, se desbloquea el puente hacia el Bioma 2 y el Fragmento #4.

### Prompt 13 — Bioma 2: La Ruta de la Frutería (Palmira y Llanogrande)
Construye el segundo bioma inspirado en una ruta soleada y vibrante que mezcla el camino de regreso del gimnasio con puestos frutales y senderos inspirados en Palmira y Llanogrande. Añade obstáculos dinámicos (carritos en movimiento, charcos, caminos cronometrados) y una misión secundaria llamada **"Team Mamoncillo"** donde Vanesa debe recolectar un racimo especial antes de que se agote el tiempo. Incluye 4 Fragmentos de Tiempo.

### Prompt 14 — Bioma 3: La Dimensión del Clima Bipolar (Mecánica de Cambio de Estado)
Diseña el tercer bioma con una mecánica central compleja: **Cambio de Clima (Frío / Calor)** activable con una tecla (`Q` o `Shift`).
- En **Modo Frío** (paleta azulada, nieve ligera): los lagos se congelan permitiendo caminar sobre ellos y se activa el amuleto de la **Bolsa de Agua Caliente** para resistir ventiscas.
- En **Modo Calor** (paleta ámbar intensa): las barreras de hielo se derriten revelando pasadizos secretos y el terreno exige moverse entre sombras.
Construye 3 salas de puzles que obliguen a alternar ambos estados con precisión. Incluye 4 Fragmentos de Tiempo.

### Prompt 15 — Bioma 4: El Cine de las Notas (Laberinto Musical y Visual)
Construye el cuarto bioma: un teatro surrealista a cielo abierto con proyectores de cine, butacas flotantes y notas musicales luminosas. Los caminos solo se materializan cuando Vanesa sigue el rastro de melodías dedicadas y elige las respuestas correctas frente a ecos de escenas nocturnas de películas y series. Incluye 4 Fragmentos de Tiempo.

### Prompt 16 — Minijuego de Ritmo del Bioma 4
Implementa un minijuego de ritmo completo dentro del Bioma 4 (4 carriles de teclas `D F J K` o flechas) con indicador de precisión (`Perfecto`, `Bien`, `Fallo`), barra de combo y efectos visuales sincronizados al tempo. Superar la canción desbloquea el portal hacia el santuario final y otorga un Fragmento de Tiempo.

### Prompt 17 — Bioma 5: El Santuario de los 21 Meses
Diseña el quinto y último bioma: un jardín flotante nocturno iluminado por 21 pedestales apagados que rodean un árbol central luminoso. Para llegar al núcleo, Vanesa debe superar una secuencia final que combina brevemente todas las mecánicas aprendidas (linterna, agilidad, cambio Frío/Calor y ritmo) para recolectar los últimos 5 Fragmentos y encender las **21 luces**.

---

## Fase 4: Jefes Simbólicos y Combate Táctico (Prompts 18–22)

### Prompt 18 — Motor de Combate Híbrido (Turnos + Esquiva en Tiempo Real)
Crea un sistema de combate para jefes inspirado en los RPG modernos:
- **Turno del Jugador:** menú con 4 acciones (`Hablar/Razonar`, `Recuerdo`, `Objeto`, `Escudo`).
- **Turno del Jefe:** el corazón/emblema de Vanesa entra en una caja de arena donde debe esquivar proyectiles con patrones variados durante 8 segundos.
Añade retroalimentación visual clara, invulnerabilidad breve tras recibir daño y barra de calma/energía.

### Prompt 19 — Jefe del Bioma 2: El Guardián de la Aduana de Italia
Diseña el primer jefe cómico y memorable: un guardián elegante que intenta confiscar todos los mamoncillos alegando que "en Italia no existen". Sus ataques lanzan sellos de pasaporte y maletas voladoras. Vanesa lo vence combinando argumentos ingeniosos en el menú `Hablar` y esquivando sus patrones hasta convencerlo de dejar pasar el cargamento.

### Prompt 20 — Jefe del Bioma 3: El Fenómeno del Niño
Diseña el jefe más técnico del juego: una entidad elemental que alterna entre ondas de calor extremo y ráfagas de frío repentino. Vanesa debe usar su habilidad de cambio climático para neutralizar sus escudos y aprovechar objetos como el Helado o la Bolsa de Agua Caliente en el momento exacto para derrotarlo.

### Prompt 21 — Jefe del Bioma 4: El Eco de la Distancia
Diseña un encuentro más emotivo y narrativo: una sombra hecha de estática y notas musicales rotas. En lugar de atacarla con fuerza, Vanesa debe sintonizar frecuencias, esquivar ondas de silencio y reconstruir frases clave hasta transformar la sombra en luz.

### Prompt 22 — Balanceo de Dificultad y Modo Asistido Opcional
Ajusta las curvas de dificultad de todos los acertijos, jefes y el minijuego de ritmo para que el juego se sienta genuinamente retador y gratificante, pero añade en el menú de pausa una opción discreta de **"Modo Historia"** (más energía y velocidad de proyectiles reducida) por si en algún momento quiere priorizar disfrutar la narrativa sin frustrarse.

---

## Fase 5: Audio, Cierre Emotivo y Handoff a Antigravity (Prompts 23–25)

### Prompt 23 — Sintetizador de Audio Procedural (Web Audio API)
Crea un módulo `AudioManager` usando la Web Audio API (sin depender de archivos externos rotos) que genere:
- Melodías ambientales distintas para cada uno de los 5 biomas.
- Efectos de sonido nítidos para pasos, diálogos, recolección de Fragmentos, cambio de clima, aciertos de ritmo y victorias.
- Control de volumen maestro y botón de silencio en el HUD.

### Prompt 24 — Cinemática Final y Carta Interactiva de los 21 Meses
Programa la secuencia final al encender los 21 pedestales del Santuario:
- Animación cinematográfica de cámara elevándose mientras las 21 luces forman una constelación.
- Aparición de una **Carta Interactiva** con páginas navegables, efectos de partículas doradas y un espacio reservado (`FINAL_SECRET_MESSAGE`) claramente marcado en el código para insertar la dedicatoria personal definitiva.
- Pantalla de créditos estilizada con estadísticas de la partida (tiempo jugado, mamoncillos encontrados, fragmentos completados).

### Prompt 25 — Refactorización y Paquete de Handoff para Antigravity
Realiza una auditoría completa del proyecto y refactoriza el código para entregarlo limpio a **Antigravity**:
- Separa toda la narrativa, diálogos, acertijos y textos de los 21 Fragmentos en un archivo centralizado `src/data/lore.json`.
- Asegura tipado estricto en TypeScript sin errores ni advertencias.
- Genera un archivo `HANDOFF_ANTIGRAVITY.md` que documente la estructura de carpetas, el flujo de estados, los puntos exactos donde Antigravity puede mejorar sprites/shaders/música real y la lista de verificación para el despliegue final.