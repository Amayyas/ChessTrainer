# The modes and their rules

What each mode does, what ends it, what it records, and what follows the player
from one device to another. The figures are named rather than copied: each name
below is the constant to read, or to change, in the file beside it.

The code is one folder per mode under `src/features/`. How the pieces fit
together is in [architecture](architecture.md); how the coach judges a move is in
[move grading](move-grading.md).

## AI Coach

[`useCoachPageState`](../src/features/coach/useCoachPageState.ts) holds the whole
page. It has two modes and a review.

**A game with the coach.** The player takes a side and a level of the ladder, and
an opponent answers.

- The opponent waits for the coach's grade before it replies.
- On a mistake or a blunder the game is **held**: the player takes the move back,
  asks for the better one, or plays on.
- Hints come in three steps: the piece, its square, the move.
- Taking a move back goes to the player's last turn, over the opponent's answer.

**Free analysis.** The player moves both sides, from the opening position, a pasted
FEN, or a game imported from Lichess.

**The review** replays a game move by move, with the grades. It opens on its own
for a game handed over by the battle mode or imported. On a move graded a mistake
or a blunder it offers the position before it, to play against the engine in the
battle mode ([`resume.ts`](../src/features/battle/resume.ts)).

Around it:

- **The opening** is named from a book of positions, not of move orders, so a
  transposition is recognised. The book is a chunk of its own, loaded after the
  board. `exitPly` is the first move that left it.
- **The Lichess import** ([`lichess.ts`](../src/features/coach/lichess.ts)) reads
  the last `RECENT_GAMES` public games of a username, straight from the browser to
  Lichess's API: no account, no token, and no variants. The Content-Security-Policy
  allows that one host.
- **Sharing a position** draws it on a canvas as the board prints it
  ([`src/features/share/`](../src/features/share/)), then shares the image or
  downloads it. Nothing is uploaded.

## Battle

[`useBattleGame`](../src/features/battle/useBattleGame.ts) plays one game against a
level of [`ENGINE_LEVELS`](../src/engine/levels.ts), with a clock from
`TIME_CONTROLS` or none. It ends on the board, on time, or by resignation. A flag
that falls against a side that cannot mate is a draw.

- **Blindfold** hides the board until the end. The last move is shown and
  announced, moves are typed, and a glance at the board is allowed. The engine
  plays the same.
- **A position taken up from the coach** starts just before the mistake, on the
  side that made it, at the level it was played at when that is known. It is
  practice: the result is not recorded.
- **An engine that stops answering** stops the clock. Nobody loses on time to a
  failure, and the page offers to try again.

## Puzzles

The pool is [`puzzles.ts`](../src/features/puzzle/puzzles.ts), drawn from the
Lichess Open Database and screened again with Stockfish by
[`import-lichess-puzzles.mjs`](../scripts/import-lichess-puzzles.mjs). It only ever
grows: a player's progress names puzzles by id. When the solution ends in mate, any
other mate on that last move is accepted too.

| Tab           | What it is                                                                                                                                       | Rules in         |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| Daily series  | `DAILY_COUNT` puzzles, one from each slice of the ratings, expert ones left out. The day fixes the draw; puzzles already solved are set aside    | `dailySet.ts`    |
| Free practice | One puzzle after another in the band chosen, unseen ones first. `difficultyOf` draws the bands                                                   | `practiceSet.ts` |
| Rush          | Against the clock (`RUSH_DURATION_MS`), each puzzle harder than the last, until time or `RUSH_MAX_STRIKES` wrong moves. The best runs are ranked | `rushSet.ts`     |
| Endgames      | The endings to know, against Stockfish at full strength, to win, to promote or to hold for `HOLD_MOVES` moves                                    | `endgames.ts`    |
| My mistakes   | The player's own mistakes, set again on a review schedule                                                                                        | `mistakes.ts`    |

**An endgame** is judged as it is played, by `judge` in `useEndgameSession.ts`: it
fails as soon as the win or the draw has slipped away, rather than after twenty
more moves. What each position is worth was measured with the engine; do the same
before adding one.

**The mistakes** are collected by the coach once a finished game has been analysed
whole: each move graded a mistake or a blunder, on the side the player held, or on
both in free analysis and in an imported game. Finished means over on the board, or
handed over by the battle mode: an imported game that ended by resignation or on
time gives none.

- One is due the next day, then after each of `REVIEW_INTERVALS` as long as it is
  solved. Missed, it starts over. Past the last interval it is learnt, and leaves.
- An answer other than the engine's is analysed on the spot, and counts if it costs
  no more than `ANSWER_MARGIN_CP`.
- At most `MISTAKES_CAP` are kept, the newest.

## Piece Hunt

An arcade round, not a game of chess: no kings, no turns, and rules of its own in
[`board.ts`](../src/features/hunt/board.ts), without chess.js or the engine.

