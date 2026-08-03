"use client";

import { Button } from "@/components/ui/button";
import { mapGraphqlError } from "@/lib/backend/errors";
import { useAcceptDirectInvitationMutation } from "@/lib/graphql/generated/hooks";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export function AcceptDirectInvitation({
  initialToken,
}: {
  initialToken: string;
}) {
  const [token] = useState(initialToken);
  const router = useRouter();
  const accept = useAcceptDirectInvitationMutation({
    onSuccess: (data) => {
      const outcome = data.acceptDirectInvitation;
      toast.success(
        outcome.alreadyMember
          ? "You already belong to this organization"
          : "Organization invitation accepted",
      );
      router.replace(`/app/orgs/${outcome.orgId}`);
      router.refresh();
    },
    onError: (error: unknown) =>
      toast.error(mapGraphqlError(error)),
  });

  useEffect(() => {
    // The backend-generated email necessarily delivers the one-time token in
    // the link. Remove it from browser history immediately and retain it only
    // in this component's ephemeral memory.
    window.history.replaceState(
      null,
      "",
      "/invitations/accept",
    );
  }, []);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Accepting adds your account to the organization with the role selected
        by its administrator.
      </p>
      <Button
        onClick={() => accept.mutate({ token })}
        disabled={accept.isPending}
      >
        {accept.isPending ? "Accepting…" : "Accept invitation"}
      </Button>
    </div>
  );
}
