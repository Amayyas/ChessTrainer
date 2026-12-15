import { useRef, useState } from 'react'
import { Button } from '@/components/UI'
import { PROFILE_MESSAGES } from '@/features/profile/messages'
import { useMessages } from '@/i18n/locale'
import { PHOTO_MESSAGES, toSquareJpeg, type PhotoFailure } from '@/lib/photo'
import { useAuthStore } from '@/store/useAuthStore'

// What became of the last action, kept as what happened: it is said in the reader's language.
type Note =
  { tone: 'done'; done: 'published' | 'removed' } | { tone: 'problem'; failure: PhotoFailure }

/**
 * Choosing a photo from the device, or removing it. The photo is squared and
 * re-encoded here, then checked by the server before it is published; until
 * the answer comes back, the player is told it is being checked rather than
 * shown a spinner with no explanation.
 */
export default function PhotoPicker({ photoPath }: { photoPath: string | null }) {
  const t = useMessages(PROFILE_MESSAGES).photo
  const failures = useMessages(PHOTO_MESSAGES)
  const setPhoto = useAuthStore((state) => state.setPhoto)
  const removePhoto = useAuthStore((state) => state.removePhoto)
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<'sending' | 'removing' | null>(null)
  const [note, setNote] = useState<Note | null>(null)

  const send = async (file: File) => {
    setBusy('sending')
    setNote(null)
    let jpeg: Blob
    try {
      jpeg = await toSquareJpeg(file)
    } catch {
      setNote({ tone: 'problem', failure: 'unreadable' })
      setBusy(null)
      return
    }
    const problem = await setPhoto(jpeg)
    setNote(problem ? { tone: 'problem', failure: problem } : { tone: 'done', done: 'published' })
    setBusy(null)
  }

  const remove = async () => {
    setBusy('removing')
    setNote(null)
    const problem = await removePhoto()
    setNote(problem ? { tone: 'problem', failure: problem } : { tone: 'done', done: 'removed' })
    setBusy(null)
  }

  return (
    <div>
      <p className="mb-1.5 text-caption font-semibold">{t.label}</p>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="photo-input"
        onChange={(event) => {
          const file = event.target.files?.[0]
          // Cleared so choosing the same file again, after a refusal, fires.
          event.target.value = ''
          if (file) void send(file)
        }}
      />
      <div className="flex flex-wrap gap-2.5">
        <Button
          variant="secondary"
          size="sm"
          disabled={busy !== null}
          isLoading={busy === 'sending'}
          onClick={() => input.current?.click()}
        >
          {photoPath ? t.change : t.choose}
        </Button>
        {photoPath && (
          <Button
            variant="quiet"
            size="sm"
            disabled={busy !== null}
            isLoading={busy === 'removing'}
            onClick={() => void remove()}
          >
            {t.remove}
          </Button>
        )}
      </div>
      {busy === 'sending' ? (
        <p className="mt-1.5 text-caption italic text-ink-soft">{t.checking}</p>
      ) : note?.tone === 'problem' ? (
        <p role="alert" className="mt-1.5 text-caption font-semibold text-rubric">
          {failures[note.failure]}
        </p>
      ) : note?.tone === 'done' ? (
        <p role="status" className="mt-1.5 text-caption italic">
          {t[note.done]}
        </p>
      ) : (
        <p className="mt-1.5 text-caption italic text-ink-soft">{t.note}</p>
      )}
    </div>
  )
}
