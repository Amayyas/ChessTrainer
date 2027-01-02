import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { earnedBadgeIds, gamesAnalysed, type BadgeSource } from '@/features/progression/badges'
import type { Scoreboard } from '@/features/hunt/scoring'
import type { ChampionType } from '@/features/hunt/board'
import { CHAMPION_LABELS } from '@/features/hunt/championLabels'
import { ACTIVITY_TEXT } from '@/features/progression/activityText'
import {
  appendEntry,
  mergeHistories,
  type AccuracyEntry,
} from '@/features/progression/accuracyHistory'
import {
  challengeProgress,
  countersForToday,
  emptyCounters,
  mergeCounters,
  type DailyCounters,
} from '@/features/progression/challenges'
import { XP_REWARDS, huntXp, rushXp } from '@/features/progression/levels'
import { mergeMistakes, reviewMistake } from '@/features/puzzle/mistakes'
import {
  EMPTY_PROGRESS,
  markMastered,
  mergeRushRuns,
  mergeSeenPuzzleIds,
  recordRushRun,
  type PuzzleProgress,
  type RushRun,
} from '@/features/puzzle/progress'
import { getLevel, type LevelId } from '@/engine/levels'

/**
 * The runtime list is the source of truth and the type follows it, as the hunt
 * champions already do. Declared the other way round, a new kind would compile
 * everywhere while the guard that reads rows back silently dropped it.
 */
export const ACTIVITY_KINDS = ['battle', 'puzzle', 'hunt', 'coach'] as const
export type ActivityKind = (typeof ACTIVITY_KINDS)[number]

export interface Activity {
  id: string
  kind: ActivityKind
  /** The French sentence, as every client stores it; said in the reader's language when shown. */
  label: string
  xp: number
  at: string
}

export interface ProgressionStats {
  gamesPlayed: number
  gamesWon: number
  /**
   * Mean accuracy over reviewed battle games, 0–100, or null before any.
   *
   * Renamed from averageAccuracy on purpose. That field measured something else
   * — both colours of any coach game, recorded off a partial analysis — and rows
   * already hold those values. A new name lets them be ignored rather than read
   * as if they meant this.
   */
  battleAccuracy: number | null
  battleAccuracySamples: number
  puzzlesSolved: number
  flawlessPuzzles: number
  bestHuntScore: number
  huntCaptures: number
  checkmatesDelivered: number
  /** Daily puzzle streak mirrored from the puzzle mode. */
  bestPuzzleStreak: number
  /** Finished games the coach has reviewed whole, whichever mode they came from. */
  gamesAnalysed: number
  /** Reviews of the player's own mistakes got right. */
  mistakesSolved: number
  blindfoldWins: number
  /** The levels beaten at least once, each once. */
  levelsBeaten: LevelId[]
}

export const EMPTY_STATS: ProgressionStats = {
  gamesPlayed: 0,
  gamesWon: 0,
  battleAccuracy: null,
  battleAccuracySamples: 0,
  puzzlesSolved: 0,
  flawlessPuzzles: 0,
  bestHuntScore: 0,
  huntCaptures: 0,
  checkmatesDelivered: 0,
  bestPuzzleStreak: 0,
  gamesAnalysed: 0,
  mistakesSolved: 0,
  blindfoldWins: 0,
  levelsBeaten: [],
}

/** How many recent activities the dashboard keeps. */
export const ACTIVITY_LIMIT = 12

/**
 * Two views of the same feed, reconciled.
 *
 * Entries carry their own identity, so the same event seen from two devices is
 * one line rather than two. Replacing outright would drop whatever was earned
 * while the server copy was in flight — the same loss the accuracy history had.
 */
export function mergeActivities(
  local: readonly Activity[],
  server: readonly Activity[],
): Activity[] {
  // Keyed on more than the id: entries written before ids became collision-proof
  // combined a millisecond with a per-process counter, so two devices could mint
  // the same one. Two genuinely different events would then be merged into one.
  const seen = new Map<string, Activity>()
  for (const entry of [...local, ...server]) {
    const key = `${entry.id}|${entry.at}|${entry.kind}|${entry.label}`
    if (!seen.has(key)) seen.set(key, entry)
  }
  return [...seen.values()]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, ACTIVITY_LIMIT)
}

export interface BattleOutcomeInput {
  outcome: 'win' | 'loss' | 'draw'
  byCheckmate: boolean
  levelId: LevelId
  /** Played with the board hidden. A glance at it is part of that mode. */
  blindfold?: boolean
}

