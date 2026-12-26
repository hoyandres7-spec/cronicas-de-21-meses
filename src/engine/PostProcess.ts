import type { BiomeId } from '../store/save'

export interface ColorGrade {
  /** Multiplicador RGB suave según la atmósfera del bioma. */
  readonly tint: readonly [number, number, number]
  readonly saturation: number
  readonly contrast: number
  readonly exposure: number
  readonly bloomThreshold: number
  readonly bloomStrength: number
  readonly vignette: number
}

export const BIOME_GRADES: Record<BiomeId, ColorGrade> = {
  campus: {
    tint: [0.97, 0.99, 1.05],
    saturation: 1.06,
    contrast: 1.04,
    exposure: 1.03,
    bloomThreshold: 0.68,
    bloomStrength: 0.36,
    vignette: 0.3,
  },
  fruteria: {
    tint: [1.04, 1.01, 0.95],
    saturation: 1.08,
    contrast: 1.03,
    exposure: 1.01,
    bloomThreshold: 0.78,
    bloomStrength: 0.24,
    vignette: 0.16,
  },
  clima: {
    tint: [0.94, 0.99, 1.06],
    saturation: 1.05,
    contrast: 1.04,
    exposure: 1.02,
    bloomThreshold: 0.76,
    bloomStrength: 0.28,
    vignette: 0.22,
  },
  cine: {
    tint: [1.03, 0.96, 1.06],
    saturation: 1.08,
    contrast: 1.06,
    exposure: 1.03,
    bloomThreshold: 0.66,
    bloomStrength: 0.4,
    vignette: 0.34,
  },
  santuario: {
    tint: [0.96, 1.01, 1.06],
    saturation: 1.1,
    contrast: 1.05,
    exposure: 1.03,
    bloomThreshold: 0.64,
    bloomStrength: 0.44,
    vignette: 0.3,
  },
}

const CLIMA_HOT_GRADE: ColorGrade = {
  tint: [1.07, 1.0, 0.9],
  saturation: 1.1,
  contrast: 1.05,
  exposure: 1.02,
  bloomThreshold: 0.74,
  bloomStrength: 0.3,
  vignette: 0.2,
}

const SANTUARIO_HOT_GRADE: ColorGrade = {
  tint: [1.05, 0.97, 0.95],
  saturation: 1.08,
  contrast: 1.05,
  exposure: 1.03,
  bloomThreshold: 0.66,
  bloomStrength: 0.4,
  vignette: 0.28,
}

/** Devuelve la corrección de color adecuada para el bioma y el clima activo. */
export function resolveGrade(biome: BiomeId, climate: 'frio' | 'calor' | null): ColorGrade {
  if (climate === 'calor') {
    if (biome === 'clima') return CLIMA_HOT_GRADE
    if (biome === 'santuario') return SANTUARIO_HOT_GRADE
  }
  return BIOME_GRADES[biome]
}

/** Interpolación exponencial independiente de FPS entre dos perfiles de color. */
export function lerpGrade(current: ColorGrade, target: ColorGrade, dt: number): ColorGrade {
  const k = 1 - Math.exp(-Math.max(0, dt) * 6)
  const mix = (a: number, b: number) => a + (b - a) * k
  return {
    tint: [
      mix(current.tint[0], target.tint[0]),
      mix(current.tint[1], target.tint[1]),
      mix(current.tint[2], target.tint[2]),
    ],
    saturation: mix(current.saturation, target.saturation),
    contrast: mix(current.contrast, target.contrast),
    exposure: mix(current.exposure, target.exposure),
    bloomThreshold: mix(current.bloomThreshold, target.bloomThreshold),
    bloomStrength: mix(current.bloomStrength, target.bloomStrength),
    vignette: mix(current.vignette, target.vignette),
  }
}

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

const BRIGHT_FRAG = `
precision mediump float;
uniform sampler2D u_tex;
uniform float u_threshold;
varying vec2 v_uv;
void main() {
  vec3 c = texture2D(u_tex, v_uv).rgb;
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // Extracción suave en luces, faroles, portales y fragmentos dorados.
  float w = smoothstep(u_threshold - 0.14, u_threshold + 0.22, luma);
  gl_FragColor = vec4(c * w, 1.0);
}
`

