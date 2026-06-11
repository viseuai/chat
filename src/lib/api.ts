import { extractDeltas } from "./sse";
import { token } from "./auth";

export const API = "https://api.viseuai.org";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export async function listModels(): Promise<string[]> {
  const res = await fetch(`${API}/v1/models`, {
    headers: { Authorization: `Bearer ${token()}` },
  });
  if (!res.ok) throw new Error(`models: ${res.status}`);
  const body = await res.json();
  return (body.data as { id: string }[]).map((m) => m.id);
}

export async function streamChat(
  model: string,
  messages: ChatMessage[],
  onDelta: (text: string) => void,
  signal: AbortSignal
): Promise<void> {
  const res = await fetch(`${API}/v1/chat/completions`, {
    method: "POST",
    signal,
    headers: {
      Authorization: `Bearer ${token()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model, messages, stream: true }),
  });
  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error?.message ?? `O serviço respondeu com o estado ${res.status}.`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const result = extractDeltas(buffer);
    buffer = result.rest;
    for (const delta of result.deltas) onDelta(delta);
    if (result.done) break;
  }
}