/**
 * The part of the progression that follows a signed-in account across devices.
 * The daily counters reset each day and the
 * activity feed and pending-badge animations are local, so none of them belong
 * to the synced snapshot.
 */
export interface ProgressionSnapshot {
  xp: number
  stats: ProgressionStats
  unlockedBadges: string[]
  /** Best rounds per champion, shown on the Piece Hunt picker and results. */
  huntScores: Scoreboard
  /** Daily puzzle streak and totals. */
  puzzleProgress: PuzzleProgress
  /** One entry per reviewed battle, newest first. */
  accuracyHistory: AccuracyEntry[]
  /** The day's challenge counters. */
  daily: DailyCounters
  /** The recent activity feed, newest first. */
  activities: Activity[]
}

export interface ProgressionState {
  xp: number
  stats: ProgressionStats
  daily: DailyCounters
  /** One entry per reviewed battle, newest first. Synced with the account. */
  accuracyHistory: AccuracyEntry[]
  activities: Activity[]
  unlockedBadges: string[]
  /** Badges unlocked but not yet shown to the player. */
  pendingBadges: string[]
  /**
   * Both of these used to sit in their own localStorage keys, which tied them
   * to the browser rather than to the player: on a shared device one player
   * saw another's records. They live here so they follow the account, and are
   * cleared by the same ownership rules as the rest.
   */
  huntScores: Scoreboard
  puzzleProgress: PuzzleProgress
  /**
   * Whose progression this device currently holds: an account id, or null for
   * a guest. Without it the store cannot tell its own data from the leftovers
   * of whoever used the browser before.
   */
  ownerId: string | null
  /**
   * The syncFingerprint of the copy the account's server row last matched, as
   * far as this device knows, or null when it has never synced one.
   *
   * Persisted, because the question it answers comes up on the next page load:
   * is the row still what this device saved? If it is, and the store differs
   * from it, the difference is progress this device made and never sent — the
   * tab closed inside the write debounce, a write was rejected, the player was
   * offline — and the sync pushes it rather than reading the row over it.
   * Reset with everything else on a change of owner, so it never vouches for
   * another account's row.
   */
  syncedFingerprint: string | null

  recordBattle: (input: BattleOutcomeInput) => void
  recordPuzzle: (input: { flawless: boolean; streak: number }) => void
  /** Ranks a finished Rush run and pays it; one that solved nothing leaves no trace. */
  recordRush: (run: RushRun) => void
  /** Marks an endgame mastered, and pays it the first time only. */
  recordEndgame: (id: string) => void
  /** Reschedules a mistake due for review, and pays it when it was got right. */
  recordMistakeReview: (input: { id: string; solved: boolean; day: string }) => void
  recordHunt: (input: { score: number; captures: number; champion: ChampionType }) => void
  recordCoachAnalysis: (input: {
    battleAccuracy: number | null
    /** Present only for a battle handed over for review. */
    battle?: Omit<AccuracyEntry, 'accuracy'>
  }) => void
  unlockBadges: (ids: string[]) => void
  acknowledgeBadges: () => void
  /**
   * Replaces the synced fields with the account's server copy. `hasUnsent` says
   * whether this device may hold something the server has never had.
   */
  hydrate: (snapshot: ProgressionSnapshot, hasUnsent?: boolean) => void
  setHuntScores: (update: (board: Scoreboard) => Scoreboard) => void
  setPuzzleProgress: (update: (progress: PuzzleProgress) => PuzzleProgress) => void
  /** Records the fingerprint of the copy the server now holds. */
  markSynced: (fingerprint: string) => void
  /** Points the store at an account, or at the guest with null. */
  adoptOwner: (ownerId: string | null) => void
  reset: () => void
}

/**
 * Removes the pre-account storage keys. Their contents are dropped rather than
 * adopted, so nothing of unknown provenance is carried into an account.
 */
function dropLegacyKeys() {
  try {
    window.localStorage.removeItem('chesstrainer.hunt.scores')
    window.localStorage.removeItem('chesstrainer.puzzle.progress')
  } catch {
    // Storage unavailable: the keys are inert anyway, nothing reads them now.
  }
}

/** Every progression field at its starting value, ownership aside. */
function blankProgress() {
  return {
    xp: 0,
    stats: EMPTY_STATS,
    daily: emptyCounters(),
    accuracyHistory: [],
    activities: [] as Activity[],
    unlockedBadges: [] as string[],
    pendingBadges: [] as string[],
    huntScores: {} as Scoreboard,
    puzzleProgress: EMPTY_PROGRESS,
    syncedFingerprint: null as string | null,
  }
}