const BLUR_FRAG = `
precision mediump float;
uniform sampler2D u_tex;
uniform vec2 u_step;
varying vec2 v_uv;
void main() {
  vec3 sum = texture2D(u_tex, v_uv).rgb * 0.227027;
  sum += texture2D(u_tex, v_uv + u_step * 1.3846).rgb * 0.316216;
  sum += texture2D(u_tex, v_uv - u_step * 1.3846).rgb * 0.316216;
  sum += texture2D(u_tex, v_uv + u_step * 3.2308).rgb * 0.070270;
  sum += texture2D(u_tex, v_uv - u_step * 3.2308).rgb * 0.070270;
  gl_FragColor = vec4(sum, 1.0);
}
`

const COMPOSITE_FRAG = `
precision mediump float;
uniform sampler2D u_scene;
uniform sampler2D u_bloom;
uniform vec3 u_tint;
uniform float u_saturation;
uniform float u_contrast;
uniform float u_exposure;
uniform float u_bloomStrength;
uniform float u_vignette;
varying vec2 v_uv;
void main() {
  vec3 base = texture2D(u_scene, v_uv).rgb;
  vec3 glow = texture2D(u_bloom, v_uv).rgb;
  vec3 color = base + glow * u_bloomStrength;

  // Corrección de color dinámica por bioma.
  color *= u_exposure * u_tint;
  float gray = dot(color, vec3(0.299, 0.587, 0.114));
  color = mix(vec3(gray), color, u_saturation);
  color = (color - 0.5) * u_contrast + 0.5;

  // Viñeta cinematográfica suave.
  vec2 centered = (v_uv - 0.5) * vec2(1.08, 1.0);
  float dist = dot(centered, centered);
  float vig = 1.0 - smoothstep(0.18, 0.85, dist) * u_vignette;
  color *= vig;

  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`

interface Target {
  fb: WebGLFramebuffer
  tex: WebGLTexture
  w: number
  h: number
}

interface Pipeline {
  gl: WebGLRenderingContext
  quad: WebGLBuffer
  sceneTex: WebGLTexture
  sceneW: number
  sceneH: number
  brightProg: WebGLProgram
  blurProg: WebGLProgram
  compProg: WebGLProgram
  aBrightPos: number
  aBlurPos: number
  aCompPos: number
  brightA: Target
  brightB: Target
  uBright: { tex: WebGLUniformLocation | null; threshold: WebGLUniformLocation | null }
  uBlur: { tex: WebGLUniformLocation | null; step: WebGLUniformLocation | null }
  uComp: {
    scene: WebGLUniformLocation | null
    bloom: WebGLUniformLocation | null
    tint: WebGLUniformLocation | null
    saturation: WebGLUniformLocation | null
    contrast: WebGLUniformLocation | null
    exposure: WebGLUniformLocation | null
    bloomStrength: WebGLUniformLocation | null
    vignette: WebGLUniformLocation | null
  }
}

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, src)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

function linkProgram(gl: WebGLRenderingContext, vsSrc: string, fsSrc: string): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc)
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc)
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs)
    if (fs) gl.deleteShader(fs)
    return null
  }
  const prog = gl.createProgram()
  if (!prog) {
    gl.deleteShader(vs)
    gl.deleteShader(fs)
    return null
  }
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.linkProgram(prog)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog)
    return null
  }
  return prog
}

function createTexture(gl: WebGLRenderingContext, filter: number): WebGLTexture | null {
  const tex = gl.createTexture()
  if (!tex) return null
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
  return tex
}

function createTarget(gl: WebGLRenderingContext, w: number, h: number): Target | null {
  const tex = createTexture(gl, gl.LINEAR)
  const fb = gl.createFramebuffer()
  if (!tex || !fb) {
    if (tex) gl.deleteTexture(tex)
    if (fb) gl.deleteFramebuffer(fb)
    return null
  }
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  return { fb, tex, w, h }
}

/**
 * Compositor opcional WebGL 1 superpuesto al Canvas 2D terminado.
 * Ofrece bloom suave a un cuarto de resolución, viñeta cinematográfica y
 * corrección de color dinámica por bioma. Si WebGL falla o se activa modo
 * bajo consumo, oculta la capa y deja visible el renderizado 2D sin cambios.
 */
export class PostProcessor {
  private readonly source: HTMLCanvasElement
  private overlay: HTMLCanvasElement | null = null
  private pipe: Pipeline | null = null
  private lost = false
  private enabled = true
  private bloomDivisor = 4
  private grade: ColorGrade = BIOME_GRADES.campus

  constructor(source: HTMLCanvasElement) {
    this.source = source
  }

  /** Indica si la capa WebGL está actualmente activa y dibujando sobre el 2D. */
  get active(): boolean {
    return this.enabled && !this.lost && this.pipe !== null && this.overlay !== null
  }

