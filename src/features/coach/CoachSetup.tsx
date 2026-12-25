import { Button } from '@/components/UI'
import { ToggleGroupItem } from '@/components/UI/ToggleGroup'
import { ENGINE_LEVELS, type LevelId } from '@/engine/levels'
import { LEVEL_GLYPHS, LEVEL_TEXT } from '@/engine/levelText'
import Seal from '@/components/UI/Seal'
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
    <div className="flex flex-col gap-[22px]">
      <Setting isStacked title={t.color} value={color} onChange={onColor} className="grid-cols-2">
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
        isStacked
        variant="seals"
        title={t.level}
        value={String(levelId)}
        onChange={(next) => onLevel(Number(next) as LevelId)}
        className="grid-cols-2 gap-x-2.5 gap-y-4 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-2 xl:grid-cols-3"
      >
        {ENGINE_LEVELS.map(({ id, elo }) => (
          <ToggleGroupItem
            key={id}
            value={String(id)}
            className="items-center gap-2 data-[state=on]:font-semibold"
          >
            <Seal tone="choice" size="sm">
              {LEVEL_GLYPHS[id]}
            </Seal>
            <span className="min-w-0">
              <span className="block">{levels[id].label}</span>
              <span className="tabular-nums lining-nums opacity-80">~{elo} Elo</span>
            </span>
          </ToggleGroupItem>
        ))}
      </Setting>
      <Button fullWidth onClick={onStart}>
        {t.start}
      </Button>
    </div>
  )
}