/**
 * What `source` earns beyond the badges already held. Every action that moves
 * what a badge reads goes through here, so none can move without its badges
 * being reconsidered.
 */
function grantBadges(
  state: Pick<ProgressionState, 'unlockedBadges' | 'pendingBadges'>,
  source: BadgeSource,
): Partial<ProgressionState> {
  const fresh = earnedBadgeIds(source).filter((id) => !state.unlockedBadges.includes(id))
  if (fresh.length === 0) return {}
  return {
    unlockedBadges: [...state.unlockedBadges, ...fresh],
    pendingBadges: [...state.pendingBadges, ...fresh],
  }
}

let activitySeq = 0
/**
 * Unique across devices, not merely within this tab.
 *
 * The old form combined the millisecond with a counter that restarts in every
 * process, so two devices could mint the same id — and the feed, which merges by
 * id, would then discard one of two genuinely different events. randomUUID is
 * available wherever this app runs; the counter form remains as a fallback and
 * is still fine for telling apart entries made in one session.
 */
function activityId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  activitySeq += 1
  return `${Date.now().toString(36)}-${activitySeq}`
}

/** Where the browser keeps it, for every tab. */
export const PROGRESSION_KEY = 'chesstrainer.progression'

/**
 * Global progression. This is the first genuinely global,
 * persistent state in the app — XP is fed by all four modes and read by the
 * dashboard — which is what Zustand is listed for in the stack.
 *
 * Persistence is local; for a signed-in account the synced fields are mirrored
 * to Supabase by useProgressionSync, so progression follows the player across
 * devices.
 */
