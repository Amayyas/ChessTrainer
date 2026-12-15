import type { ComponentType } from 'react'
import { PageHeader } from '@/components/UI'
import { INLINE_LINK } from '@/components/UI/link'
import { Section, TranslationNotice } from '@/features/legal/shared'
import { useLocale, type Locale } from '@/i18n/locale'
import { brand } from '@/lib/design-tokens'

/**
 * Legal notice, which French law requires of any published website. The
 * publisher's own details cannot be read off the code, so they are marked for
 * filling in rather than invented.
 *
 * Each language has its own text, whole: legal prose cut into phrases would
 * lose its links and emphasis. The French one is the one that binds.
 */
export default function LegalPage() {
  const Body = BODY[useLocale()]
  return (
    <div className="mx-auto max-w-3xl">
      <Body />
    </div>
  )
}

function French() {
  return (
    <>
      <PageHeader title="Mentions légales" subtitle="Éditeur, hébergement et contact." />

      <Section title="Éditeur du site">
        <p>
          ChessTrainer AI est édité par <strong>Amayyas Aouadene</strong>.
        </p>
        <p>
          Statut : particulier, publiant à titre non professionnel
          <br />
          Contact :{' '}
          <a className={INLINE_LINK} href="mailto:contact@chesstrainer.fr">
            contact@chesstrainer.fr
          </a>
          <br />
          Directeur de la publication : Amayyas Aouadene
        </p>
      </Section>

      <Section title="Hébergement">
        <p>
          L'application est hébergée par <strong>Netlify, Inc.</strong>, San Francisco, Californie,
          États-Unis. Les comptes et les données de jeu sont hébergés par <strong>Supabase</strong>,
          dans l'Union européenne (Irlande).
        </p>
      </Section>

      <Section title="Propriété intellectuelle">
        <p>
          ChessTrainer AI est un logiciel libre, publié sous licence <strong>GNU AGPL v3</strong>.
          Son code source complet est disponible sur{' '}
          <a className={INLINE_LINK} href={brand.sourceUrl} target="_blank" rel="noreferrer">
            GitHub
          </a>
          . Si vous utilisez une version modifiée de cette application, son éditeur est tenu de vous
          en fournir également les sources.
        </p>
        <p>
          Le moteur d'analyse Stockfish est un logiciel libre distinct, distribué sous licence GPL
          v3&nbsp;; sa licence complète est fournie avec l'application.
        </p>
      </Section>

      <Section title="Nature du service">
        <p>
          ChessTrainer AI est un outil d'entraînement aux échecs proposé en l'état. Les analyses
          produites par le moteur sont indicatives et ne constituent pas un enseignement certifié.
        </p>
      </Section>
    </>
  )
}

function English() {
  return (
    <>
      <PageHeader title="Legal notice" subtitle="Publisher, hosting and contact." />
      <TranslationNotice />

      <Section title="Publisher">
        <p>
          ChessTrainer AI is published by <strong>Amayyas Aouadene</strong>.
        </p>
        <p>
          Status: private individual, publishing in a non-professional capacity
          <br />
          Contact:{' '}
          <a className={INLINE_LINK} href="mailto:contact@chesstrainer.fr">
            contact@chesstrainer.fr
          </a>
          <br />
          Director of publication: Amayyas Aouadene
        </p>
      </Section>

      <Section title="Hosting">
        <p>
          The app is hosted by <strong>Netlify, Inc.</strong>, San Francisco, California, United
          States. Accounts and game data are hosted by <strong>Supabase</strong>, in the European
          Union (Ireland).
        </p>
      </Section>

      <Section title="Intellectual property">
        <p>
          ChessTrainer AI is free software, released under the <strong>GNU AGPL v3</strong>. Its
          complete source code is available on{' '}
          <a className={INLINE_LINK} href={brand.sourceUrl} target="_blank" rel="noreferrer">
            GitHub
          </a>
          . If you use a modified version of this app, its publisher must provide you with its
          source code as well.
        </p>
        <p>
          The Stockfish analysis engine is separate free software, distributed under the GPL v3; its
          full license ships with the app.
        </p>
      </Section>

      <Section title="Nature of the service">
        <p>
          ChessTrainer AI is a chess training tool provided as is. The analyses the engine produces
          are for guidance only and do not constitute certified instruction.
        </p>
      </Section>
    </>
  )
}

const BODY: Record<Locale, ComponentType> = { fr: French, en: English }