  /** Ajusta la resolución del bloom (4 en calidad Alta, 8 en Media para ahorrar GPU). */
  setBloomDivisor(divisor: number): void {
    this.bloomDivisor = Math.max(2, Math.round(divisor))
  }

  attach(): void {
    if (this.overlay || !this.source.parentElement) return
    const overlay = document.createElement('canvas')
    overlay.setAttribute('aria-hidden', 'true')
    overlay.className = 'pointer-events-none absolute inset-0 block h-full w-full'
    overlay.style.display = 'none'
    overlay.addEventListener('webglcontextlost', this.onLost)
    overlay.addEventListener('webglcontextrestored', this.onRestored)
    this.source.after(overlay)
    this.overlay = overlay
    this.initPipeline()
  }

  detach(): void {
    this.destroyPipeline()
    if (this.overlay) {
      this.overlay.removeEventListener('webglcontextlost', this.onLost)
      this.overlay.removeEventListener('webglcontextrestored', this.onRestored)
      this.overlay.remove()
      this.overlay = null
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled
    if (this.overlay) {
      this.overlay.style.display = this.active ? 'block' : 'none'
    }
  }

  /** Aplica posproceso tomando el Canvas 2D actual como textura. Devuelve false si hizo fallback a 2D. */
  render(biome: BiomeId, climate: 'frio' | 'calor' | null, dt: number): boolean {
    if (!this.enabled || this.lost || !this.pipe || !this.overlay) {
      if (this.overlay && this.overlay.style.display !== 'none') this.overlay.style.display = 'none'
      return false
    }

    const w = this.source.width
    const h = this.source.height
    if (w < 2 || h < 2) return false

    const pipe = this.pipe
    const { gl, brightA, brightB, sceneTex, brightProg, blurProg, compProg, quad, uBright, uBlur, uComp } = pipe
    if (this.overlay.width !== w || this.overlay.height !== h) {
      this.overlay.width = w
      this.overlay.height = h
    }

    const bw = Math.max(1, Math.floor(w / this.bloomDivisor))
    const bh = Math.max(1, Math.floor(h / this.bloomDivisor))
    if (brightA.w !== bw || brightA.h !== bh) {
      this.resizeTarget(gl, brightA, bw, bh)
      this.resizeTarget(gl, brightB, bw, bh)
    }

    this.grade = lerpGrade(this.grade, resolveGrade(biome, climate), dt)

    if (this.overlay.style.display !== 'block') this.overlay.style.display = 'block'

    // Subir el lienzo 2D recién renderizado reutilizando el almacenamiento de textura existente.
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, sceneTex)
    if (pipe.sceneW !== w || pipe.sceneH !== h) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.source)
      pipe.sceneW = w
      pipe.sceneH = h
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.source)
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, quad)

    // Paso 1: extraer zonas luminosas a resolución reducida (1/4 o 1/8).
    gl.bindFramebuffer(gl.FRAMEBUFFER, brightA.fb)
    gl.viewport(0, 0, bw, bh)
    gl.useProgram(brightProg)
    this.bindPos(gl, pipe.aBrightPos)
    gl.bindTexture(gl.TEXTURE_2D, sceneTex)
    gl.uniform1i(uBright.tex, 0)
    gl.uniform1f(uBright.threshold, this.grade.bloomThreshold)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    // Paso 2: desenfoque gaussiano separable horizontal.
    gl.bindFramebuffer(gl.FRAMEBUFFER, brightB.fb)
    gl.useProgram(blurProg)
    this.bindPos(gl, pipe.aBlurPos)
    gl.bindTexture(gl.TEXTURE_2D, brightA.tex)
    gl.uniform1i(uBlur.tex, 0)
    gl.uniform2f(uBlur.step, 1 / bw, 0)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    // Paso 3: desenfoque gaussiano separable vertical.
    gl.bindFramebuffer(gl.FRAMEBUFFER, brightA.fb)
    gl.bindTexture(gl.TEXTURE_2D, brightB.tex)
    gl.uniform2f(uBlur.step, 0, 1 / bh)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    // Paso 4: composición final (bloom + corrección de color + viñeta).
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, w, h)
    gl.useProgram(compProg)
    this.bindPos(gl, pipe.aCompPos)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, sceneTex)
    gl.uniform1i(uComp.scene, 0)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, brightA.tex)
    gl.uniform1i(uComp.bloom, 1)
    gl.uniform3f(uComp.tint, this.grade.tint[0], this.grade.tint[1], this.grade.tint[2])
    gl.uniform1f(uComp.saturation, this.grade.saturation)
    gl.uniform1f(uComp.contrast, this.grade.contrast)
    gl.uniform1f(uComp.exposure, this.grade.exposure)
    gl.uniform1f(uComp.bloomStrength, this.grade.bloomStrength)
    gl.uniform1f(uComp.vignette, this.grade.vignette)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    return true
  }

  private bindPos(gl: WebGLRenderingContext, loc: number): void {
    if (loc < 0) return
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  }

  private resizeTarget(gl: WebGLRenderingContext, target: Target, w: number, h: number): void {
    gl.bindTexture(gl.TEXTURE_2D, target.tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    target.w = w
    target.h = h
  }

  private initPipeline(): void {
    if (!this.overlay) return
    let gl: WebGLRenderingContext | null = null
    try {
      gl = this.overlay.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: false,
        powerPreference: 'low-power',
      })
    } catch {
      gl = null
    }
    if (!gl) return

    const brightProg = linkProgram(gl, VERT_SRC, BRIGHT_FRAG)
    const blurProg = linkProgram(gl, VERT_SRC, BLUR_FRAG)
    const compProg = linkProgram(gl, VERT_SRC, COMPOSITE_FRAG)
    const quad = gl.createBuffer()
    const sceneTex = createTexture(gl, gl.NEAREST)
    const brightA = createTarget(gl, 16, 16)
    const brightB = createTarget(gl, 16, 16)

    if (!brightProg || !blurProg || !compProg || !quad || !sceneTex || !brightA || !brightB) {
      if (brightProg) gl.deleteProgram(brightProg)
      if (blurProg) gl.deleteProgram(blurProg)
      if (compProg) gl.deleteProgram(compProg)
      if (quad) gl.deleteBuffer(quad)
      if (sceneTex) gl.deleteTexture(sceneTex)
      if (brightA) { gl.deleteFramebuffer(brightA.fb); gl.deleteTexture(brightA.tex) }
      if (brightB) { gl.deleteFramebuffer(brightB.fb); gl.deleteTexture(brightB.tex) }
      return
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)

    this.pipe = {
      gl,
      quad,
      sceneTex,
      sceneW: 0,
      sceneH: 0,
      brightProg,
      blurProg,
      compProg,
      aBrightPos: gl.getAttribLocation(brightProg, 'a_pos'),
      aBlurPos: gl.getAttribLocation(blurProg, 'a_pos'),
      aCompPos: gl.getAttribLocation(compProg, 'a_pos'),
      brightA,
      brightB,
      uBright: {
        tex: gl.getUniformLocation(brightProg, 'u_tex'),
        threshold: gl.getUniformLocation(brightProg, 'u_threshold'),
      },
      uBlur: {
        tex: gl.getUniformLocation(blurProg, 'u_tex'),
        step: gl.getUniformLocation(blurProg, 'u_step'),
      },
      uComp: {
        scene: gl.getUniformLocation(compProg, 'u_scene'),
        bloom: gl.getUniformLocation(compProg, 'u_bloom'),
        tint: gl.getUniformLocation(compProg, 'u_tint'),
        saturation: gl.getUniformLocation(compProg, 'u_saturation'),
        contrast: gl.getUniformLocation(compProg, 'u_contrast'),
        exposure: gl.getUniformLocation(compProg, 'u_exposure'),
        bloomStrength: gl.getUniformLocation(compProg, 'u_bloomStrength'),
        vignette: gl.getUniformLocation(compProg, 'u_vignette'),
      },
    }
    this.lost = false
    this.setEnabled(this.enabled)
  }

  private destroyPipeline(): void {
    if (!this.pipe) return
    const { gl, quad, sceneTex, brightProg, blurProg, compProg, brightA, brightB } = this.pipe
    gl.deleteFramebuffer(brightA.fb)
    gl.deleteTexture(brightA.tex)
    gl.deleteFramebuffer(brightB.fb)
    gl.deleteTexture(brightB.tex)
    gl.deleteTexture(sceneTex)
    gl.deleteBuffer(quad)
    gl.deleteProgram(brightProg)
    gl.deleteProgram(blurProg)
    gl.deleteProgram(compProg)
    this.pipe = null
  }

  private readonly onLost = (event: Event): void => {
    event.preventDefault()
    this.lost = true
    this.pipe = null
    if (this.overlay) this.overlay.style.display = 'none'
  }

  private readonly onRestored = (): void => {
    this.lost = false
    this.initPipeline()
  }
}
