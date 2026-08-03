"use client"

import { ErrorState } from "@/components/shared/error-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ConfirmDialog } from "@/components/shared/confirm-dialog"
import { mapGraphqlError } from "@/lib/backend/errors"
import { queryKeys } from "@/lib/backend/query-keys"
import {
  useCreateTeamInvitationMutation,
  useDecideTeamJoinRequestMutation,
  useMeQuery,
  useMyMembershipsQuery,
  useRemoveTeamMemberMutation,
  useRevokeTeamInvitationMutation,
  useSetTeamRosterLockMutation,
  useTeamInvitationsQuery,
  useTeamJoinRequestsQuery,
  useTeamRosterQuery,
  useTeamsForChallengeQuery,
  useTransferTeamLeadMutation,
} from "@/lib/graphql/generated/hooks"
import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { toast } from "sonner"

export function TeamManagement({
  orgId,
  challengeId,
  teamId,
}: {
  orgId: string
  challengeId: string
  teamId: string
}) {
  const queryClient = useQueryClient()
  const [email, setEmail] = useState("")
  const [inviteToken, setInviteToken] = useState<string | null>(null)
  const [rosterReason, setRosterReason] = useState("")
  const [removeUserId, setRemoveUserId] = useState<string | null>(null)
  const [transferUserId, setTransferUserId] = useState<string | null>(null)
  const teams = useTeamsForChallengeQuery(
    { orgId, challengeId, first: 100 },
    { queryKey: queryKeys.teams(orgId, challengeId) }
  )
  const team = teams.data?.teamsForChallenge.edges
    .map((edge) => edge.node)
    .find((item) => item.id === teamId)
  const roster = useTeamRosterQuery(
    { orgId, teamId },
    { queryKey: queryKeys.teamRoster(orgId, teamId) }
  )
  const me = useMeQuery({}, { queryKey: queryKeys.me })
  const memberships = useMyMembershipsQuery(
    {},
    { queryKey: queryKeys.myMemberships }
  )
  const orgRole = memberships.data?.myMemberships.find(
    (membership) => membership.orgId === orgId
  )?.role
  const canManageOrganization = orgRole === "OWNER" || orgRole === "ADMIN"
  const meOnRoster = roster.data?.teamRoster.find(
    (member) => member.userId === me.data?.me?.id
  )
  const isLead = meOnRoster?.participantId === team?.leadParticipantId
  const invitations = useTeamInvitationsQuery(
    { orgId, teamId },
    { queryKey: queryKeys.teamInvitations(orgId, teamId) }
  )
  const requests = useTeamJoinRequestsQuery(
    { orgId, teamId },
    { queryKey: queryKeys.teamJoinRequests(orgId, teamId) }
  )
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: queryKeys.teams(orgId, challengeId),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.teamRoster(orgId, teamId),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.teamInvitations(orgId, teamId),
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.teamJoinRequests(orgId, teamId),
      }),
      queryClient.invalidateQueries({ queryKey: queryKeys.myWork }),
    ])
  }

  const createInvitation = useCreateTeamInvitationMutation({
    onSuccess: async (data) => {
      setInviteToken(data.createTeamInvitation.inviteToken)
      setEmail("")
      await refresh()
      toast.success("Team invitation created")
    },
    onError: (error: unknown) => toast.error(mapGraphqlError(error)),
  })
  const revoke = useRevokeTeamInvitationMutation({
    onSuccess: refresh,
    onError: (error: unknown) => toast.error(mapGraphqlError(error)),
  })
  const decide = useDecideTeamJoinRequestMutation({
    onSuccess: refresh,
    onError: (error: unknown) => toast.error(mapGraphqlError(error)),
  })
  const setRosterLock = useSetTeamRosterLockMutation({
    onSuccess: async (data) => {
      setRosterReason("")
      await refresh()
      toast.success(
        data.setTeamRosterLock.rosterLocked
          ? "Roster locked"
          : "Roster reopened"
      )
    },
    onError: async (error: unknown) => {
      await refresh()
      toast.error(mapGraphqlError(error))
    },
  })
  const removeMember = useRemoveTeamMemberMutation({
    onSuccess: async () => {
      setRemoveUserId(null)
      await refresh()
      toast.success("Team member removed")
    },
    onError: async (error: unknown) => {
      await refresh()
      toast.error(mapGraphqlError(error))
    },
  })
  const transferLead = useTransferTeamLeadMutation({
    onSuccess: async () => {
      setTransferUserId(null)
      await refresh()
      toast.success("Team leadership transferred")
    },
    onError: async (error: unknown) => {
      await refresh()
      toast.error(mapGraphqlError(error))
    },
  })

  if (
    invitations.isError ||
    requests.isError ||
    roster.isError ||
    teams.isError
  ) {
    return (
      <ErrorState
        title="Team management unavailable"
        message={mapGraphqlError(
          invitations.error ?? requests.error ?? roster.error ?? teams.error
        )}
      />
    )
  }

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold">Roster</h3>
            <p className="text-sm text-muted-foreground">
              {team
                ? `${team.status} · version ${team.version}`
                : "Loading team state…"}
              {team?.rosterLocked ? " · roster locked" : " · roster open"}
            </p>
          </div>
        </div>
        {roster.isLoading || teams.isLoading ? (
          <p className="text-sm text-muted-foreground" role="status">
            Loading roster…
          </p>
        ) : (roster.data?.teamRoster.length ?? 0) === 0 ? (
          <p className="text-sm text-muted-foreground">
            No active roster members were returned.
          </p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {roster.data!.teamRoster.map((member) => {
              const memberIsLead =
                member.participantId === team?.leadParticipantId
              const canManageMember =
                (isLead || canManageOrganization) && !memberIsLead
              return (
                <li
                  key={member.id}
                  className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-medium">
                      {member.userId === me.data?.me?.id
                        ? "You"
                        : `Member ${member.userId.slice(0, 8)}…`}
                      {memberIsLead ? " · team lead" : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {member.role} · {member.status}
                      {member.joinedAt
                        ? ` · joined ${new Date(member.joinedAt).toLocaleDateString()}`
                        : ""}
                    </p>
                  </div>
                  {canManageMember && !team?.rosterLocked ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setTransferUserId(member.userId)}
                      >
                        Transfer lead
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setRemoveUserId(member.userId)}
                      >
                        Remove
                      </Button>
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
        {canManageOrganization && team ? (
          <form
            className="space-y-3 rounded-lg border p-3"
            onSubmit={(event) => {
              event.preventDefault()
              if (!rosterReason.trim()) return
              setRosterLock.mutate({
                orgId,
                teamId,
                locked: !team.rosterLocked,
                expectedVersion: team.version,
                reason: rosterReason.trim(),
              })
            }}
          >
            <div>
              <Label htmlFor="rosterReason">
                Reason to {team.rosterLocked ? "reopen" : "lock"} roster
              </Label>
              <Input
                id="rosterReason"
                value={rosterReason}
                onChange={(event) => setRosterReason(event.target.value)}
                required
                minLength={3}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {team.rosterLocked
                ? "Reopening permits invitations, joins, departures, removals, and lead transfers again."
                : "Locking immediately blocks invitations, joins, departures, removals, and lead transfers."}
            </p>
            <Button
              type="submit"
              variant={team.rosterLocked ? "outline" : "destructive"}
              disabled={
                setRosterLock.isPending || rosterReason.trim().length < 3
              }
            >
              {setRosterLock.isPending
                ? "Updating…"
                : team.rosterLocked
                  ? "Reopen roster"
                  : "Lock roster"}
            </Button>
          </form>
        ) : null}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div>
            <h3 className="font-semibold">Team invitations</h3>
            <p className="text-sm text-muted-foreground">
              Invite an active challenge participant by email.
            </p>
          </div>
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault()
              setInviteToken(null)
              createInvitation.mutate({
                orgId,
                teamId,
                invitedEmail: email,
                expiresInHours: 168,
              })
            }}
          >
            <Label htmlFor="teamInviteEmail">Participant email</Label>
            <Input
              id="teamInviteEmail"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
            <Button type="submit" disabled={createInvitation.isPending}>
              Create invitation
            </Button>
          </form>
          {inviteToken ? (
            <div className="rounded-md border border-amber-500/40 bg-muted p-3 text-sm">
              <p className="font-medium">One-time invitation token</p>
              <code className="mt-1 block text-xs break-all">
                {inviteToken}
              </code>
              <p className="mt-2 text-xs text-muted-foreground">
                The backend also emails this token. It is retained only in this
                view until you navigate away.
              </p>
            </div>
          ) : null}
          <ul className="space-y-2">
            {(invitations.data?.teamInvitations ?? []).map((invitation) => (
              <li
                key={invitation.id}
                className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm"
              >
                <div>
                  <p>{invitation.invitedEmail ?? invitation.invitedUserId}</p>
                  <p className="text-xs text-muted-foreground">
                    {invitation.status} · expires{" "}
                    {new Date(invitation.expiresAt).toLocaleString()}
                  </p>
                </div>
                {invitation.status === "PENDING" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={revoke.isPending}
                    onClick={() =>
                      revoke.mutate({
                        orgId,
                        invitationId: invitation.id,
                      })
                    }
                  >
                    Revoke
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div>
            <h3 className="font-semibold">Join requests</h3>
            <p className="text-sm text-muted-foreground">
              Capacity is checked by the backend when a request is approved.
            </p>
          </div>
          <ul className="space-y-2">
            {(requests.data?.teamJoinRequests ?? []).map((request) => (
              <li key={request.id} className="rounded-md border p-3 text-sm">
                <p className="font-mono text-xs">{request.participantId}</p>
                {request.message ? (
                  <p className="mt-1">{request.message}</p>
                ) : null}
                <p className="mt-1 text-xs text-muted-foreground">
                  {request.status}
                </p>
                {request.status === "PENDING" ? (
                  <div className="mt-3 flex gap-2">
                    <Button
                      size="sm"
                      disabled={decide.isPending}
                      onClick={() =>
                        decide.mutate({
                          orgId,
                          requestId: request.id,
                          decision: "APPROVE",
                        })
                      }
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={decide.isPending}
                      onClick={() =>
                        decide.mutate({
                          orgId,
                          requestId: request.id,
                          decision: "REJECT",
                        })
                      }
                    >
                      Reject
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <ConfirmDialog
        open={removeUserId != null}
        onOpenChange={(open) => {
          if (!open) setRemoveUserId(null)
        }}
        title="Remove this team member?"
        description="The backend will recheck roster lock, minimum-size, leadership, eligibility, and submission constraints. This action is not shown as successful until the server confirms it."
        confirmLabel="Remove member"
        variant="destructive"
        loading={removeMember.isPending}
        onConfirm={() => {
          if (removeUserId) {
            removeMember.mutate({ orgId, teamId, userId: removeUserId })
          }
        }}
      />
      <ConfirmDialog
        open={transferUserId != null}
        onOpenChange={(open) => {
          if (!open) setTransferUserId(null)
        }}
        title="Transfer team leadership?"
        description="The selected active roster member will receive team-management authority. Your own role may change immediately after server confirmation."
        confirmLabel="Transfer leadership"
        loading={transferLead.isPending}
        onConfirm={() => {
          if (transferUserId) {
            transferLead.mutate({
              orgId,
              teamId,
              targetUserId: transferUserId,
            })
          }
        }}
      />
    </div>
  )
}
