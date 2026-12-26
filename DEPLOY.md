# Guía de despliegue privado — *Crónicas de 21 Meses*

El proyecto compila a un sitio estático en `dist/` (sin backend ni base de datos; el progreso vive en `localStorage` y puede pasarse entre celular y PC con el código `C21M-...` desde **Pausa**).

## 1. Preparar `dist/`

1. *(Opcional)* Si vas a incluir música real en MP3, colócala en `public/audio/<id>.mp3` siguiendo los nombres y BPM de `HANDOFF_ANTIGRAVITY.md` antes de compilar.
2. Verifica que todo esté en verde y genera el paquete final:

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

3. Comprueba antes de subir:
   - `contexto_privado/` **no existe** ni está en `git` ni en `dist/`.
   - El contenido de `dist/` contiene solo `index.html`, `favicon.svg`, `assets/` (y `audio/` si agregaste MP3).

---

## 2. Opción A — Vercel

### Subir `dist/` por CLI (sin necesidad de hacer público el repositorio)

```bash
npm i -g vercel
vercel login
vercel deploy dist --prod
```

*(Opcional)* Si prefieres conectar el repositorio privado de GitHub en Vercel:
- **Framework Preset:** `Vite`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`

### Proteger el enlace

- **Gratis (plan Hobby):** en *Project → Settings → Deployment Protection*:
  - Activa **Vercel Authentication** (solo entran cuentas autorizadas) o genera un **Shareable Link** desde el despliegue para entregárselo a Vanesa.
  - Ten en cuenta que *Password Protection* (contraseña fija) requiere plan **Pro** (\$20/mes por proyecto protegido).
- **Evitar buscadores:** añade `vercel.json` en la raíz (antes de compilar/desplegar) si quieres reforzar el no indexado:

```json
{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [{ "key": "X-Robots-Tag", "value": "noindex, nofollow" }]
    }
  ]
}
```

---

## 3. Opción B — Netlify

### Subir `dist/` directamente (arrastrar o CLI)

- **Vía web (Netlify Drop):** inicia sesión en Netlify, entra a **Projects → Add new project → Deploy manually** (o `app.netlify.com/drop`) y arrastra la carpeta **`dist/`**.
- **Vía CLI:**

```bash
npm i -g netlify-cli
netlify login
netlify deploy --dir=dist --prod
```

### Proteger el enlace

- **Gratis (plan Free):** usa un nombre de subdominio aleatorio/difícil de adivinar (ej. en *Site configuration → Change site name*), no publiques el enlace y añade un archivo `public/_headers` antes de `npm run build` para impedir la indexación en buscadores:

```text
/*
  X-Robots-Tag: noindex, nofollow
```

- **Contraseña fija (plan Pro, desde \$20/mes):** en *Project configuration → Access & security → Visitor access → Password Protection*, establece una contraseña compartida solo con Vanesa.

*(Alternativa con Netlify Identity: puedes configurar visibilidad privada en los ajustes del proyecto para restringir el acceso por invitación de correo).*

---

## 4. Comprobación rápida antes de enviárselo a Vanesa

- Abre el enlace en modo incógnito desde un **iPhone (Safari)** y/o **Android (Chrome)**:
  - Confirma que el audio se desbloquea al primer toque y tras volver de segundo plano.
  - Verifica controles táctiles en vertical y horizontal, *safe-area* del notch y tamaño de texto en diálogos.
  - Prueba **Pausa → Calidad gráfica: Media** si se usa en un celular antiguo.
  - Prueba **Exportar código / Importar código** (`C21M-...`) para confirmar el traspaso entre celular y PC.
