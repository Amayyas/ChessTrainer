import { ENGINE_LEVELS } from '@/engine/levels'
import type { RouteKey } from '@/routes'

/**
 * The four game modes, in the order they are offered.
 *
 * Shared by the dashboard and the public landing so the two never drift: a mode
 * renamed or a badge changed in one place changes in both.
 */
export type ModeId = 'coach' | 'battle' | 'puzzle' | 'hunt'

/**
 * The French title, description and badge are the canonical copy: the social
 * image script reads the titles from this file. What the player reads, in either
 * language, comes from HOME_MESSAGES, whose French is derived from here.
 */
export interface ModeCard {
  id: ModeId
  /** The page it opens, at its address in the language being read. */
  route: RouteKey
  glyph: string
  title: string
  description: string
  badge: string
}

/**
 * Read from the ladder rather than written out. The battle card said "cinq
 * niveaux, de 800 à 2200 Elo" for two releases after the ladder had grown to six
 * levels with measured figures: copy that restates data drifts from it silently.
 */
export const BATTLE_FLOOR = ENGINE_LEVELS[0]!.elo
export const BATTLE_CEILING = ENGINE_LEVELS[ENGINE_LEVELS.length - 1]!.elo

export const MODES: ModeCard[] = [
  {
    id: 'coach',
    route: 'coach',
    glyph: '♞',
    title: 'Coach IA',
    description:
      'Jouez contre un adversaire à votre niveau : le coach commente chacun de vos coups et vous arrête sur vos erreurs.',
    badge: 'Apprentissage',
  },
  {
    id: 'battle',
    route: 'battle',
    glyph: '♜',
    title: 'Affrontement',
    description: `Défiez l'IA sur ${ENGINE_LEVELS.length} niveaux, de ${BATTLE_FLOOR} à ${BATTLE_CEILING} Elo.`,
    badge: `${ENGINE_LEVELS.length} niveaux`,
  },
  {
    id: 'puzzle',
    route: 'puzzle',
    glyph: '♝',
    title: 'Puzzles',
    description:
      'Résolvez des positions tactiques classées par thème, ou enchaînez-les contre la montre.',
    badge: 'Tactique',
  },
  {
    id: 'hunt',
    route: 'hunt',
    glyph: '♟',
    title: 'Chasse aux Pièces',
    description: 'Capturez un maximum de pièces en 60 secondes.',
    badge: 'Arcade',
  },
]
