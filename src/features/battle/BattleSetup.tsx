import { useState } from 'react'
import { ENGINE_LEVELS, type LevelId } from '@/engine/levels'
import { TIME_CONTROLS, type TimeControlId } from '@/hooks/useChessClock'
import { Button } from '@/components/UI'
import Alert from '@/components/UI/Alert'
import Notation from '@/components/UI/Notation'
import { ToggleGroupItem } from '@/components/UI/ToggleGroup'
import type { Resume } from '@/features/battle/resume'
import Seal from '@/components/UI/Seal'
import Setting from '@/features/battle/Setting'
import { moveNumberIn } from '@/utils/notation'
import type { BattleConfig, ColorChoice } from '@/features/battle/useBattleGame'
import { LEVEL_GLYPHS, LEVEL_TEXT } from '@/engine/levelText'
import { BATTLE_MESSAGES } from '@/features/battle/messages'
import { useMessages } from '@/i18n/locale'
import type { SavedBattle } from '@/store/savedGames'

interface BattleSetupProps {
  onStart: (config: BattleConfig) => void
  /** Engine still loading: the game cannot start yet. */
  disabled?: boolean
  /**
   * The engine could not be loaded. The start button becomes a retry, since a
   * game cannot start without it and "loading" would no longer be true.
   */
  engineFailed?: boolean
  onRetry?: () => void
  /** The settings of a game left before its end, to go on with. */
  saved?: SavedBattle['config']
  onContinue?: () => void
  /** A position taken up from the coach, to play from instead of the opening one. */
  resume?: Resume | null
  /** Drops the resume, for a game from the opening position. */
  onDropResume?: () => void
}

/**
 * The kings stand for the two colours. Random has no figure: the die it used
 * to carry is no chess sign, and the figurine face does not hold one.
 */
const COLOR_CHOICES: { value: ColorChoice; glyph?: string }[] = [
  { value: 'white', glyph: '♔' },
  { value: 'black', glyph: '♚' },
  { value: 'random' },
]

/**
 * Pre-game settings: level, colour and time control.
 *
 * With a resume, the game starts from the position before the mistake, and the
 * colour is not a choice: the player takes again the side that went wrong. The
 * level starts on the one the game was played at, when it is known.
 */
