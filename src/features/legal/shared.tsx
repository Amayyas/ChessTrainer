import type { ReactNode } from 'react'

/**
 * A titled block of legal prose, set as a column of text: each section opens
 * on a hairline, its title in the heading size, the prose in ink at reading
 * size, since this is the one page meant to be read through.
 */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-3 border-t border-ink/30 py-7 first-of-type:border-t-0 first-of-type:pt-0 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <h2 className="text-heading font-semibold">{title}</h2>
      <div className="flex max-w-3xl flex-col gap-3 text-pretty leading-relaxed">{children}</div>
    </section>
  )
}

/**
 * Opens every legal page that is not in French. The French text is the one
 * the publisher answers for; a translation says so before anything else.
 */
export function TranslationNotice() {
  return (
    <p className="mb-8 text-body text-ink-soft">
      This page is a translation, provided for convenience. Only the French version is legally
      binding.
    </p>
  )
}
