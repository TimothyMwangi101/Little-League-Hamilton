import { useState } from 'react'
import type { MatchOutcome } from '@shared/types'
import { matchOutcomes } from '@shared/types'
import client from '../../client'

type MvpCandidate = {
  userId: number
  firstName: string | null
  lastName: string | null
}

type RecordMatchResultProps = {
  matchId: number
  teamId: number
  mvpCandidates: MvpCandidate[]
  onClose: () => void
  onSubmitted: (notice: string) => void
}

export default function RecordMatchResult({
  matchId,
  teamId,
  mvpCandidates,
  onClose,
  onSubmitted,
}: RecordMatchResultProps) {
  const [outcome, setOutcome] = useState<MatchOutcome | ''>('')
  const [mvpUserId, setMvpUserId] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function submitResult() {
    setError('')

    if (!outcome || !mvpUserId) {
      setError('Choose an outcome and match MVP.')
      return
    }

    setIsSubmitting(true)

    try {
      const response = await client.team[':teamId'].matches[':matchId'].result.$post({
        param: { teamId: String(teamId), matchId: String(matchId) },
        json: { outcome, mvpUserId: Number(mvpUserId) },
      })
      const result = await response.json()

      if (!response.ok || 'error' in result) {
        throw new Error(
          'error' in result && typeof result.error === 'string'
            ? result.error
            : 'Unable to record the match result.',
        )
      }

      onSubmitted('Match result recorded.')
    } catch (requestError) {
      console.error('Unable to record match result', requestError)
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to record the match result. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      aria-labelledby="record-result-title"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-text-main/70 p-4"
      role="dialog"
    >
      <div className="w-full max-w-lg border-2 border-text-main bg-white shadow-hard">
        <div className="flex items-center justify-between border-b-2 border-text-main p-4 sm:px-6">
          <h2 className="font-heading text-2xl font-bold" id="record-result-title">
            Record Match Result
          </h2>
          <button
            aria-label="Close record match result"
            className="flex size-10 items-center justify-center border-2 border-text-main hover:bg-off-white"
            onClick={onClose}
            type="button"
          >
            <span aria-hidden="true" className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <p className="border-2 border-text-main bg-off-white p-3 text-sm">
            This result is submitted once and cannot be changed after confirmation.
          </p>

          <fieldset>
            <legend className="mb-3 font-bold">Outcome</legend>
            <div className="flex flex-wrap gap-3">
              {matchOutcomes.map((option) => (
                <label
                  className="flex cursor-pointer items-center gap-2 border-2 border-text-main px-4 py-3 font-bold"
                  key={option}
                >
                  <input
                    checked={outcome === option}
                    name="match-outcome"
                    onChange={() => setOutcome(option)}
                    type="radio"
                    value={option}
                  />
                  {option}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="flex flex-col gap-2 font-bold" htmlFor="match-mvp">
            Match MVP
            <select
              className="border-2 border-text-main bg-white px-3 py-3"
              id="match-mvp"
              onChange={(event) => setMvpUserId(event.target.value)}
              value={mvpUserId}
            >
              <option value="">Select a player</option>
              {mvpCandidates.map((candidate) => {
                const name = [candidate.firstName, candidate.lastName]
                  .filter(Boolean)
                  .join(' ')
                return (
                  <option key={candidate.userId} value={candidate.userId}>
                    {name || `Team player #${candidate.userId}`}
                  </option>
                )
              })}
            </select>
          </label>

          {mvpCandidates.length === 0 && (
            <p className="font-bold text-accent" role="alert">
              No players were recorded for this match and team.
            </p>
          )}

          {error && (
            <p className="font-bold text-accent" role="alert">{error}</p>
          )}

          <div className="flex flex-wrap justify-end gap-3">
            <button
              className="border-2 border-text-main bg-white px-5 py-3 font-bold uppercase tracking-wide hover:bg-off-white"
              onClick={onClose}
              type="button"
            >
              Cancel
            </button>
            <button
              className="border-2 border-text-main bg-primary px-5 py-3 font-bold uppercase tracking-wide text-white shadow-hard-hover disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSubmitting || mvpCandidates.length === 0}
              onClick={() => void submitResult()}
              type="button"
            >
              {isSubmitting ? 'Recording...' : 'Confirm Result'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
