export const GAME_STATES = [
  'MENU', 'EXPLORING', 'DIALOGUE', 'PUZZLE', 'COMBAT', 'RHYTHM', 'ENDING',
] as const
export type GameState = (typeof GAME_STATES)[number]

export interface Vec2 { x: number; y: number }
export interface Rect extends Vec2 { w: number; h: number }
export interface Size { w: number; h: number }
