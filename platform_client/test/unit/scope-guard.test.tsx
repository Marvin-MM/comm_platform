import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ScopeGuard } from "@/components/shared/scope-guard";

describe("ScopeGuard", () => {
  it("renders children when scope satisfied", () => {
    render(
      <ScopeGuard required="admin" authenticated orgRole="ADMIN">
        <button type="button">Admin action</button>
      </ScopeGuard>,
    );
    expect(screen.getByRole("button", { name: "Admin action" })).toBeTruthy();
  });

  it("hides children when scope not satisfied", () => {
    render(
      <ScopeGuard
        required="admin"
        authenticated
        orgRole="COMMUNITY_MEMBER"
        fallback={<span>Hidden</span>}
      >
        <button type="button">Admin action</button>
      </ScopeGuard>,
    );
    expect(screen.queryByRole("button", { name: "Admin action" })).toBeNull();
    expect(screen.getByText("Hidden")).toBeTruthy();
  });
});