export const useProgressionStore = create<ProgressionState>()(
  persist(
    (set, get) => {
      const award = (
        xp: number,
        activity: Omit<Activity, 'id' | 'xp' | 'at'>,
        updateStats: (stats: ProgressionStats) => ProgressionStats = (stats) => stats,
        updateDaily: (counters: DailyCounters) => DailyCounters = (counters) => counters,
      ) =>
        set((state) => {
          const stats = updateStats(state.stats)
          // A new calendar day wipes the counters the challenges read.
          const base = countersForToday(state.daily)
          const daily = updateDaily(base)
          // A challenge is paid by the action that completes it. Counters only
          // rise within a day, so it cannot be completed, or paid, twice.
          const done = (counters: DailyCounters) =>
            challengeProgress(counters).filter((row) => row.isComplete).length
          const challengesDone = done(daily) - done(base)
          const at = new Date().toISOString()

          return {
            xp: state.xp + xp + challengesDone * XP_REWARDS.challengeDone,
            stats,
            daily,
            activities: [
              ...Array.from({ length: challengesDone }, () => ({
                kind: activity.kind,
                label: ACTIVITY_TEXT.fr.challenge,
                id: activityId(),
                xp: XP_REWARDS.challengeDone,
                at,
              })),
              { ...activity, id: activityId(), xp, at },
              ...state.activities,
            ].slice(0, ACTIVITY_LIMIT),
            ...grantBadges(state, { ...state, stats }),
          }
        })

      return {
        ...blankProgress(),
        ownerId: null,

        recordBattle: ({ outcome, byCheckmate, levelId, blindfold }) => {
          // The feed stores the French sentence, as every client before it
          // did and as the synced rows already hold; it is said in the
          // reader's language when shown. So the level is named in French
          // here, whatever language the game was played in.
          const levelLabel = getLevel(levelId).label
          const xp =
            outcome === 'win'
              ? XP_REWARDS.battleWin[levelId]
              : outcome === 'draw'
                ? XP_REWARDS.battleDraw
                : XP_REWARDS.battleLoss
          const label = ACTIVITY_TEXT.fr.battle[outcome](levelLabel)

          award(
            xp,
            { kind: 'battle', label },
            (stats) => ({
              ...stats,
              gamesPlayed: stats.gamesPlayed + 1,
              gamesWon: stats.gamesWon + (outcome === 'win' ? 1 : 0),
              checkmatesDelivered:
                stats.checkmatesDelivered + (outcome === 'win' && byCheckmate ? 1 : 0),
              blindfoldWins: stats.blindfoldWins + (outcome === 'win' && blindfold ? 1 : 0),
              levelsBeaten:
                outcome === 'win' && !stats.levelsBeaten.includes(levelId)
                  ? [...stats.levelsBeaten, levelId]
                  : stats.levelsBeaten,
            }),
            (counters) => ({
              ...counters,
              battleWins: counters.battleWins + (outcome === 'win' ? 1 : 0),
            }),
          )
        },

        recordPuzzle: ({ flawless, streak }) => {
          const xp = XP_REWARDS.puzzleSolved + (flawless ? XP_REWARDS.puzzleFlawless : 0)
          award(
            xp,
            {
              kind: 'puzzle',
              label: flawless ? ACTIVITY_TEXT.fr.flawlessPuzzle : ACTIVITY_TEXT.fr.puzzle,
            },
            (stats) => ({
              ...stats,
              puzzlesSolved: stats.puzzlesSolved + 1,
              flawlessPuzzles: stats.flawlessPuzzles + (flawless ? 1 : 0),
              bestPuzzleStreak: Math.max(stats.bestPuzzleStreak, streak),
            }),
            (counters) => ({ ...counters, puzzlesSolved: counters.puzzlesSolved + 1 }),
          )
        },

        recordRush: (run) => {
          if (run.score <= 0) return
          get().setPuzzleProgress((progress) => ({
            ...progress,
            rushRuns: recordRushRun(progress.rushRuns, run),
          }))
          award(rushXp(run.score), { kind: 'puzzle', label: ACTIVITY_TEXT.fr.rush(run.score) })
        },

        recordEndgame: (id) => {
          if (get().puzzleProgress.endgamesMastered.includes(id)) return
          get().setPuzzleProgress((progress) => ({
            ...progress,
            endgamesMastered: markMastered(progress.endgamesMastered, id),
          }))
          award(XP_REWARDS.endgameMastered, { kind: 'puzzle', label: ACTIVITY_TEXT.fr.endgame })
        },

        recordMistakeReview: ({ id, solved, day }) => {
          // The page can still show a mistake another device has just reviewed,
          // or one of an account since signed out: neither is to be paid here.
          const { mistakes } = get().puzzleProgress
          if (!mistakes.some((mistake) => mistake.id === id && mistake.due <= day)) return
          get().setPuzzleProgress((progress) => ({
            ...progress,
            mistakes: reviewMistake(progress.mistakes, id, solved, day),
          }))
          if (solved) {
            award(
              XP_REWARDS.mistakeSolved,
              { kind: 'puzzle', label: ACTIVITY_TEXT.fr.mistake },
              (stats) => ({ ...stats, mistakesSolved: stats.mistakesSolved + 1 }),
            )
          }
        },

        recordHunt: ({ score, captures, champion }) => {
          award(
            huntXp(score),
            { kind: 'hunt', label: ACTIVITY_TEXT.fr.hunt(score, CHAMPION_LABELS[champion]) },
            (stats) => ({
              ...stats,
              bestHuntScore: Math.max(stats.bestHuntScore, score),
              huntCaptures: stats.huntCaptures + captures,
            }),
            (counters) => ({
              ...counters,
              huntScore: Math.max(counters.huntScore, score),
              huntCaptures: counters.huntCaptures + captures,
            }),
          )
        },

        recordCoachAnalysis: ({ battleAccuracy, battle }) => {
          award(
            XP_REWARDS.coachGameAnalysed,
            { kind: 'coach', label: ACTIVITY_TEXT.fr.coach },
            (previousStats) => {
              const stats = { ...previousStats, gamesAnalysed: gamesAnalysed(previousStats) + 1 }
              // Only a reviewed battle carries an accuracy. A game played in the
              // coach itself passes null and moves no statistic: moves can
              // be taken back there and hints asked for, on the coach's advice.
              // The metadata is required too, and by the same test the history
              // below uses. Moving the mean without adding the entry would put
              // two figures on the profile that disagree with each other, and
              // no way to tell which of them is wrong.
              if (battleAccuracy === null || !battle) return stats
              // Running mean, so one weak game does not erase the history.
              const samples = stats.battleAccuracySamples + 1
              const previous = stats.battleAccuracy ?? battleAccuracy
              return {
                ...stats,
                battleAccuracySamples: samples,
                battleAccuracy: Math.round(previous + (battleAccuracy - previous) / samples),
              }
            },
            (counters) => ({ ...counters, coachAnalyses: counters.coachAnalyses + 1 }),
          )

          // Kept apart from the running mean above: the mean answers "how well
          // do I play", the history answers "am I getting better", and only the
          // second of those can be acted on.
          if (battleAccuracy !== null && battle) {
            set((state) => ({
              accuracyHistory: appendEntry(state.accuracyHistory, {
                accuracy: battleAccuracy,
                ...battle,
              }),
            }))
          }
        },

        unlockBadges: (ids) =>
          set((state) => {
            const fresh = ids.filter((id) => !state.unlockedBadges.includes(id))
            if (fresh.length === 0) return state
            return {
              unlockedBadges: [...state.unlockedBadges, ...fresh],
              pendingBadges: [...state.pendingBadges, ...fresh],
            }
          }),

        acknowledgeBadges: () => set({ pendingBadges: [] }),

        setHuntScores: (update) =>
          set((state) => {
            const huntScores = update(state.huntScores)
            return { huntScores, ...grantBadges(state, { ...state, huntScores }) }
          }),

        setPuzzleProgress: (update) =>
          set((state) => {
            const puzzleProgress = update(state.puzzleProgress)
            // Mirrored here and not only when a puzzle pays: one solved again in
            // a recycled series extends the streak without paying.
            const stats = {
              ...state.stats,
              bestPuzzleStreak: Math.max(state.stats.bestPuzzleStreak, puzzleProgress.bestStreak),
            }
            return {
              puzzleProgress,
              stats,
              ...grantBadges(state, { ...state, stats, puzzleProgress }),
            }
          }),

        hydrate: (
          {
            xp,
            stats,
            unlockedBadges,
            huntScores,
            puzzleProgress,
            accuracyHistory,
            daily,
            activities,
          },
          hasUnsent = true,
        ) =>
          // The server copy replaces the synced fields outright, rather than
          // being summed in, so signing in on a second device shows the account
          // as it is and never double counts. Badges arriving this way are
          // already known to the player, so they skip the pending queue.
          set({
            xp,
            stats: {
              ...EMPTY_STATS,
              ...stats,
              // A level beaten on either side stays beaten, as an endgame does.
              levelsBeaten: [...new Set([...stats.levelsBeaten, ...get().stats.levelsBeaten])],
            },
            unlockedBadges,
            // Nor is one announced that the account does not hold.
            pendingBadges: get().pendingBadges.filter((id) => unlockedBadges.includes(id)),
            huntScores,
            puzzleProgress: {
              ...EMPTY_PROGRESS,
              ...puzzleProgress,
              // The streak and totals above take the server copy, but the
              // solved-id list is a log — union it, or a guest's solves are
              // dropped on sign-in and one device clobbers the other's.
              seenPuzzleIds: mergeSeenPuzzleIds(
                get().puzzleProgress.seenPuzzleIds,
                puzzleProgress.seenPuzzleIds,
              ),
              // The Rush ranking is a log of runs too: a guest's runs, or one
              // ended while the pull was in flight, must survive it.
              rushRuns: mergeRushRuns(get().puzzleProgress.rushRuns, puzzleProgress.rushRuns),
              // An endgame mastered on either side stays mastered.
              endgamesMastered: [
                ...new Set([
                  ...puzzleProgress.endgamesMastered,
                  ...get().puzzleProgress.endgamesMastered,
                ]),
              ],
              // A mistake collected on either side is kept, at the schedule
              // reviewed further along. But one is taken off the list once
              // learnt, which a merge cannot see: with nothing new here, one the
              // server no longer has was learnt on another device.
              mistakes: hasUnsent
                ? mergeMistakes(get().puzzleProgress.mistakes, puzzleProgress.mistakes)
                : puzzleProgress.mistakes,
            },
            // Merged, not replaced. The fields above are totals, where the
            // server copy must win or a second device would double count.
            // This one is a log: a game reviewed while the pull was in flight
            // would be dropped here, and the pull then marks the server copy
            // as synchronised — so it would never be sent at all.
            accuracyHistory: mergeHistories(get().accuracyHistory, accuracyHistory),
            // Counters are not a log, and they are not a total either. Taking
            // the server copy outright loses an increment made here before the
            // pull landed — a same-device loss, not the cross-device race this
            // row already accepts. Each counter only ever rises within a day,
            // so the higher of the two is never behind either side and never
            // double counts. Simultaneous play still under-counts, which is
            // the trade-off already made everywhere in this row.
            daily: mergeCounters(get().daily, daily),
            // The feed is a log, and merges like one.
            activities: mergeActivities(get().activities, activities),
          }),

        markSynced: (fingerprint) => set({ syncedFingerprint: fingerprint }),

        adoptOwner: (ownerId) =>
          set((state) => {
            // Same identity as before: keep everything, this is a reload or a
            // second visit by the same player.
            if (state.ownerId === ownerId) return state

            // Guest progress being taken over by the account signing in. It is
            // this player's own work, so it is kept and seeded to the account.
            if (state.ownerId === null && ownerId !== null) return { ownerId }

            // Anything else — another account signing in, or signing out — is a
            // change of person. Their XP, badges and feed are not the newcomer's
            // to see, still less to write into their row, so start from nothing.
            return { ...blankProgress(), ownerId }
          }),

        reset: () => set({ ...blankProgress(), ownerId: null }),
      }
    },
    {
      name: PROGRESSION_KEY,
      version: 8,
      migrate: (stored, version) => {
        let persisted = stored
        // Version 7 and older lack some of the counters, and one plus undefined
        // is not a number. They also hold every badge ever earned as still to
        // be announced, since nothing announced them: all at once, months late.
        // Done first, so every branch below starts from a record put right.
        if (version < 8) {
          const record = persisted as Partial<ProgressionState> | undefined
          persisted = {
            ...record,
            stats: { ...EMPTY_STATS, ...record?.stats },
            pendingBadges: [],
          }
        }
        // Records written before progression had an owner carry no way of
        // telling one player's work from another's. Zustand merges them over
        // the initial state, which would leave the previous account's XP and
        // badges sitting there as if they were a guest's — visible to the next
        // person, and seeded into the next account that has no row yet. There
        // is nothing to disambiguate them with, so the safe reading is to drop
        // them: a signed-in player gets theirs back from the server on the next
        // pull, and only an unclaimed guest total is lost, once.
        // Before the branches: a version-0 record can sit alongside the old
        // keys too, and returning early would have left them behind for good.
        if (version < 2) dropLegacyKeys()

        if (version < 1) return { ...blankProgress(), ownerId: null }
        // Version 1 kept the hunt board and the puzzle streak in localStorage
        // keys of their own, which were never tied to an account: whatever sits
        // there could belong to anyone who used this browser. Adopting it would
        // reintroduce the very leak this ownership work removes, so those keys
        // are discarded and the records start from nothing.
        if (version < 2) {
          const record = persisted as Record<string, unknown>
          return { ...record, huntScores: {}, puzzleProgress: EMPTY_PROGRESS }
        }
        // Version 2 had no record of which puzzles had been solved, so the
        // daily series could repeat them. Seed the new fields; the streak and
        // totals they sit beside are kept.
        if (version < 3) {
          const record = persisted as Record<string, unknown>
          const puzzle = record.puzzleProgress
          return {
            ...record,
            puzzleProgress: {
              ...EMPTY_PROGRESS,
              ...(typeof puzzle === 'object' && puzzle ? puzzle : {}),
              seenPuzzleIds: [],
              dailySeries: null,
            },
          }
        }
        // Version 3 had no Puzzle Rush ranking. Seed it empty; everything else
        // in the puzzle progress is kept as it was.
        if (version < 4) {
          const record = persisted as Record<string, unknown>
          const puzzle = record.puzzleProgress
          return {
            ...record,
            puzzleProgress: {
              ...EMPTY_PROGRESS,
              ...(typeof puzzle === 'object' && puzzle ? puzzle : {}),
              rushRuns: [],
            },
          }
        }
        // Version 4 had no record of the endgames mastered. Seed it empty.
        if (version < 5) {
          const record = persisted as Record<string, unknown>
          const puzzle = record.puzzleProgress
          return {
            ...record,
            puzzleProgress: {
              ...EMPTY_PROGRESS,
              ...(typeof puzzle === 'object' && puzzle ? puzzle : {}),
              endgamesMastered: [],
            },
          }
        }
        // Version 5 kept no mistake puzzles. Seed the list empty.
        if (version < 6) {
          const record = persisted as Record<string, unknown>
          const puzzle = record.puzzleProgress
          return {
            ...record,
            puzzleProgress: {
              ...EMPTY_PROGRESS,
              ...(typeof puzzle === 'object' && puzzle ? puzzle : {}),
              mistakes: [],
            },
          }
        }
        // Version 6 and older never knew which copy the server held. Neither
        // does any branch above: each leaves syncedFingerprint null or absent,
        // and Zustand merges an absent field from the initial null. Such a
        // device reads its row over its store once more, as it always did, and
        // tracks the copy from then on.
        return persisted
      },
    },
  ),
)
