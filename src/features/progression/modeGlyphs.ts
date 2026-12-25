import type { ActivityKind } from '@/store/useProgressionStore'

/** Each mode's figurine, on the dashboard's feed and on the profile. */
export const MODE_GLYPHS: Record<ActivityKind, string> = {
  battle: '♜',
  puzzle: '♝',
  hunt: '♟',
  coach: '♞',
}
