// OpenAI-style SSE parsing for streamed completions.

export interface SSEResult {
  deltas: string[];
  done: boolean;
  rest: string; // incomplete trailing data, prepend to the next chunk
}

/** Extracts content deltas from a buffer of SSE data. */
export function extractDeltas(buffer: string): SSEResult {
  const deltas: string[] = [];
  let done = false;

  // events are separated by a blank line; the last segment may be partial
  const segments = buffer.split("\n\n");
  const rest = segments.pop() ?? "";

  for (const segment of segments) {
    for (const line of segment.split("\n")) {
      if (!line.startsWith("data: ")) continue;
      const payload = line.slice(6).trim();
      if (payload === "[DONE]") {
        done = true;
        continue;
      }
      try {
        const parsed = JSON.parse(payload);
        const content = parsed?.choices?.[0]?.delta?.content;
        if (typeof content === "string" && content.length > 0) {
          deltas.push(content);
        }
      } catch {
        // malformed event: skip, never break the stream
      }
    }
  }
  return { deltas, done, rest };
}
