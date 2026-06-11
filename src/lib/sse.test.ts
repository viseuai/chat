import { describe, expect, it } from "vitest";
import { extractDeltas } from "./sse";

describe("extractDeltas", () => {
  it("extracts content deltas from complete SSE events", () => {
    const chunk = [
      'data: {"choices":[{"delta":{"role":"assistant","content":null}}]}',
      "",
      'data: {"choices":[{"delta":{"content":"Olá"}}]}',
      "",
      'data: {"choices":[{"delta":{"content":" Viseu"}}]}',
      "",
      "",
    ].join("\n");

    const { deltas, done, rest } = extractDeltas(chunk);
    expect(deltas).toEqual(["Olá", " Viseu"]);
    expect(done).toBe(false);
    expect(rest).toBe("");
  });

  it("keeps incomplete trailing events in rest for the next chunk", () => {
    const { deltas, rest } = extractDeltas(
      'data: {"choices":[{"delta":{"content":"a"}}]}\n\ndata: {"choi'
    );
    expect(deltas).toEqual(["a"]);
    expect(rest).toBe('data: {"choi');
  });

  it("recognizes the [DONE] sentinel", () => {
    const { deltas, done } = extractDeltas(
      'data: {"choices":[{"delta":{"content":"fim"}}]}\n\ndata: [DONE]\n\n'
    );
    expect(deltas).toEqual(["fim"]);
    expect(done).toBe(true);
  });

  it("ignores malformed events without dying", () => {
    const { deltas } = extractDeltas(
      "data: not-json\n\ndata: {\"choices\":[{\"delta\":{\"content\":\"ok\"}}]}\n\n"
    );
    expect(deltas).toEqual(["ok"]);
  });
});