export default function BattleSetup({
  onStart,
  disabled = false,
  saved,
  onContinue,
  resume = null,
  onDropResume,
  engineFailed = false,
  onRetry,
}: BattleSetupProps) {
  const [levelId, setLevelId] = useState<LevelId>(resume?.levelId ?? 3)
  const [colorChoice, setColorChoice] = useState<ColorChoice>('white')
  const [timeControlId, setTimeControlId] = useState<TimeControlId>('unlimited')
  const [board, setBoard] = useState<'visible' | 'blind'>('visible')
  const t = useMessages(BATTLE_MESSAGES)
  const levels = useMessages(LEVEL_TEXT)

  const start = () =>
    onStart(
      resume
        ? {
            levelId,
            colorChoice: resume.color === 'w' ? 'white' : 'black',
            timeControlId,
            startFen: resume.fen,
            blindfold: board === 'blind',
          }
        : { levelId, colorChoice, timeControlId, blindfold: board === 'blind' },
    )

  return (
    // The header has just ruled the page off: the first setting needs no rule of its own.
    <div className="flex flex-col [&>div:first-child]:border-t-0 [&>div:first-child]:pt-0">
      {saved && (
        <section
          aria-labelledby="t-saved"
          className="mb-6 border border-ink bg-paper-bright px-5 py-4"
        >
          <h2 id="t-saved" className="mb-1 text-kicker font-semibold uppercase">
            {t.savedHeading}
          </h2>
          <p className="text-body">
            {t.savedGame(
              t.levelName(saved.levelId, levels[saved.levelId].label),
              saved.colorChoice,
              saved.timeControlId === 'unlimited' ? null : t.timeControls[saved.timeControlId],
            )}
          </p>
          <p className="mt-1 text-caption italic text-ink-soft">{t.savedNote}</p>
          <Button
            size="sm"
            className="mt-2.5"
            disabled={disabled || engineFailed}
            onClick={onContinue}
          >
            {t.continueGame}
          </Button>
        </section>
      )}

      {resume && (
        <section
          aria-labelledby="t-resume"
          className="mb-6 border border-ink bg-paper-bright px-5 py-4"
        >
          <h2 id="t-resume" className="mb-1 text-kicker font-semibold uppercase">
            {t.resumeHeading}
          </h2>
          <p className="text-body">
            {t.resumeBefore(moveNumberIn(resume.fen))}
            <Notation san={resume.san} />
            {t.resumeAfter(resume.color)}
          </p>
          <p className="mt-1 text-caption italic text-ink-soft">{t.resumePractice}</p>
          <Button variant="quiet" size="sm" className="mt-1.5" onClick={onDropResume}>
            {t.fromStart}
          </Button>
        </section>
      )}

      <Setting
        title={t.levelHeading}
        value={String(levelId)}
        onChange={(next) => setLevelId(Number(next) as LevelId)}
        variant="seals"
        className="sm:grid-cols-2 xl:grid-cols-3"
      >
        {ENGINE_LEVELS.map((level) => (
          <ToggleGroupItem key={level.id} value={String(level.id)}>
            <Seal tone="choice">{LEVEL_GLYPHS[level.id]}</Seal>
            <span>
              <span className="block text-body font-semibold leading-snug">
                {t.levelName(level.id, levels[level.id].label)}
              </span>
              <span className="block text-caption text-ink-soft">
                <span className="font-semibold tabular-nums lining-nums">~{level.elo} Elo</span> ·{' '}
                {levels[level.id].description}
              </span>
            </span>
          </ToggleGroupItem>
        ))}
      </Setting>

      {!resume && (
        <Setting
          title={t.colorHeading}
          value={colorChoice}
          onChange={setColorChoice}
          className="grid-cols-3 lg:max-w-[40rem]"
        >
          {COLOR_CHOICES.map((choice) => (
            <ToggleGroupItem key={choice.value} value={choice.value}>
              {choice.glyph && (
                <span
                  aria-hidden="true"
                  className="mr-1.5 font-figurine text-[1.125rem] leading-none"
                >
                  {choice.glyph}
                </span>
              )}
              {t.colors[choice.value]}
            </ToggleGroupItem>
          ))}
        </Setting>
      )}

      <Setting
        title={t.timeControlHeading}
        value={timeControlId}
        onChange={setTimeControlId}
        className="grid-cols-2 lg:grid-cols-4"
      >
        {TIME_CONTROLS.map((control) => (
          <ToggleGroupItem key={control.id} value={control.id}>
            {t.timeControls[control.id]}
          </ToggleGroupItem>
        ))}
      </Setting>

      <div>
        <Setting
          title={t.boardHeading}
          value={board}
          onChange={setBoard}
          className="grid-cols-2 lg:max-w-[26.5rem]"
        >
          <ToggleGroupItem value="visible">{t.boardVisible}</ToggleGroupItem>
          <ToggleGroupItem value="blind">{t.boardBlind}</ToggleGroupItem>
        </Setting>
        {board === 'blind' && (
          <p className="-mt-3 mb-6 text-caption italic text-ink-soft lg:ml-[12rem]">
            {t.blindNote}
          </p>
        )}
      </div>

      {engineFailed ? (
        <div className="mt-2 flex max-w-xl flex-col items-start gap-4 lg:ml-[12rem]">
          <Alert>{t.engineFailed}</Alert>
          <Button size="lg" className="max-sm:w-full" onClick={onRetry}>
            {t.retry}
          </Button>
        </div>
      ) : (
        <Button
          size="lg"
          className="mt-2 max-sm:w-full sm:self-start lg:ml-[12rem]"
          disabled={disabled}
          onClick={start}
        >
          {disabled ? t.loadingEngine : resume ? t.resumeGame : t.startGame}
        </Button>
      )}
    </div>
  )
}
