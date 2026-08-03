import { serializeJsonLd } from "@/lib/security/json-ld";
import { describe, expect, it } from "vitest";

describe("serializeJsonLd", () => {
  it("cannot close its script element", () => {
    const result = serializeJsonLd({
      name: "</script><script>alert(1)</script>",
    });
    expect(result).not.toContain("</script>");
    expect(result).toContain("\\u003c/script\\u003e");
  });
});
