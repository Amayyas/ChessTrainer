# Architecture

Class diagrams of ChessTrainer AI, derived from the source: the engine layer, the
game modes, the global state and the data model.

> **Read this first.** ChessTrainer is written in functional TypeScript, not in an
> object-oriented style: the codebase holds **exactly one domain class**,
> `StockfishEngine`, beside a small error class and the two error boundaries,
> which React can only write as classes. Everything else is built from _interfaces_ (type contracts),
> React _hooks_ (functions that own state and expose an API) and Zustand
> _stores_.
>
> These diagrams reflect that reality through UML stereotypes rather than
> inventing classes the code does not have. A hook plays the part of a factory:
> it owns the state and exposes operations, exactly as an instance would.

| Stereotype        | Meaning                         |
| ----------------- | ------------------------------- |
| `<<class>>`       | A real TypeScript class         |
| `<<interface>>`   | A type contract                 |
| `<<hook>>`        | A React factory that owns state |
| `<<store>>`       | Global state held in Zustand    |
| `<<pure module>>` | A module of pure functions      |

---

## 1. Engine layer

`StockfishEngine` wraps the Web Worker and its lifecycle. It is deliberately the
only class in the project: it is the only place that owns a long-lived resource
to create, drive and destroy. Parsing the protocol stays in a module of pure
functions, which is what makes it testable without ever starting the engine.

```mermaid
classDiagram
    direction LR

    class StockfishEngine {
        <<class>>
        -Worker worker
        -Set listeners
        -Promise readyPromise
        -Promise queue
        -string scriptUrl
        +init() Promise
        +analyze(fen, depth) Promise~Analysis~
        +configureLevel(level) Promise
        +dispose() void
        -applyLevel() void
        -boot(generation) Promise
        -ensureWorker() Worker
        -recycleWorker() void
        -send(command) void
    }

    class Worker {
        <<browser>>
        +postMessage(cmd)
        +onmessage
    }

    class uci {
        <<pure module>>
        +parseInfo(line) UciInfo
        +parseBestMove(line) string
        +parseUciMove(uci) MoveParts
    }

    class UciInfo {
        <<interface>>
        +number depth
        +number scoreCp
        +number scoreMate
        +number multipv
        +string[] pv
    }

    class Analysis {
        <<interface>>
        +string bestMove
        +number scoreCp
        +number scoreMate
        +number depth
        +string[] pv
        +Candidate[] candidates
    }

    class EngineLevel {
        <<interface>>
        +LevelId id
        +string label
        +number elo
        +string description
        +number|null uciElo
        +Weakening|null weakening
        +number depth
        +number minDelayMs
        +number maxDelayMs
    }

    class weakening {
        <<pure module>>
        +pickCandidate(candidates, temperature) Candidate
    }

    class useStockfish {
        <<hook>>
        +boolean isReady
        +boolean hasFailed
        +boolean isAnalyzing
        +retry() void
        +analyze(fen, depth) Promise~Analysis~
        +configureLevel(level) Promise
    }

    class useOpponent {
        <<hook>>
        +boolean isReady
        +boolean hasFailed
        +boolean isThinking
        +boolean isStalled
        +retry() void
        +reset() void
    }

    useOpponent *-- useStockfish : searches at the level's depth
    useOpponent ..> weakening : draws the move below the engine's floor
    useStockfish *-- StockfishEngine : owns and disposes
    StockfishEngine o-- Worker : creates on demand, once the wasm is downloaded
    StockfishEngine ..> uci : delegates parsing
    uci ..> UciInfo : produces
    StockfishEngine ..> Analysis : produces
    StockfishEngine ..> EngineLevel : applies calibration
```

The class holds almost no decision logic: the reasoning lives in `uci` and
`weakening`, pure and tested on their own. `useOpponent` is the engine as a player,
shared by the battle and the coach: it waits a human-looking moment, plays, and
gives up out loud after `MAX_ENGINE_FAILURES` searches without a move.

---

## 2. Game modes

Each mode is a hook composed of smaller pieces; what the modes do, and their rules,
is in [modes](modes.md). `useBattleGame` is the most telling one: it aggregates a
chess game, a clock and the engine. Note that the
Piece Hunt uses **neither chess.js nor the engine** — its board has no king and
its rules are not those of chess, hence a dedicated movement module.

