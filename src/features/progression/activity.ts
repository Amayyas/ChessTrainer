import { levelLabelIn } from '@/engine/levelText'
import type { ChampionType } from '@/features/hunt/board'
import { CHAMPION_LABELS } from '@/features/hunt/championLabels'
import { HUNT_MESSAGES } from '@/features/hunt/messages'
import type { BattleOutcome } from '@/features/battle/useBattleGame'
import { ACTIVITY_TEXT } from '@/features/progression/activityText'
import type { Locale } from '@/i18n/locale'

// The French lines, matched as the store has always written them (activityText.ts).
const BATTLE = /^(Victoire|Nulle|Défaite) contre l'IA \((.+)\)$/
const OUTCOMES: Record<string, BattleOutcome> = { Victoire: 'win', Nulle: 'draw', Défaite: 'loss' }
const HUNT = /^Chasse terminée : (\d+) pts \((.+)\)$/
const RUSH = /^Rush terminé : (\d+) puzzles?$/
const CHAMPIONS = Object.keys(CHAMPION_LABELS) as ChampionType[]

/** A stored activity line, said in `locale`. A line it does not recognise is shown as stored. */
export function sayActivity(stored: string, locale: Locale): string {
  const fr = ACTIVITY_TEXT.fr
  const t = ACTIVITY_TEXT[locale]

  const battle = BATTLE.exec(stored)
  if (battle) return t.battle[OUTCOMES[battle[1]!]!](levelLabelIn(battle[2]!, locale))

  const hunt = HUNT.exec(stored)
  if (hunt) {
    const champion = CHAMPIONS.find((piece) => CHAMPION_LABELS[piece] === hunt[2])
    return t.hunt(
      Number(hunt[1]),
      champion ? HUNT_MESSAGES[locale].champions[champion].name : hunt[2]!,
    )
  }

  const rush = RUSH.exec(stored)
  if (rush) return t.rush(Number(rush[1]))

  if (stored === fr.flawlessPuzzle) return t.flawlessPuzzle
  if (stored === fr.endgame) return t.endgame
  if (stored === fr.mistake) return t.mistake
  if (stored === fr.challenge) return t.challenge
  if (stored === fr.puzzle) return t.puzzle
  if (stored === fr.coach) return t.coach
  return stored
}
