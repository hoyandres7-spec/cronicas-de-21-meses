import type { ParticleKind } from '../engine/Particles'
import type { BiomeId } from '../store/save'

export interface Atmosphere {
  color: string
  /** Opacidad de la oscuridad, de 0 a 1. */
  darkness: number
  weather: readonly { kind: ParticleKind; rate: number }[]
}

export interface Palette {
  grass: string; blade: string; path: string; pathDots: readonly [string, string]
  plaza: string; plazaTiles: readonly [string, string]; seam: string
  void: string; mud: string; water: string; ripple: string; shore: string; edge: string
  flowers: readonly [string, string]; leaf: readonly [string, string, string]; fireflies: number
}

export interface Theme { atmosphere: Atmosphere; palette: Palette }

export const THEMES: Record<BiomeId, Theme> = {
  campus: {
    atmosphere: { color: '#080c20', darkness: 0.64, weather: [{ kind: 'dust', rate: 5 }, { kind: 'petal', rate: 4 }] },
    palette: {
      grass: '#1b3040', blade: '#27434e', path: '#3a4056', pathDots: ['#31374b', '#484f69'],
      plaza: '#434a66', plazaTiles: ['#3f4661', '#485070'], seam: '#353b54',
      void: '#0a1024', mud: '#2b3a44', water: '#17405c', ripple: '#2f6a86', shore: '#5d8d8f', edge: '#223a47',
      flowers: ['#b7c2ec', '#e59a8b'], leaf: ['#15333b', '#1f4a4a', '#2d6058'], fireflies: 60,
    },
  },
  fruteria: {
    atmosphere: { color: '#5a2d18', darkness: 0.08, weather: [{ kind: 'petal', rate: 6 }, { kind: 'dust', rate: 5 }] },
    palette: {
      grass: '#7fa653', blade: '#99bd62', path: '#cfa873', pathDots: ['#b98f5e', '#dfbf8c'],
      plaza: '#c98f6b', plazaTiles: ['#c28662', '#d39c78'], seam: '#a97152',
      void: '#3a2a30', mud: '#9a7450', water: '#5fa7b5', ripple: '#a3d3d2', shore: '#e4cf9c', edge: '#6a9146',
      flowers: ['#f6e27a', '#e8574f'], leaf: ['#3f6e35', '#558a3e', '#77a84b'], fireflies: 0,
    },
  },
  clima: {
    atmosphere: { color: '#0d2138', darkness: 0.3, weather: [{ kind: 'snow', rate: 22 }] },
    palette: {
      grass: '#8fb0c6', blade: '#b7d1de', path: '#6f8ea9', pathDots: ['#5f7d98', '#86a4bb'],
      plaza: '#7a92b0', plazaTiles: ['#738aa8', '#8aa1bc'], seam: '#61799a',
      void: '#1a2a48', mud: '#5f7488', water: '#a5d5ec', ripple: '#e6f7ff', shore: '#f2fbff', edge: '#a8c5d6',
      flowers: ['#eaf4ff', '#a9d3ec'], leaf: ['#33576c', '#4b7488', '#8fb6c4'], fireflies: 0,
    },
  },
  cine: {
    atmosphere: { color: '#140a22', darkness: 0.6, weather: [{ kind: 'dust', rate: 8 }] },
    palette: {
      grass: '#3b2440', blade: '#523356', path: '#5e3447', pathDots: ['#4f2a3c', '#754459'],
      plaza: '#6b3340', plazaTiles: ['#632d3a', '#793d4a'], seam: '#4c222f',
      void: '#0d0819', mud: '#3a2038', water: '#1a1230', ripple: '#453070', shore: '#6d4d86', edge: '#2f1c35',
      flowers: ['#f4c66a', '#c77fae'], leaf: ['#33203f', '#4a2f56', '#6a4670'], fireflies: 24,
    },
  },
  santuario: {
    atmosphere: { color: '#060a24', darkness: 0.6, weather: [{ kind: 'petal', rate: 7 }, { kind: 'dust', rate: 6 }] },
    palette: {
      grass: '#1f3f4e', blade: '#33605f', path: '#4a5680', pathDots: ['#3f4a72', '#5f6c98'],
      plaza: '#54608e', plazaTiles: ['#4d5985', '#626f9e'], seam: '#3e4870',
      void: '#070a1e', mud: '#2c3f52', water: '#86b9d8', ripple: '#d6eefa', shore: '#7d8cc0', edge: '#274b55',
      flowers: ['#f1d9ff', '#9fd8c8'], leaf: ['#1d4a4e', '#2f6d65', '#4f9480'], fireflies: 70,
    },
  },
}

/** La misma zona del clima en Modo Calor. */
export const CLIMA_HOT: Theme = {
  atmosphere: { color: '#6b2c10', darkness: 0.1, weather: [{ kind: 'dust', rate: 14 }] },
  palette: {
    grass: '#c98f3f', blade: '#e0ac55', path: '#d9a561', pathDots: ['#c18c4b', '#ecc381'],
    plaza: '#cf8a4c', plazaTiles: ['#c47f43', '#dc9b5c'], seam: '#a9652f',
    void: '#3a1c14', mud: '#9a6a3c', water: '#2f8fa3', ripple: '#8fd8d4', shore: '#f0d59a', edge: '#ad7730',
    flowers: ['#ffe08a', '#e8574f'], leaf: ['#7d6a2c', '#9c8436', '#bfa349'], fireflies: 0,
  },
}

const { santuario } = THEMES
/** El Santuario cuando Vanesa llama al calor. */
export const SANTUARIO_HOT: Theme = {
  atmosphere: { ...santuario.atmosphere, color: '#2a1020', darkness: 0.5 },
  palette: {
    ...santuario.palette, grass: '#4b4a45', blade: '#77684b', edge: '#5b4c40', path: '#7d6470', pathDots: ['#6d5562', '#967a83'],
    plaza: '#876a72', plazaTiles: ['#7c6069', '#997a80'], seam: '#664d57', water: '#1c4f78', ripple: '#5b9cc0',
    leaf: ['#5a4a35', '#7f6a45', '#a88c58'],
  },
}