```mermaid
classDiagram
    direction TB

    class UseChessGame {
        <<interface>>
        +string fen
        +Color turn
        +Move[] history
        +string[] sanHistory
        +GameStatus status
        +Square checkSquare
        +string pgn
        +move(from, to, promotion) Move
        +getLegalTargets(square) Square[]
        +isPromotion(from, to) boolean
        +undo() void
        +reset(fen) void
        +loadPgn(pgn) boolean
    }

    class UseChessClock {
        <<interface>>
        +boolean enabled
        +number whiteMs
        +number blackMs
        +Color active
        +Color flagged
        +start(color, times) void
        +stop() void
        +press(mover) void
        +expired(mover) boolean
        +times() ClockTimes
        +reset() void
    }

    class UseBattleGame {
        <<hook>>
        +BattlePhase phase
        +EngineLevel level
        +Color playerColor
        +boolean isThinking
        +boolean isEngineStalled
        +BattleResult result
        +start(config) void
        +continueGame(saved) void
        +playerMove(from, to, promo) boolean
        +resign() void
        +backToSetup() void
    }

    class useOpponent {
        <<hook>>
        +boolean isReady
        +boolean isThinking
        +boolean isStalled
        +retry() void
        +reset() void
    }

    class CoachPageState {
        <<hook>>
        +CoachMode mode
        +Color playerColor
        +LevelId levelId
        +Comment comment
        +boolean isHolding
        +boolean inReplay
        +OpeningReading opening
        +Resume resumeFromMistake
        +play(from, to, promo) boolean
        +takeBack() void
        +playOn() void
    }

    class openings {
        <<pure module>>
        +readOpening(moves) OpeningReading
    }

    class collectMistakes {
        <<pure module>>
        +collectMistakes(moves, qualities, ...) MistakePuzzle[]
    }

    class commentary {
        <<pure module>>
        +commentOn(move, quality, analysisAt, previous) Comment
    }

    class CoachAnalysis {
        <<hook>>
        +WhiteEval currentEval
        +string bestMoveUci
        +MoveQuality[] qualities
        +GameSummary summary
        +analysisAt(fen) PositionInsight
        +hasGivenUpOn(move) boolean
    }

    class PuzzleRunner {
        <<hook>>
        +string fen
        +MoveFeedback feedback
        +number errors
        +number hintLevel
        +boolean isSolved
        +attempt(from, to, promo) boolean
        +revealHint() void
    }

    class PuzzleSession {
        <<hook>>
        +Puzzle puzzle
        +number index
        +boolean isSessionOver
        +next() void
        +restart() void
    }

    class PracticeSession {
        <<hook>>
        +Puzzle puzzle
        +Difficulty difficulty
        +next() void
    }

    class RushSession {
        <<hook>>
        +RushPhase phase
        +number solved
        +number strikes
        +number remainingMs
        +start() void
    }

    class EndgameSession {
        <<hook>>
        +EndgameStatus status
        +Verdict verdict
        +playerMove(from, to, promo) boolean
        +restart() void
    }

    class MistakeSession {
        <<hook>>
        +MistakeStatus status
        +string answer
        +attempt(from, to, promo) boolean
    }

    class HuntGame {
        <<hook>>
        +HuntPhase phase
        +ChampionType champion
        +string championSquare
        +EnemyBoard enemies
        +number timeLeftMs
        +number lives
        +number score
        +number captures
        +number combo
        +string[] threats
        +start(champion) void
        +moveTo(square) boolean
    }

    class board {
        <<pure module>>
        +attackedSquares(piece, from, occupied) string[]
        +championMoves(champion, from, enemies) string[]
        +chooseEnemyMove(from, enemies, champion) string
        +spawnSquareFor(piece, enemies, champion) string
        +respawnSquare(enemies, champion) string
    }

    class chessjs {
        <<library>>
        +move()
        +moves()
        +isCheckmate()
    }

    class useStockfish {
        <<hook>>
        +boolean isReady
        +boolean hasFailed
        +retry() void
        +analyze(fen, depth) Promise~Analysis~
    }

    UseChessGame ..> chessjs : delegates the rules
    UseBattleGame *-- UseChessGame : composes
    UseBattleGame *-- UseChessClock : composes
    UseBattleGame *-- useOpponent : composes
    useOpponent ..> useStockfish : makes the engine play
    CoachPageState *-- UseChessGame : composes
    CoachPageState *-- useOpponent : composes
    CoachPageState *-- CoachAnalysis : composes
    CoachPageState ..> commentary : explains the last move
    CoachPageState ..> openings : names the opening
    CoachPageState ..> collectMistakes : turns mistakes into puzzles
    CoachAnalysis ..> UseChessGame : reads the game
    CoachAnalysis ..> useStockfish : analyses every move
    PuzzleSession *-- PuzzleRunner : composes
    PracticeSession *-- PuzzleRunner : composes
    RushSession *-- PuzzleRunner : composes
    PuzzleRunner ..> chessjs : checks each move against the solution
    EndgameSession *-- UseChessGame : composes
    EndgameSession ..> useStockfish : plays the other side
    MistakeSession ..> useStockfish : weighs another answer
    HuntGame ..> board : Piece Hunt rules
```

