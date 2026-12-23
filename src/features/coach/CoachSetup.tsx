import { Button } from '@/components/UI'
import { ToggleGroupItem } from '@/components/UI/ToggleGroup'
import { ENGINE_LEVELS, type LevelId } from '@/engine/levels'
import { LEVEL_TEXT } from '@/engine/levelText'
import Setting from '@/features/battle/Setting'
import { COACH_MESSAGES } from '@/features/coach/messages'
import { useMessages } from '@/i18n/locale'
import type { Color } from '@/utils/chess'

interface CoachSetupProps {
  color: Color
  onColor: (color: Color) => void
  levelId: LevelId
  onLevel: (level: LevelId) => void
  onStart: () => void
}

const KINGS: Record<Color, string> = { w: '♔', b: '♚' }

/**
 * Who plays what, before the first move. The defaults are ready to play: a
 * player who moves a piece on the board has started without reading any of it.
 */
export default function CoachSetup({ color, onColor, levelId, onLevel, onStart }: CoachSetupProps) {
  const t = useMessages(COACH_MESSAGES).setup
  const levels = useMessages(LEVEL_TEXT)

  return (
    <div className="flex flex-col gap-5">
      <Setting title={t.color} value={color} onChange={onColor} className="grid-cols-2">
        {(['w', 'b'] as const).map((side) => (
          <ToggleGroupItem key={side} value={side}>
            <span aria-hidden="true" className="mr-1.5 font-figurine text-[1.125rem] leading-none">
              {KINGS[side]}
            </span>
            {t.colors[side]}
          </ToggleGroupItem>
        ))}
      </Setting>
      <Setting
        title={t.level}
        value={String(levelId)}
        onChange={(next) => onLevel(Number(next) as LevelId)}
        className="grid-cols-2"
      >
        {ENGINE_LEVELS.map(({ id, elo }) => (
          <ToggleGroupItem key={id} value={String(id)}>
            <span className="block">{levels[id].label}</span>
            <span className="tabular-nums lining-nums opacity-80">~{elo} Elo</span>
          </ToggleGroupItem>
        ))}
      </Setting>
      <Button fullWidth onClick={onStart}>
        {t.start}
      </Button>
    </div>
  )
}
