import type { ReactNode } from 'react'
import { Box } from '@/components/UI'
import Seal from '@/components/UI/Seal'

/** The panel's boxed aside: the side the player has, as a seal, and what is asked of it. */
export default function SideBox({ side, children }: { side: 'w' | 'b'; children: ReactNode }) {
  return (
    <Box className="flex items-center gap-4 px-5 py-4">
      <Seal tone={side === 'w' ? 'plain' : 'ink'}>{side === 'w' ? '♔' : '♚'}</Seal>
      <div className="min-w-0">{children}</div>
    </Box>
  )
}