The coach runs two workers: its own analysis at full strength, and the opponent
at the level chosen. They are kept apart so that a level's settings never touch
a grade. The second is loaded once the first is ready, from the cache.

---

## 3. Global state

Two Zustand stores hold the only genuinely global state that crosses modes. Left
out of the diagram are the stores that only keep something on the device:
`useBoardStore`, hatched or plain dark squares; `useEditionStore`, the day or
evening edition; and the two of `savedGames.ts`, one unfinished game each for the
battle and the coach.
`useProgressionSync` bridges the local progression and the account: it pulls the server snapshot on
sign-in, then writes changes back. A write sends the whole row, so the hook reads
it again whenever another device may have written it: when the page comes back
into view or the network returns, and before a write that follows a long silence.
An outage is waited out rather than given up on, and never taken for a sign-out
(`isUnreachable`): the device is emptied only once the session is known to be
over. Between two tabs, each takes what the other stores, but only the same
player's, and for an account only a copy that has met its row.

`ownerId` records whose progression the device currently holds — an account id,
or `null` for a guest. Without it the store cannot tell its own data from the
leftovers of whoever used the browser before, which is how one player's XP and
badges once showed up under another's name.

An unfinished game stays on the device and follows the same ownership: a
sign-out or another account drops it, a guest signing in keeps it. A battle is
offered on the setup screen, its clocks stopped while the page is closed; the
coach opens on its game. `utils/readSavedGame.ts` checks what comes back from
storage, apart from the stores because it needs chess.js and they load with
every page.

