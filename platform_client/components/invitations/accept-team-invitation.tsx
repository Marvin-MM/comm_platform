"use client";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type State = "staging" | "ready" | "submitting" | "accepted" | "rejected" | "error";

export function AcceptTeamInvitation({
  invitationId,
  token,
  alreadyStaged,
}: {
  invitationId?: string;
  token?: string;
  alreadyStaged: boolean;
}) {
  const router = useRouter();
  const hasEmailPayload = Boolean(invitationId && token);
  const [state, setState] = useState<State>(
    alreadyStaged ? "ready" : hasEmailPayload ? "staging" : "error",
  );
  const [message, setMessage] = useState(
    hasEmailPayload || alreadyStaged
      ? ""
      : "This invitation link is incomplete or expired.",
  );
  const [requiresLogin, setRequiresLogin] = useState(false);

  useEffect(() => {
    window.history.replaceState(null, "", "/team-invitations/accept?staged=1");
    if (alreadyStaged) return;
    if (!invitationId || !token) return;
    void fetch("/api/auth/team-invitation/stage", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "x-graphql-csrf": "1",
      },
      body: JSON.stringify({ invitationId, token }),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("stage_failed");
        setState("ready");
      })
      .catch(() => {
        setMessage("This invitation could not be secured. Open the latest email link and try again.");
        setState("error");
      });
  }, [alreadyStaged, invitationId, token]);

  async function respond(choice: "ACCEPT" | "REJECT") {
    setState("submitting");
    setRequiresLogin(false);
    const response = await fetch("/api/auth/team-invitation/respond", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "x-graphql-csrf": "1",
      },
      body: JSON.stringify({ response: choice }),
    }).catch(() => null);
    const body = response
      ? ((await response.json().catch(() => null)) as
          | {
              ok?: boolean;
              code?: string;
              message?: string;
              team?: { id: string; orgId: string; challengeId: string };
            }
          | null)
      : null;

    if (!response || !response.ok || !body?.ok) {
      setRequiresLogin(body?.code === "UNAUTHENTICATED");
      setMessage(body?.message ?? "The invitation could not be processed. Try again.");
      setState("error");
      return;
    }

    if (choice === "REJECT") {
      setState("rejected");
      toast.success("Invitation declined");
      return;
    }

    setState("accepted");
    toast.success("Team invitation accepted");
    if (body.team) {
      router.replace(
        `/app/orgs/${body.team.orgId}/challenges/${body.team.challengeId}/teams/${body.team.id}`,
      );
      router.refresh();
    }
  }

  if (state === "staging") {
    return <p role="status">Securing your invitation…</p>;
  }
  if (state === "accepted") {
    return <p role="status">Invitation accepted. Opening the team workspace…</p>;
  }
  if (state === "rejected") {
    return (
      <div className="space-y-3" role="status">
        <p>The team invitation was declined.</p>
        <Button asChild variant="outline">
          <Link href="/app">Return to My Work</Link>
        </Button>
      </div>
    );
  }
  if (state === "error") {
    return (
      <div className="space-y-3" role="alert">
        <p className="text-sm text-destructive">{message}</p>
        {requiresLogin ? (
          <Button asChild>
            <Link href="/login?returnTo=%2Fteam-invitations%2Faccept%3Fstaged%3D1">
              Sign in to continue
            </Link>
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Accepting joins the team under its current capacity and roster rules.
        The backend rechecks eligibility and capacity before confirming.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={state === "submitting"}
          onClick={() => void respond("ACCEPT")}
        >
          Accept invitation
        </Button>
        <Button
          variant="outline"
          disabled={state === "submitting"}
          onClick={() => void respond("REJECT")}
        >
          Decline
        </Button>
      </div>
    </div>
  );
}