- The player moves one champion, a queen, rook, bishop or knight, for `ROUND_MS`
  and `STARTING_LIVES` lives.
- After each move of the champion, one enemy moves. New ones keep arriving, never
  on a square from which they already attack.
- A champion under attack has `DANGER_GRACE_MS` to leave. Taken, it costs a life and
  `CAPTURE_PENALTY_MS`, and comes back on a safe square when there is one.
- A capture is worth `CAPTURE_VALUE`, multiplied by a combo that grows with captures
  made within `COMBO_WINDOW_MS`, up to `MAX_COMBO`.
- A bishop only ever meets enemy bishops of its own colour; the others could never be
  caught.

A signed-in player's round is opened on the server before it starts and filed when
it ends, which is what the [worldwide leaderboard](architecture.md#trust-boundary)
reads. The leaderboard shows each player's best round, for one champion or all of
them, for today, the last seven days or all time, and follows new scores live. A
guest's best rounds stay in their own table.

**The rules exist twice.** The highest value of a capture, the combo cap and the
length of a round bound what the server accepts (`max_points_per_capture()` and its
neighbours in `20260813210000_validated_scores.sql`). Raise one here, and the server
refuses honest scores until a migration follows.

## What each mode records

Experience and statistics go through the `record…` functions of
[`useProgressionStore`](../src/store/useProgressionStore.ts); the amounts are
`XP_REWARDS` in [`levels.ts`](../src/features/progression/levels.ts).

| Event                                       | Experience                               | Also records                                                        |
| ------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------- |
| A battle finished                           | by result, and a win by the level beaten | games played and won, checkmates, levels beaten                     |
| A battle from a position of the coach's     | none                                     | nothing                                                             |
| A puzzle solved for the first time          | yes, more without a hint or a wrong move | the count; the daily streak, in the daily series only               |
| A puzzle solved again                       | none                                     | the daily streak, on a day's first solve in the series              |
| A Rush run                                  | by the puzzle, capped by `rushXpCap`     | the ranking                                                         |
| An endgame mastered                         | yes, the first time only                 | the mastered mark                                                   |
| One of your own mistakes reviewed           | yes when got right, none when missed     | the next review, and the count of those got right                   |
| A Piece Hunt round                          | by score, capped by `huntXpCap`          | best score, captures                                                |
| A finished game analysed whole by the coach | yes                                      | the count, its mistakes; for a battle, its accuracy and the history |

- **A level** costs more than the one before, up to `MAX_LEVEL`.
- **Badges** ([`badges.ts`](../src/features/progression/badges.ts)) are worked out
  from the statistics, the hunt's best rounds and the puzzle progress each time one
  moves, so no mode grants them by hand. A strip at the foot of the screen
  ([`BadgeNotice.tsx`](../src/features/progression/BadgeNotice.tsx)) announces a new
  one until the player closes it.
- **The daily challenges** ([`challenges.ts`](../src/features/progression/challenges.ts))
  are `DAILY_CHALLENGE_COUNT` of `CHALLENGE_POOL`, the same for every player on a given
  day, read from counters that start again at midnight. The action that completes one is
  paid for it, once, on top of its own experience.

## What follows the account

A guest's progress is in the browser and nowhere else. Signing in for the first
time carries it into the account. From then on
[`useProgressionSync`](../src/features/progression/useProgressionSync.ts) keeps one
row of `progression` in step, and reading that row back does not treat everything
alike (`hydrate`):

| Kept from the server                                               | Merged from both sides                                                                                        |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| Experience, statistics, badges, the hunt's best rounds, the streak | Solved puzzles, Rush runs, endgames mastered, mistakes, accuracy history, the day's counters, recent activity |

Totals come from the server, or a second device would count twice: the experience
a guest earned is not added to an account that already has some. Lists are
merged, or one device would erase what the other had learnt. Progress this device
made and never managed to send is recognised by its fingerprint and sent, rather
than read over. When both this device and another one hold something new, the row
wins: adding the two would risk counting twice.

A session can end without the player asking. The page then keeps what they earn
but can no longer send it, and a strip at the foot of the screen
([`SessionNotice.tsx`](../src/components/Layout/SessionNotice.tsx)) asks them to
sign in again. Reloading first loses it: a device whose session is over is emptied,
so that nothing is left to the next person.

Every list has a cap in the client, and the server refuses a row over a size the
largest honest one stays well under (`progression_size_bounded`). **Raising a cap
can break saving**: the policy tests build that largest row and fail first.

**What stays on the device:** an unfinished battle and an unfinished game with the
coach, the edition, the look of the dark squares, and the answer to the language
suggestion. The two games are dropped when another person signs in or the player
signs out; a guest signing in keeps them.
