import { describe, expect, it } from 'vitest'
import { NAV_ITEMS } from '@/components/Layout/navigation'
import { MODES } from '@/features/home/modes'
import { LEVEL_GLYPHS } from '@/engine/levelText'
import { ENDGAMES } from '@/features/puzzle/endgames'
import { BADGES } from '@/features/progression/badges'
import { AVATAR_GLYPHS } from '@/lib/supabase'
import { ACTIVITY_KINDS } from '@/store/useProgressionStore'
import { inFigurineFace } from '@/utils/notation'

/**
 * The interface carries no icon library: its pictograms are the figurines,
 * ★ and ✓, drawn from the one self-hosted face. A sign outside it — the
 * emoji the badges used to carry, a die, a menu glyph — is drawn by each
 * platform in its own style and colours, so every list of pictograms is held
 * to the face here.
 */
describe('pictograms', () => {
  const lists: Record<string, string[]> = {
    navigation: NAV_ITEMS.map((item) => item.glyph),
    modes: MODES.map((mode) => mode.glyph),
    badges: BADGES.map((badge) => badge.glyph),
    levels: Object.values(LEVEL_GLYPHS),
    endgames: ENDGAMES.map((endgame) => endgame.glyph),
    avatars: Object.values(AVATAR_GLYPHS),
  }

  it.each(Object.entries(lists))('draws every %s sign from the figurine face', (_, glyphs) => {
    for (const glyph of glyphs) expect(inFigurineFace(glyph), glyph).toBe(true)
  })

  // Chosen from side by side, so two of one sign would be told apart by their words alone.
  it.each(['levels', 'endgames'])('gives each of the %s a sign of its own', (name) => {
    const glyphs = lists[name]!
    expect(new Set(glyphs).size).toBe(glyphs.length)
  })

  // Within a mode, whose badges stand side by side: the face has fourteen signs,
  // fewer than there are badges.
  it.each(ACTIVITY_KINDS)('tells the %s badges apart by their signs', (mode) => {
    const glyphs = BADGES.filter((badge) => badge.mode === mode).map((badge) => badge.glyph)
    expect(glyphs.length).toBeGreaterThan(0)
    expect(new Set(glyphs).size).toBe(glyphs.length)
  })
})
