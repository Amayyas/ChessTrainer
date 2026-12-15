import { defineMessages } from '@/i18n/locale'
import { MOVE_QUALITY, type MoveQuality } from '@/utils/evaluation'

interface GradeName {
  label: string
  /** Stored rather than derived, for the reason MOVE_QUALITY gives. */
  plural: string
}

/**
 * The grades' names, per language. The French is read from MOVE_QUALITY, where
 * docs/move-grading.md is checked against it; only the English is written here.
 */
export const GRADE_TEXT = defineMessages({
  fr: {
    names: Object.fromEntries(
      Object.entries(MOVE_QUALITY).map(([quality, { label, plural }]) => [
        quality,
        { label, plural },
      ]),
    ) as Record<MoveQuality, GradeName>,
    /** A grade counted, lowered as a fragment: French keeps the singular up to one. */
    counted: (count: number, name: GradeName) =>
      `${count} ${(count > 1 ? name.plural : name.label).toLowerCase()}`,
    key: 'Barème de notation des coups',
    legend: 'Que signifient les symboles ?',
  },
  en: {
    names: {
      best: { label: 'Best move', plural: 'Best moves' },
      excellent: { label: 'Excellent', plural: 'Excellent moves' },
      veryGood: { label: 'Very good', plural: 'Very good moves' },
      good: { label: 'Good move', plural: 'Good moves' },
      inaccuracy: { label: 'Inaccuracy', plural: 'Inaccuracies' },
      mistake: { label: 'Mistake', plural: 'Mistakes' },
      blunder: { label: 'Blunder', plural: 'Blunders' },
    },
    /** English keeps the singular for one alone: "0 mistakes", "1 mistake". */
    counted: (count: number, name: GradeName) =>
      `${count} ${(count === 1 ? name.label : name.plural).toLowerCase()}`,
    key: 'How moves are graded',
    legend: 'What do the signs mean?',
  },
})
