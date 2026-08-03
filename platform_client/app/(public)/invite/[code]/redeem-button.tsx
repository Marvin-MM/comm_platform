"use client";

import { Button } from "@/components/ui/button";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import { useRedeemInvitationCodeMutation } from "@/lib/graphql/generated/hooks";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export function InviteRedeemButton({ code }: { code: string }) {
  const router = useRouter();
  const mut = useRedeemInvitationCodeMutation({
    onSuccess: (data) => {
      toast.success(
        data.redeemInvitationCode.alreadyMember
          ? "You are already a member"
          : "Joined organization",
      );
      router.push(`/app/orgs/${data.redeemInvitationCode.orgId}`);
      router.refresh();
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  return (
    <Button
      className="w-full"
      disabled={mut.isPending}
      onClick={() => mut.mutate({ code })}
    >
      {mut.isPending ? "Joining…" : "Accept invitation"}
    </Button>
  );
}
