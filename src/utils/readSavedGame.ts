import { Chess } from 'chess.js'
import { ENGINE_LEVELS, type LevelId } from '@/engine/levels'
import { TIME_CONTROLS } from '@/hooks/useChessClock'
import type { SavedBattle, SavedCoachGame } from '@/store/savedGames'

type Fields = Record<string, unknown>
const fieldsOf = (value: unknown): Fields =>
  typeof value === 'object' && value !== null ? (value as Fields) : {}

/** The game a PGN holds, or null unless it has begun and can still be played. */
function unfinished(pgn: unknown): Chess | null {
  if (typeof pgn !== 'string') return null
  try {
    const chess = new Chess()
    chess.loadPgn(pgn)
    return chess.history().length > 0 && !chess.isGameOver() ? chess : null
  } catch {
    return null
  }
}

const levelOf = (id: unknown): LevelId | undefined =>
  ENGINE_LEVELS.find((level) => level.id === id)?.id

const isTime = (ms: unknown): ms is number => Number.isFinite(ms) && (ms as number) >= 0

/**
 * The battle kept on the device, or null when there is none. It may be a later
 * version's or edited by hand: one that does not hold together is dropped
 * rather than started.
 */
export function readSavedBattle(value: unknown): SavedBattle | null {
  const { config, pgn, whiteMs, blackMs } = fieldsOf(value)
  const { levelId, colorChoice, timeControlId, startFen, blindfold } = fieldsOf(config)
  const chess = unfinished(pgn)
  const level = levelOf(levelId)
  const control = TIME_CONTROLS.find(({ id }) => id === timeControlId)
  if (!chess || !level || !control || !isTime(whiteMs) || !isTime(blackMs)) return null
  if (colorChoice !== 'white' && colorChoice !== 'black') return null
  // A game taken up from a position is practice; one that starts elsewhere than
  // it says would be counted as the wrong kind.
  if (startFen !== undefined && startFen !== chess.history({ verbose: true })[0]!.before) {
    return null
  }
  return {
    config: {
      levelId: level,
      colorChoice,
      timeControlId: control.id,
      blindfold: blindfold === true,
      ...(startFen === undefined ? {} : { startFen: startFen as string }),
    },
    pgn: pgn as string,
    whiteMs,
    blackMs,
  }
}

/** The coach's game kept on the device, read as strictly as the battle. */
export function readSavedCoachGame(value: unknown): SavedCoachGame | null {
  const { levelId, color, pgn } = fieldsOf(value)
  const level = levelOf(levelId)
  if (!unfinished(pgn) || !level || (color !== 'w' && color !== 'b')) return null
  return { levelId: level, color, pgn: pgn as string }
}