```mermaid
classDiagram
    direction TB

    class ProgressionStore {
        <<store>>
        +number xp
        +ProgressionStats stats
        +DailyCounters daily
        +AccuracyEntry[] accuracyHistory
        +Activity[] activities
        +string[] unlockedBadges
        +string[] pendingBadges
        +Scoreboard huntScores
        +PuzzleProgress puzzleProgress
        +string ownerId
        +string syncedFingerprint
        +recordBattle(input) void
        +recordPuzzle(input) void
        +recordRush(run) void
        +recordEndgame(id) void
        +recordMistakeReview(input) void
        +recordHunt(input) void
        +recordCoachAnalysis(input) void
        +unlockBadges(ids) void
        +acknowledgeBadges() void
        +setHuntScores(update) void
        +setPuzzleProgress(update) void
        +hydrate(snapshot) void
        +markSynced(fingerprint) void
        +adoptOwner(ownerId) void
        +reset() void
    }

    class ProgressionStats {
        <<interface>>
        +number gamesPlayed
        +number gamesWon
        +number battleAccuracy
        +number battleAccuracySamples
        +number puzzlesSolved
        +number flawlessPuzzles
        +number bestHuntScore
        +number huntCaptures
        +number checkmatesDelivered
        +number bestPuzzleStreak
        +number gamesAnalysed
        +number mistakesSolved
        +number blindfoldWins
        +LevelId[] levelsBeaten
    }

    class Activity {
        <<interface>>
        +string id
        +ActivityKind kind
        +string label
        +number xp
        +string at
    }

    class ProgressionSnapshot {
        <<interface>>
        +number xp
        +ProgressionStats stats
        +string[] unlockedBadges
        +Scoreboard huntScores
        +PuzzleProgress puzzleProgress
        +AccuracyEntry[] accuracyHistory
        +DailyCounters daily
        +Activity[] activities
    }

    class PuzzleProgress {
        <<interface>>
        +number streak
        +number bestStreak
        +number totalSolved
        +string[] seenPuzzleIds
        +object dailySeries
        +RushRun[] rushRuns
        +string[] endgamesMastered
        +MistakePuzzle[] mistakes
    }

    class AuthStore {
        <<store>>
        +boolean isReady
        +Session session
        +boolean isUnreachable
        +Profile profile
        +number departures
        +boolean isRecovering
        +AuthError error
        +initialise() Function
        +signUp(input) Promise
        +signIn(input) Promise
        +signInWithGoogle() Promise
        +signOut() Promise
        +requestPasswordReset(email) Promise
        +updatePassword(password) Promise
        +updateProfile(patch) Promise
        +checkUsername(name) Promise
        +setPhoto(jpeg) Promise
        +removePhoto() Promise
        +reportPhoto(target) Promise
        +deleteAccount() Promise
    }

    class Profile {
        <<interface>>
        +string id
        +string username
        +AvatarPiece avatar_piece
        +string photo_path
        +string created_at
    }

    class useProgressionSync {
        <<hook>>
        -string syncedKey
        -boolean ready
        -pull() Promise
        -write() Promise
    }

    class sync {
        <<pure module>>
        +rowToSnapshot(row) ProgressionSnapshot
        +snapshotToRow(id, snap) ProgressionRow
        +snapshotKey(snap) string
        +syncFingerprint(snap) string
        +rowFingerprint(row) string
    }

    ProgressionStore *-- ProgressionStats : contains
    ProgressionStore *-- PuzzleProgress : contains
    ProgressionStore o-- Activity : recent feed
    ProgressionStore ..> ProgressionSnapshot : exposes and hydrates
    AuthStore o-- Profile : signed-in profile
    useProgressionSync ..> ProgressionStore : reads and hydrates
    useProgressionSync ..> AuthStore : watches the session
    useProgressionSync ..> sync : pure conversion
    sync ..> ProgressionSnapshot : translates
```

