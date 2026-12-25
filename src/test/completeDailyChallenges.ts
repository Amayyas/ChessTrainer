import { emptyCounters } from '@/features/progression/challenges'
import { useProgressionStore } from '@/store/useProgressionStore'

/**
 * Marks every daily challenge done, so that none is left to pay. The day's draw
 * changes with the date: a test that counts XP or feed lines without this
 * passes on some days and fails on others.
 */
export function completeDailyChallenges(): void {
  useProgressionStore.setState({
    daily: {
      ...emptyCounters(),
      battleWins: 1,
      puzzlesSolved: 5,
      huntScore: 150,
      huntCaptures: 15,
      coachAnalyses: 1,
    },
  })
}
