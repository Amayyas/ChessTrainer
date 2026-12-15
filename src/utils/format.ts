import { LANGUAGE_TAG, type Locale } from '@/i18n/locale'

/**
 * Numbers and dates as the reader's language sets them. In French: a decimal
 * comma (+1,3, not +1.3), a no-break space before the percent sign (91 %,
 * which never wraps away from its number). In both, a true minus sign (−0,4)
 * rather than the hyphen a keyboard types, as print does.
 *
 * The locale is a required argument everywhere, so a page cannot forget it and
 * silently print French figures in an English sentence.
 */

const MINUS = '−'

const cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>()

/** One formatter per locale and options, built on first use. */
function cached<F extends Intl.NumberFormat | Intl.DateTimeFormat>(
  kind: 'number' | 'date',
  locale: Locale,
  options: object,
  build: (tag: string) => F,
): F {
  const key = `${kind}|${locale}|${JSON.stringify(options)}`
  let formatter = cache.get(key) as F | undefined
  if (!formatter) {
    formatter = build(LANGUAGE_TAG[locale])
    cache.set(key, formatter)
  }
  return formatter
}

function numbers(locale: Locale, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  return cached('number', locale, options, (tag) => new Intl.NumberFormat(tag, options))
}

const ONE_DECIMAL = { minimumFractionDigits: 1, maximumFractionDigits: 1 }
const WHOLE = { maximumFractionDigits: 0 }
const WHOLE_PERCENT = { style: 'percent', maximumFractionDigits: 0 } as const

/**
 * A signed value to one decimal: `+1,3`, `−0,4`. A value that rounds to zero
 * is `0,0`, with no sign, rather than the `−0,0` a tiny negative would give.
 *
 * The magnitude is rounded, then signed: Math.round takes a half towards +∞,
 * so rounding the signed value printed +0,25 as `+0,3` and −0,25 as `−0,2`, two
 * evaluations of the same size read as different ones.
 */
export function formatSigned(value: number, locale: Locale): string {
  const format = numbers(locale, ONE_DECIMAL)
  const magnitude = Math.round(Math.abs(value) * 10) / 10
  if (magnitude === 0) return format.format(0)
  return `${value > 0 ? '+' : MINUS}${format.format(magnitude)}`
}

/** A signed whole number: `+3`, `−3`, and `0` with no sign. */
export function formatSignedWhole(value: number, locale: Locale): string {
  const format = numbers(locale, WHOLE)
  const magnitude = Math.round(Math.abs(value))
  if (magnitude === 0) return format.format(0)
  return `${value > 0 ? '+' : MINUS}${format.format(magnitude)}`
}

/** A value to one decimal, as given: `9,5`. Rounding is the caller's choice. */
export function formatDecimal(value: number, locale: Locale): string {
  return numbers(locale, ONE_DECIMAL).format(value)
}

/** A whole percentage, from 0–100: `91 %`. */
export function formatPercent(value: number, locale: Locale): string {
  return numbers(locale, WHOLE_PERCENT).format(value / 100)
}

/**
 * A date in the reader's language. Without options, the short numeric form
 * `toLocaleDateString` gives: 15/12/2026 in French, 12/15/2026 in English.
 */
export function formatDate(
  date: Date | number | string,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = {},
): string {
  const format = cached('date', locale, options, (tag) => new Intl.DateTimeFormat(tag, options))
  return format.format(new Date(date))
}
