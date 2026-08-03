import { describe, expect, test } from "bun:test";
import {
  err,
  flatMap,
  isErr,
  isOk,
  map,
  ok,
} from "../../../../src/domain/shared-kernel/result/Result";

describe("Result", () => {
  test("map transforms ok", () => {
    const r = map(ok(2), (n) => n * 3);
    expect(isOk(r) && r.value).toBe(6);
  });

  test("map preserves err", () => {
    const r = map(err("x"), (n: number) => n * 3);
    expect(isErr(r) && r.error).toBe("x");
  });

  test("flatMap chains", () => {
    const r = flatMap(ok(2), (n) => ok(n + 1));
    expect(isOk(r) && r.value).toBe(3);
  });
});
