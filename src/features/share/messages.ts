import { defineMessages } from '@/i18n/locale'
import { brand } from '@/lib/design-tokens'

/** The share button, and the words printed on the diagram it makes, in each language. */
export const SHARE_MESSAGES = defineMessages({
  fr: {
    button: 'Partager le diagramme',
    working: 'Création de l’image…',
    said: {
      shared: 'Diagramme partagé.',
      downloaded: 'Image du diagramme enregistrée.',
      failed: 'L’image n’a pas pu être créée.',
    },
    fileName: 'diagramme-chesstrainer.png',
    shareText: `Un diagramme de ${brand.name} — ${brand.domain}`,
    diagram: 'Diagramme',
    toMove: { w: 'Les Blancs jouent.', b: 'Les Noirs jouent.' },
    /** Before the move that led there: "Après 5.♘g5." */
    after: 'Après',
  },
  en: {
    button: 'Share the diagram',
    working: 'Creating the image…',
    said: {
      shared: 'Diagram shared.',
      downloaded: 'Diagram image saved.',
      failed: 'The image could not be created.',
    },
    fileName: 'chesstrainer-diagram.png',
    shareText: `A ${brand.name} diagram — ${brand.domain}`,
    diagram: 'Diagram',
    toMove: { w: 'White to move.', b: 'Black to move.' },
    after: 'After',
  },
})
