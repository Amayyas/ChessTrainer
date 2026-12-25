import type { ComponentType } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/UI'
import { INLINE_LINK } from '@/components/UI/link'
import { Section, TranslationNotice } from '@/features/legal/shared'
import { useLocale, type Locale } from '@/i18n/locale'
import { isMonitoringEnabled } from '@/lib/monitoring'
import { PATHS } from '@/routes'

/**
 * Privacy policy. Everything here is checked against what the app actually
 * stores rather than copied from a template: the tables in `supabase/migrations`
 * are the full extent of it, and the app carries no analytics or advertising of
 * any kind.
 *
 * Each language has its own text, whole, as on the legal notice. A change to
 * what the app stores is a change to both.
 */
export default function PrivacyPage() {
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
      <PageHeader
        title="Politique de confidentialité"
        subtitle="Ce que l'application enregistre, pourquoi, et comment tout effacer."
      />

      <Section title="En bref">
        <p>
          Vous pouvez utiliser les quatre modes de jeu <strong>sans créer de compte</strong>. Dans
          ce cas, votre progression reste dans votre navigateur et rien n'est envoyé.
        </p>
        <p>
          Un compte ne sert qu'à deux choses : retrouver votre progression sur vos autres appareils,
          et figurer au classement mondial. Il n'y a ni publicité, ni traceur, ni revente de
          données.
        </p>
      </Section>

      <Section title="Données enregistrées avec un compte">
        <p>
          <strong>Votre identité de joueur</strong> : adresse e-mail, pseudo, pièce d'avatar, photo
          de profil si vous en ajoutez une, et date d'inscription. Si vous passez par Google, votre
          adresse nous est transmise par Google au moment de la connexion.
        </p>
        <p>
          <strong>Votre jeu</strong> : scores de la Chasse aux Pièces (pièce, points, captures,
          date), points d'expérience, statistiques (parties jouées, gagnées, gagnées à l'aveugle et
          analysées, niveaux battus, précision moyenne, puzzles résolus, erreurs corrigées,
          captures, mats), historique de votre précision (date, niveau affronté, résultat), badges
          débloqués et série de puzzles.
        </p>
        <p>
          <strong>Vos exercices</strong> : les puzzles que vous avez déjà résolus, vos meilleurs
          Rush, vos finales maîtrisées, et vos erreurs à rejouer. Pour chaque erreur relevée par le
          Coach dans une partie terminée, l'application enregistre la position, le coup que vous
          aviez joué et la date. Vos parties entières ne sont pas enregistrées.
        </p>
        <p>
          <strong>Vos manches en cours</strong> : l'heure d'ouverture de chaque manche de Chasse est
          enregistrée. Elle sert uniquement à vérifier qu'un score soumis correspond à une partie
          réellement jouée.
        </p>
        <p>
          <strong>Votre journée et votre activité récente</strong> : l'avancement de vos challenges
          du jour, et la liste de vos douze dernières actions dans l'application (mode joué, points
          gagnés, date). Ces informations suivent votre compte afin que vous les retrouviez sur vos
          autres appareils.
        </p>
      </Section>

      <Section title="Votre photo de profil">
        <p>
          Elle est facultative. Votre navigateur la recadre et la réduit avant de l'envoyer : les
          informations que l'appareil photo y inscrit, dont le lieu de la prise de vue, ne quittent
          pas votre appareil.
        </p>
        <p>
          Avant d'être publiée, elle est analysée automatiquement par le service de modération d'
          <strong>OpenAI</strong>, aux États-Unis, qui la reçoit uniquement pour cette vérification.
          Selon ses conditions, OpenAI ne conserve pas ce qu'il analyse ainsi et ne s'en sert pas
          pour entraîner ses modèles. Une photo refusée n'est pas enregistrée. L'heure de chaque
          envoi est notée, afin de limiter le nombre d'essais.
        </p>
        <p>
          Une photo acceptée est publique, comme votre pseudo. Les autres joueurs peuvent la
          signaler : après plusieurs signalements, elle est masquée et conservée le temps d'une
          vérification par l'éditeur du site, puis rétablie ou supprimée — y compris si vous
          supprimez votre compte entre-temps. Vous pouvez la retirer à tout moment depuis vos
          réglages.
        </p>
      </Section>

      <Section title="Ce qui est visible par les autres">
        <p>
          Publics : votre <strong>pseudo</strong>, votre <strong>avatar</strong> ou votre{' '}
          <strong>photo</strong>, et vos <strong>scores</strong> au classement.
        </p>
        <p>
          Privés : votre <strong>adresse e-mail</strong> et l'ensemble de votre{' '}
          <strong>progression personnelle</strong>, badges et exercices compris. La base de données
          refuse leur lecture par quiconque d'autre que vous.
        </p>
      </Section>

      <Section title="Sans compte">
        <p>
          En mode invité, votre progression est conservée dans le stockage local de votre
          navigateur. Elle ne quitte pas votre appareil, et l'effacer suffit à la supprimer.
        </p>
        <p>
          Avec ou sans compte, une partie quittée avant la fin y est aussi gardée, sur cet appareil
          seulement, pour que vous puissiez la reprendre.
        </p>
        <p>
          Une fois connecté, l'application conserve aussi votre session dans ce même stockage local,
          afin de ne pas vous redemander votre mot de passe à chaque visite. L'application n'utilise
          aucun cookie.
        </p>
      </Section>

      <Section title="Import depuis Lichess">
        <p>
          Si vous importez une partie depuis Lichess, votre navigateur interroge directement{' '}
          <strong>lichess.org</strong> avec le pseudo que vous saisissez, pour lire les parties
          publiques de ce joueur. Lichess reçoit ce pseudo et, comme tout site que vous consultez,
          votre adresse IP.
        </p>
        <p>
          Rien n’est envoyé si vous n’utilisez pas l’import, et aucune donnée de votre compte
          ChessTrainer n’est transmise. La partie importée reste dans votre navigateur. Seules les
          erreurs que le Coach y relève peuvent rejoindre vos exercices : avec un compte, elles y
          sont enregistrées comme les autres.
        </p>
      </Section>

      <Section title="Pourquoi, et pendant combien de temps">
        <p>
          Ces données sont nécessaires au service que vous demandez en créant un compte : elles ne
          servent à rien d'autre. Aucune n'est transmise à un tiers à des fins commerciales.
        </p>
        <p>
          Elles sont conservées tant que votre compte existe. Elles sont hébergées par Supabase dans
          l'Union européenne (Irlande) et ne quittent pas ce territoire, à une exception près : la
          photo de profil, transmise à OpenAI le temps de son analyse.
        </p>
        <p>
          Les e-mails de votre compte, pour confirmer votre inscription ou choisir un nouveau mot de
          passe, sont envoyés par la messagerie d'<strong>OVHcloud</strong>, hébergée en France.
          OVHcloud reçoit pour cela votre adresse e-mail et le contenu du message, et rien d'autre
          de votre compte.
        </p>
        <p>
          L'éditeur du site fait des copies de sauvegarde de la base, pour la rétablir en cas de
          panne. Elles ne comprennent pas les photos. Chacune est gardée sur un ordinateur au disque
          chiffré, <strong>30 jours</strong> au plus, puis supprimée.
        </p>
      </Section>

      {/* Rendered only when reporting is actually configured, so this document
          can never claim a processor the deployed app does not use. */}
      {isMonitoringEnabled && (
        <Section title="Signalement des erreurs">
          <p>
            Quand l'application rencontre une erreur, un rapport technique est envoyé
            automatiquement à <strong>Sentry</strong>, qui héberge ces rapports dans l'Union
            européenne. Cela nous permet de corriger les pannes sans attendre qu'un joueur les
            signale.
          </p>
          <p>
            <strong>Ce que contient un rapport</strong> : le message d'erreur et sa trace technique,
            l'adresse de la page concernée, votre navigateur et votre système d'exploitation, ainsi
            que les dernières actions techniques qui ont précédé l'erreur — navigation, clics,
            requêtes envoyées.
          </p>
          <p>
            <strong>Ce qu'il ne contient pas</strong> : ni votre adresse IP, ni votre identifiant de
            compte, ni votre adresse e-mail, ni enregistrement de votre session. L'application ne
            mesure pas non plus votre audience ni vos performances&nbsp;: seules les erreurs sont
            transmises.
          </p>
        </Section>
      )}

      <Section title="Vos droits">
        <p>
          Vous pouvez <strong>supprimer votre compte à tout moment</strong> depuis vos{' '}
          <Link to={PATHS.fr.settings} className={INLINE_LINK}>
            réglages
          </Link>
          . La suppression est immédiate et définitive : elle efface le compte, les scores, la
          progression, les badges et la photo, sans étape intermédiaire ni délai de rétractation.
          Deux exceptions : une photo masquée après des signalements est conservée jusqu'à sa
          vérification, puis supprimée ; et votre compte reste dans les copies de sauvegarde déjà
          faites, jusqu'à leur suppression.
        </p>
        <p>
          Vous disposez également des droits d'accès, de rectification, de portabilité et
          d'opposition prévus par le RGPD. Pour les exercer, écrivez à{' '}
          <a className={INLINE_LINK} href="mailto:contact@chesstrainer.fr">
            contact@chesstrainer.fr
          </a>
          .
        </p>
        <p>
          Vous pouvez enfin introduire une réclamation auprès de la CNIL, l'autorité française de
          protection des données.
        </p>
      </Section>
    </>
  )
}

