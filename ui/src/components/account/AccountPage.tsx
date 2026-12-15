import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import AccountView from './Account.tsx'
import type { InferRequestType, InferResponseType } from "hono/client";
import { StatusCodes } from "http-status-codes";
import client from "../../client";

export type Account = InferResponseType<typeof client.account.$get, StatusCodes.OK>["data"];
export type AccountUpdates = InferRequestType<typeof client.account.$patch>["json"];
export type TeamMembership = Account["teams"][number];


export default function AccountPage() {
  const navigate = useNavigate()
  const [account, setAccount] = useState<Account>()
  const [error, setError] = useState<string>("")
  const [updateError, setUpdateError] = useState("")
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    let isCurrent = true

    async function loadAccount() {
      try {
        const response = await client.account.$get();

        const statusCode: number = response.status
        if (statusCode === StatusCodes.UNAUTHORIZED) {
          await navigate('/login', { replace: true })
          return
        }
        const result = await response.json();

        if ('error' in result) {
          setError(String(result.error))
          return
        }

        if (isCurrent)
          setAccount(result.data)

      } catch (err) {
        console.error(err)
        if (isCurrent)
          setError('Unable to load your account. Please try again.')

      }
    }

    void loadAccount()
    return () => {
      isCurrent = false
    }
  }, [navigate])

  function handleTeamCreated(team: TeamMembership) {
    setAccount((currentAccount) => currentAccount
      ? {
          ...currentAccount,
          teams: currentAccount.teams.some(({ team: existingTeam }) => existingTeam.id === team.team.id)
            ? currentAccount.teams
            : [...currentAccount.teams, team],
        }
      : currentAccount)
  }

  async function saveAccount(updates: AccountUpdates) {
    setIsSaving(true)
    setUpdateError("")

    try {
      const response = await client.account.$patch({ json: updates })
      const result = await response.json()

      if ('error' in result) {
        setUpdateError(String(result.error))
        return false
      }

      setAccount(result.data)
      return true
    } catch (err) {
      console.error(err)
      setUpdateError('Unable to save your account. Please try again.')
      return false
    } finally {
      setIsSaving(false)
    }
  }

  if (error) {
    return (
      <main className="mx-auto w-full max-w-[1600px] p-4 sm:p-8" id="main-content">
        <p role="alert" className="font-bold text-accent">{error}</p>
      </main>
    )
  }

  if (!account) {
    return (
      <main aria-busy="true" className="mx-auto w-full max-w-[1600px] p-4 sm:p-8" id="main-content">
        <p role="status" className="text-muted">Loading your account...</p>
      </main>
    )
  }

  return (
    <AccountView
      account={account.AccountsTable}
      email={account.email}
      teams={account.teams}
      isSaving={isSaving}
      onSave={saveAccount}
      saveError={updateError}
      onTeamCreated={handleTeamCreated}
    />
  )
}
