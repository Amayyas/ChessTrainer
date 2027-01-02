import { defineMessages } from '@/i18n/locale'

/**
 * What a username may be, as the client sees it. The database is the
 * authority — `is_valid_username()` and the unique index on `username_key()`
 * in supabase/migrations — and supabase/tests/rls.test.ts checks that it
 * accepts every letter listed here, so the two cannot drift apart unnoticed.
 */
export const USERNAME_MIN_LENGTH = 3
export const USERNAME_MAX_LENGTH = 24

/** Accented letters with a single unaccented base, both cases. */
export const USERNAME_ACCENTED_LETTERS = 'àáâãäåçèéêëìíîïñòóôõöùúûüýÿÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜÝŸ'

const ALLOWED = new RegExp(`^[A-Za-z0-9_${USERNAME_ACCENTED_LETTERS}-]*$`)

/**
 * The form a typed name is stored in. Composed (NFC) because a keyboard may
 * produce "é" as "e" plus a combining accent, which is not in the character
 * set; trimmed because a trailing space is never meant.
 */
export function normalizeUsername(raw: string): string {
  return raw.normalize('NFC').trim()
}

/** Whether this is the name handle_new_user() gives an account that sent none. */
export function isPlaceholderUsername({ id, username }: { id: string; username: string }): boolean {
  return username === `joueur${id.slice(0, 6)}`
}

/** Why a name cannot be used. */
export type UsernameProblem = 'tooShort' | 'tooLong' | 'format' | 'taken'

/** Each problem in the player's words, in each language; `format` doubles as the field's hint. */
export const USERNAME_TEXT = defineMessages({
  fr: {
    tooShort: `Au moins ${USERNAME_MIN_LENGTH} caractères.`,
    tooLong: `${USERNAME_MAX_LENGTH} caractères au maximum.`,
    format: 'Lettres, chiffres, _ et - uniquement, sans espace.',
    taken: 'Ce pseudo est déjà pris.',
  } as Record<UsernameProblem, string>,
  en: {
    tooShort: `At least ${USERNAME_MIN_LENGTH} characters.`,
    tooLong: `${USERNAME_MAX_LENGTH} characters at most.`,
    format: 'Letters, digits, _ and - only, no spaces.',
    taken: 'That username is already taken.',
  },
})

/** What is wrong with a name as typed, or null when it can be asked about. */
export function usernameProblem(name: string): UsernameProblem | null {
  if (name.length < USERNAME_MIN_LENGTH) return 'tooShort'
  if (name.length > USERNAME_MAX_LENGTH) return 'tooLong'
  if (!ALLOWED.test(name)) return 'format'
  return null
}

export type UsernameStatus = 'invalid' | 'taken' | 'available'
