import {
  Bike, Cherry, CloudRain, Coffee, Droplets, Dumbbell, FlaskConical, Flame, Heart, Home, Mail, MessageCircle, Moon, Music,
  Palette, Sparkles, Star, Sun, ThermometerSun, Users, Wine,
} from 'lucide-react'
import type { FragmentIconName } from '../data/fragments'

const ICONS = {
  flask: FlaskConical, message: MessageCircle, music: Music, flame: Flame, bike: Bike, wine: Wine, users: Users, dumbbell: Dumbbell,
  rain: CloudRain, warmth: ThermometerSun, sun: Sun, drops: Droplets, cherry: Cherry, star: Star, sparkles: Sparkles, moon: Moon,
  mail: Mail, palette: Palette, home: Home, coffee: Coffee, heart: Heart,
} satisfies Record<FragmentIconName, typeof Heart>

export function FragmentIcon({ name, size }: { name: FragmentIconName; size: number }) {
  const Icon = ICONS[name]
  return <Icon aria-hidden="true" size={size} />
}