function English() {
  return (
    <>
      <PageHeader
        title="Privacy policy"
        subtitle="What the app records, why, and how to erase all of it."
      />
      <TranslationNotice />

      <Section title="In short">
        <p>
          You can use all four game modes <strong>without creating an account</strong>. In that
          case, your progress stays in your browser and nothing is sent anywhere.
        </p>
        <p>
          An account is used for two things only: finding your progress again on your other devices,
          and appearing on the worldwide leaderboard. There is no advertising, no tracking and no
          selling of data.
        </p>
      </Section>

      <Section title="Data recorded with an account">
        <p>
          <strong>Your player identity</strong>: email address, username, avatar piece, profile
          photo if you add one, and sign-up date. If you sign in with Google, Google passes your
          address to us when you sign in.
        </p>
        <p>
          <strong>Your play</strong>: Piece Hunt scores (piece, points, captures, date), experience
          points, statistics (games played, won, won blindfold and reviewed, levels beaten, average
          accuracy, puzzles solved, mistakes corrected, captures, checkmates), the history of your
          accuracy (date, level faced, result), unlocked badges and puzzle streak.
        </p>
        <p>
          <strong>Your exercises</strong>: the puzzles you have already solved, your best Rushes,
          the endgames you have mastered, and your mistakes to play again. For each mistake the
          Coach finds in a finished game, the app records the position, the move you played and the
          date. Your whole games are not recorded.
        </p>
        <p>
          <strong>Your rounds in progress</strong>: the time each Piece Hunt round starts is
          recorded. It is used only to check that a submitted score matches a game that was actually
          played.
        </p>
        <p>
          <strong>Your day and your recent activity</strong>: your progress on today’s challenges,
          and a list of your twelve most recent actions in the app (mode played, points earned,
          date). These follow your account so that you find them again on your other devices.
        </p>
      </Section>

      <Section title="Your profile photo">
        <p>
          It is optional. Your browser crops and shrinks it before sending it: the information a
          camera writes into a photo, including where it was taken, never leaves your device.
        </p>
        <p>
          Before it is published, it is checked automatically by the moderation service of{' '}
          <strong>OpenAI</strong>, in the United States, which receives it for that check only.
          Under its terms, OpenAI does not keep what it checks this way and does not use it to train
          its models. A rejected photo is not stored. The time of each upload is recorded, to limit
          the number of attempts.
        </p>
        <p>
          An accepted photo is public, like your username. Other players can report it: after
          several reports, it is hidden and kept while the site’s publisher reviews it, then
          restored or deleted — even if you delete your account in the meantime. You can remove it
          at any time from your settings.
        </p>
      </Section>

      <Section title="What others can see">
        <p>
          Public: your <strong>username</strong>, your <strong>avatar</strong> or your{' '}
          <strong>photo</strong>, and your <strong>scores</strong> on the leaderboard.
        </p>
        <p>
          Private: your <strong>email address</strong> and all of your{' '}
          <strong>personal progress</strong>, badges and exercises included. The database refuses to
          let anyone but you read them.
        </p>
      </Section>

      <Section title="Without an account">
        <p>
          As a guest, your progress is kept in your browser’s local storage. It never leaves your
          device, and clearing that storage is enough to delete it.
        </p>
        <p>
          With or without an account, a game left before its end is kept there too, on this device
          only, so that you can go on with it.
        </p>
        <p>
          Once you are signed in, the app also keeps your session in that same local storage, so it
          does not ask for your password on every visit. The app uses no cookies.
        </p>
      </Section>

      <Section title="Importing from Lichess">
        <p>
          If you import a game from Lichess, your browser queries <strong>lichess.org</strong>{' '}
          directly with the username you type, to read that player’s public games. Lichess receives
          that username and, like any site you visit, your IP address.
        </p>
        <p>
          Nothing is sent if you do not use the import, and no data from your ChessTrainer account
          is passed on. The imported game stays in your browser. Only the mistakes the Coach finds
          in it can join your exercises: with an account, they are recorded there like the others.
        </p>
      </Section>

      <Section title="Why, and for how long">
        <p>
          This data is necessary for the service you ask for by creating an account: it serves no
          other purpose. None of it is passed to a third party for commercial purposes.
        </p>
        <p>
          It is kept for as long as your account exists. It is hosted by Supabase in the European
          Union (Ireland) and does not leave it, with one exception: the profile photo, sent to
          OpenAI for the time it takes to check it.
        </p>
        <p>
          The emails about your account, to confirm your sign-up or choose a new password, are sent
          through the mail service of <strong>OVHcloud</strong>, hosted in France. For that,
          OVHcloud receives your email address and the content of the message, and nothing else from
          your account.
        </p>
        <p>
          The site’s publisher makes backup copies of the database, to restore it after a failure.
          They do not include the photos. Each one is kept on a computer with an encrypted disk, for{' '}
          <strong>30 days</strong> at most, then deleted.
        </p>
      </Section>

      {/* As in French: only when reporting is actually configured. */}
      {isMonitoringEnabled && (
        <Section title="Error reporting">
          <p>
            When the app runs into an error, a technical report is sent automatically to{' '}
            <strong>Sentry</strong>, which hosts these reports in the European Union. This lets us
            fix failures without waiting for a player to report them.
          </p>
          <p>
            <strong>What a report contains</strong>: the error message and its stack trace, the
            address of the page concerned, your browser and operating system, and the last technical
            actions that led up to the error — navigation, clicks, requests sent.
          </p>
          <p>
            <strong>What it does not contain</strong>: your IP address, your account ID, your email
            address, or any recording of your session. Nor does the app measure your audience or
            your performance: only errors are sent.
          </p>
        </Section>
      )}

      <Section title="Your rights">
        <p>
          You can <strong>delete your account at any time</strong> from your{' '}
          <Link to={PATHS.en.settings} className={INLINE_LINK}>
            settings
          </Link>
          . Deletion is immediate and permanent: it erases the account, the scores, the progress,
          the badges and the photo, with no intermediate step and no grace period. Two exceptions: a
          photo hidden after reports is kept until it has been reviewed, then deleted; and your
          account stays in the backup copies already made, until those are deleted.
        </p>
        <p>
          You also have the rights of access, rectification, portability and objection provided by
          the GDPR. To exercise them, write to{' '}
          <a className={INLINE_LINK} href="mailto:contact@chesstrainer.fr">
            contact@chesstrainer.fr
          </a>
          .
        </p>
        <p>
          Finally, you can lodge a complaint with the CNIL, the French data protection authority.
        </p>
      </Section>
    </>
  )
}

const BODY: Record<Locale, ComponentType> = { fr: French, en: English }