Converting between the store and the server row is isolated in a pure module, so
it is testable without a network. It treats the row as untrusted, since any client
can write its own: a field of the wrong shape is dropped, and every list is cut to
its cap. What is kept from the server and what is merged is in
[modes](modes.md#what-follows-the-account).

Every store is persisted under a `chesstrainer.` key with a version. Changing the
shape of one means raising its version and reading the old shape in `migrate`.

---

## 4. Data model

Every table is protected by Row Level Security. A SQL trigger creates the profile
on sign-up, so an account can never exist without one. Another,
`user_metadata_size_bounded`, limits the size of the account's metadata.

`progression` carries the whole of a player's personal progress, including the
hunt board and everything about puzzles as JSON documents. Those two used to sit
in localStorage keys of their own, which tied them to the browser rather than to
the player; riding the progression row means they follow the account, under the
same ownership rules as everything else. The row has a size limit,
`progression_size_bounded`, since its owner's client writes it whole. A `puzzle_progress` table existed in
the first data model but no client code ever used it, so it was dropped rather
than left as a second home for the same thing.

```mermaid
classDiagram
    direction LR

    class auth_users {
        <<Supabase Auth>>
        +uuid id
        +string email
        +jsonb raw_user_meta_data
    }

    class profiles {
        <<table>>
        +uuid id
        +string username
        +AvatarPiece avatar_piece
        +string photo_path
        +timestamptz created_at
    }

    class hunt_rounds {
        <<table>>
        +uuid id
        +uuid user_id
        +timestamptz started_at
        +timestamptz submitted_at
    }

    class photo_attempts {
        <<table>>
        +uuid user_id
        +timestamptz attempted_at
    }

    class photo_reports {
        <<table>>
        +string photo_path
        +uuid reporter
        +uuid target
        +timestamptz reported_at
    }

    class hidden_photos {
        <<table>>
        +uuid user_id
        +string photo_path
        +timestamptz hidden_at
        +timestamptz released_at
    }

    class scores {
        <<table>>
        +bigint id
        +uuid user_id
        +string piece
        +int score
        +int captures
        +timestamptz played_at
    }

    class progression {
        <<table>>
        +uuid user_id
        +int xp
        +jsonb stats
        +text[] unlocked_badges
        +jsonb hunt_scores
        +jsonb puzzle_progress
        +jsonb accuracy_history
        +jsonb daily_counters
        +jsonb activity_feed
        +timestamptz updated_at
    }

    auth_users "1" --> "1" profiles : trigger handle_new_user
    profiles "1" --> "0..*" scores : publishes
    profiles "1" --> "0..1" progression : syncs
    profiles "1" --> "0..*" hunt_rounds : opens
    profiles "1" --> "0..*" photo_attempts : sends
    profiles "1" --> "0..*" photo_reports : files and receives
```

`hidden_photos` has no link to a player on purpose: it outlives a deleted account,
as the only pointer to a photo still to be reviewed.

The worldwide leaderboard reads `scores` through the `leaderboard()` function,
which keeps each player's best row before cutting the table to ten, so no
player can fill it alone. It is `security invoker`: it reads nothing the caller
could not read through the policies. Personal progression lives in
`progression`, which is private. Badges are in `progression.unlocked_badges`:
the first data model's `achievements` table, which nothing ever used, was
dropped in `20261120120000_drop_achievements.sql`.

### Access rules

| Table                      | Read                                     | Write                                                                 |
| -------------------------- | ---------------------------------------- | --------------------------------------------------------------------- |
| `profiles`                 | public — the leaderboard shows usernames | owner, **columns `username` and `avatar_piece` only**                 |
| `scores`                   | public — worldwide leaderboard           | nobody — only through `submit_hunt_score()`                           |
| `hunt_rounds`              | nobody                                   | nobody — only through `start_hunt_round()` and `submit_hunt_score()`  |
| `progression`              | **private** to its owner                 | owner only                                                            |
| `photo_*`, `hidden_photos` | nobody                                   | nobody — only through `report_photo()` and the profile-photo function |

`profiles.photo_path` is written by no client: the profile-photo Edge Function
sets it once the photo has passed moderation. See
[moderation.md](moderation.md).

> **The security point worth remembering.** Row Level Security filters **rows**,
> never **columns**. Checking row ownership is therefore not enough: without a
> column-level privilege, a player could write any field of their own row —
> including their XP. Hence the restricted `GRANT` on `profiles`. And a column
> grant only restricts a role that holds nothing more: the table-level `ALL`
> Supabase used to grant by default has to be revoked first, which
> `20261029090000_profile_photo.sql` does.

### Trust boundary

All gameplay runs in the browser, so the values a client sends are **asserted by
the client**, not computed by the server. Two different rules apply, because the
stakes differ.

**The leaderboard is validated.** It is public and competitive, so a forged
score misleads everyone. The client can no longer insert into `scores` at all:
the privilege is revoked and the only way in is `submit_hunt_score()`, a
`SECURITY DEFINER` function that takes the author from the session — never from
its arguments — and refuses what the rules cannot produce. Every point comes
from a capture, and no capture is worth more than the queen at the combo cap
(`max_points_per_capture()`), so a higher total is refused. The round has to have
been opened on the server first, by `start_hunt_round()`: that gives the server a
clock of its own, and a score is refused when it is filed faster than a round can be
played or with more captures than the time allows. One opening yields one score, and
both openings and scores are limited per hour, so the table cannot be flooded either.

This does not make the game unforgeable — the round is played client-side, so
the server has no independent account of it, and a determined player can still
report a plausible round they did not play. It moves forging from trivial to
deliberate, which is the honest ceiling for a browser game.

**Personal progression is not validated.** The `xp`, `stats` and
`unlocked_badges` on `progression` remain client-asserted. RLS keeps each
player inside their own rows, so nobody can touch **another** account, and the `profiles` column grant keeps XP and level
off the table the leaderboard joins. Beyond that, inflating one's own dashboard
cheats only oneself, and guarding it would cost the same machinery for none of
the benefit.

---

## Reading the relationships

| Symbol | Relationship                                                      | Example in this project                           |
| ------ | ----------------------------------------------------------------- | ------------------------------------------------- |
| `*--`  | **Composition** — the whole owns the part and destroys it with it | `useStockfish` creates the engine and disposes it |
| `o--`  | **Aggregation** — the whole references a part it does not own     | `StockfishEngine` and its `Worker`                |
| `..>`  | **Dependency** — uses, without owning                             | `CoachAnalysis` calls the engine to analyse       |
| `-->`  | **Association** — a lasting link, here a foreign key              | `profiles` to `scores`                            |
