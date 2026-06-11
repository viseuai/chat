import { useEffect, useRef, useState } from "react";
import { keycloak, displayName, roles } from "./lib/auth";
import { listModels, streamChat, type ChatMessage } from "./lib/api";

function AguardaAprovacao() {
  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <svg width="40" height="40" viewBox="0 0 32 32" fill="none" aria-hidden="true" className="text-accent">
        <circle cx="16" cy="16" r="12.5" stroke="currentColor" strokeWidth="2.5" />
        <path d="M10 12.5h12M8 16h16M10 19.5h12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <h1 className="mt-5 font-[family-name:var(--font-display)] text-2xl font-bold">
        A sua conta foi criada
      </h1>
      <p className="mt-3 text-ink-2">
        O acesso à plataforma aguarda aprovação da direção da associação.
        Recebe acesso assim que a adesão for confirmada.
      </p>
      <p className="mt-2 text-sm text-ink-2">
        Dúvidas? Escreva para geral@viseuai.org.
      </p>
      <button
        onClick={() => keycloak.logout({ redirectUri: "https://viseuai.org" })}
        className="mt-6 rounded-lg border border-line bg-surface px-4 py-2 font-medium text-ink-2 hover:border-line-strong hover:text-ink"
      >
        Sair
      </button>
    </div>
  );
}

function Marca() {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true" className="text-accent shrink-0">
      <circle cx="16" cy="16" r="12.5" stroke="currentColor" strokeWidth="2.5" />
      <path d="M10 12.5h12M8 16h16M10 19.5h12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export default function App() {
  if (!roles().includes("member")) return <AguardaAprovacao />;
  return <Conversa />;
}

function Conversa() {
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listModels()
      .then((ids) => {
        setModels(ids);
        setModel(ids[0] ?? "");
      })
      .catch(() => setError("Não foi possível obter a lista de modelos. Tente novamente."));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send() {
    const text = input.trim();
    if (!text || busy || !model) return;
    setError("");
    setInput("");
    const history: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setBusy(true);

    const ac = new AbortController();
    abortRef.current = ac;
    try {
      await streamChat(model, history, (delta) => {
        setMessages((cur) => {
          const next = [...cur];
          next[next.length - 1] = {
            role: "assistant",
            content: next[next.length - 1].content + delta,
          };
          return next;
        });
      }, ac.signal);
    } catch (e) {
      if (!ac.signal.aborted) {
        setError(e instanceof Error ? e.message : "Ocorreu um erro. Tente novamente.");
        setMessages((cur) => (cur[cur.length - 1]?.content === "" ? cur.slice(0, -1) : cur));
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  return (
    <div className="mx-auto flex h-dvh max-w-3xl flex-col px-4">
      <header className="flex items-center gap-3 border-b border-line py-3">
        <Marca />
        <span className="font-[family-name:var(--font-display)] text-lg font-bold">
          Viseu AI Lab
        </span>
        <span className="hidden text-ink-2 sm:inline">· Conversa</span>

        <label htmlFor="modelo" className="sr-only">Modelo</label>
        <select
          id="modelo"
          value={model}
          onChange={(e) => setModel(e.target.value)}
          className="ml-auto max-w-[14rem] truncate rounded-lg border border-line bg-surface px-2 py-2 text-sm"
        >
          {models.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>

        <button
          onClick={() => keycloak.logout({ redirectUri: "https://viseuai.org" })}
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm font-medium text-ink-2 hover:border-line-strong hover:text-ink"
        >
          Sair
        </button>
      </header>

      <main aria-label="Conversa" className="flex-1 overflow-y-auto py-6">
        {messages.length === 0 && (
          <div className="mx-auto mt-16 max-w-md text-center">
            <p className="font-[family-name:var(--font-display)] text-2xl font-bold">
              Olá, {displayName()}.
            </p>
            <p className="mt-3 text-ink-2">
              Faça uma pergunta em linguagem natural. As respostas são geradas
              por modelos de IA executados em computadores da rede.
            </p>
            <p className="mt-6 text-sm text-amber">
              Em fase experimental. Verifique a informação importante.
            </p>
          </div>
        )}

        <div className="flex flex-col gap-4" aria-live="polite">
          {messages.map((m, i) => (
            <div
              key={i}
              className={
                m.role === "user"
                  ? "ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-on-accent"
                  : "mr-auto max-w-[85%] rounded-2xl rounded-bl-md border border-line bg-surface px-4 py-2.5"
              }
            >
              <p className="whitespace-pre-wrap leading-relaxed">
                {m.content || (busy && i === messages.length - 1 ? "…" : "")}
              </p>
            </div>
          ))}
        </div>
        <div ref={endRef} />
      </main>

      {error && (
        <p role="alert" className="mb-2 rounded-lg border border-error/40 bg-surface px-4 py-2 text-sm text-error">
          {error}
        </p>
      )}

      <form
        className="flex gap-2 border-t border-line py-3"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <label htmlFor="mensagem" className="sr-only">Mensagem</label>
        <textarea
          id="mensagem"
          rows={1}
          value={input}
          placeholder="Escreva a sua mensagem"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          className="max-h-40 flex-1 resize-none rounded-xl border border-line bg-surface px-4 py-2.5 placeholder:text-ink-2"
        />
        {busy ? (
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            className="rounded-xl border border-line-strong bg-surface px-5 py-2.5 font-medium"
          >
            Parar
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim() || !model}
            className="rounded-xl bg-accent px-5 py-2.5 font-semibold text-on-accent hover:bg-accent-hover disabled:opacity-50"
          >
            Enviar
          </button>
        )}
      </form>
    </div>
  );
}
