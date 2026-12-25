import { ENGINE_LEVELS, type LevelId } from '@/engine/levels'
import { defineMessages, type Locale } from '@/i18n/locale'

interface LevelText {
  label: string
  description: string
}

/** The levels as pieces, from the pawn to the king: each stands for more than the last. */
export const LEVEL_GLYPHS: Record<LevelId, string> = {
  1: '♟',
  2: '♞',
  3: '♝',
  4: '♜',
  5: '♛',
  6: '♚',
}

/**
 * Each level's name and what it plays like, per language. The French is read
 * from ENGINE_LEVELS rather than written again: the calibration script and the
 * activity feed know a level by that name, so it stays where they find it.
 */
export const LEVEL_TEXT = defineMessages({
  fr: Object.fromEntries(
    ENGINE_LEVELS.map(({ id, label, description }) => [id, { label, description }]),
  ) as Record<LevelId, LevelText>,
  en: {
    1: {
      label: 'Novice',
      description: 'Plays somewhat at random: often leaves pieces hanging and misses mates.',
    },
    2: {
      label: 'Beginner',
      description: 'Takes what it is given, but still loses pieces and falls into traps.',
    },
    3: {
      label: 'Intermediate',
      description: 'Guards its pieces and sees short tactics, but plays without a plan.',
    },
    4: {
      label: 'Advanced',
      description: 'Plays cleanly and punishes mistakes, but sometimes misses a long combination.',
    },
    5: {
      label: 'Master',
      description: 'Calculates far ahead and rarely errs: it takes a very good game to beat it.',
    },
    6: {
      label: 'Grandmaster',
      description: 'Almost never errs: the slightest inaccuracy on your part is punished.',
    },
  },
})

/**
 * A level as the progression stores it — its French name, written by every
 * client since the first release — said in `locale`. A name no level carries
 * any more is shown as it was stored.
 */
export function levelLabelIn(stored: string, locale: Locale): string {
  const level = ENGINE_LEVELS.find((candidate) => candidate.label === stored)
  return level ? LEVEL_TEXT[locale][level.id].label : stored
}
