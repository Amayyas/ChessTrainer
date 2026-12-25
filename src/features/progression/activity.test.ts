import { describe, expect, it } from 'vitest'
import { ENGINE_LEVELS } from '@/engine/levels'
import { LEVEL_TEXT, levelLabelIn } from '@/engine/levelText'
import type { ChampionType } from '@/features/hunt/board'
import { CHAMPION_LABELS } from '@/features/hunt/championLabels'
import { sayActivity } from '@/features/progression/activity'
import { ACTIVITY_TEXT } from '@/features/progression/activityText'
import { frenchIn } from '@/test/frenchIn'

/**
 * Lines as the 2.7 store wrote them, copied from it by hand. They sit in synced
 * feeds and in localStorage, so they must still be read back however the
 * templates are written today.
 */
const STORED_BY_2_7: [stored: string, english: string][] = [
  ["Victoire contre l'IA (Grand Maître)", 'Win against the AI (Grandmaster)'],
  ["Nulle contre l'IA (Intermédiaire)", 'Draw against the AI (Intermediate)'],
  ["Défaite contre l'IA (Novice)", 'Loss to the AI (Novice)'],
  ['Puzzle résolu', 'Puzzle solved'],
  ['Puzzle résolu sans faute', 'Puzzle solved without a mistake'],
  ['Chasse terminée : 340 pts (Cavalier)', 'Hunt over: 340 pts (Knight)'],
  ['Partie analysée dans le Coach', 'Game reviewed in the Coach'],
]

/** The French detector, over a line rather than a page. */
function frenchInText(text: string): string[] {
  const line = document.createElement('p')
  line.textContent = text
  return frenchIn(line)
}

describe('sayActivity', () => {
  it.each(STORED_BY_2_7)('reads back %s', (stored, english) => {
    expect(sayActivity(stored, 'en')).toBe(english)
    expect(sayActivity(stored, 'fr')).toBe(stored)
  })

  it('writes today exactly what it reads, for every level, outcome and champion', () => {
    const fr = ACTIVITY_TEXT.fr
    const lines = [
      ...ENGINE_LEVELS.flatMap((level) =>
        (['win', 'draw', 'loss'] as const).map((outcome) => fr.battle[outcome](level.label)),
      ),
      ...(Object.keys(CHAMPION_LABELS) as ChampionType[]).map((piece) =>
        fr.hunt(120, CHAMPION_LABELS[piece]),
      ),
      fr.puzzle,
      fr.flawlessPuzzle,
      fr.rush(1),
      fr.rush(11),
      fr.endgame,
      fr.mistake,
      fr.challenge,
      fr.coach,
    ]
    for (const line of lines) {
      expect(sayActivity(line, 'fr')).toBe(line)
      const english = sayActivity(line, 'en')
      expect(english).not.toBe(line)
      expect(frenchInText(english)).toEqual([])
    }
  })

  it('counts the puzzles of a Rush run in either language', () => {
    expect(sayActivity('Rush terminé : 1 puzzle', 'en')).toBe('Rush over: 1 puzzle')
    expect(sayActivity('Rush terminé : 11 puzzles', 'en')).toBe('Rush over: 11 puzzles')
  })

  it('shows a line it does not know as it was stored', () => {
    expect(sayActivity('Chasse', 'en')).toBe('Chasse')
    expect(sayActivity("Victoire contre l'IA (Champion)", 'en')).toBe(
      'Win against the AI (Champion)',
    )
  })
})

describe('levelLabelIn', () => {
  it('says each stored level in either language', () => {
    for (const level of ENGINE_LEVELS) {
      expect(levelLabelIn(level.label, 'fr')).toBe(level.label)
      expect(levelLabelIn(level.label, 'en')).toBe(LEVEL_TEXT.en[level.id].label)
    }
  })
})
