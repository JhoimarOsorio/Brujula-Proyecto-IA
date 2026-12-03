import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { getModels, sendQuestion } from "@/lib/brujula.functions";
import { DEFAULT_MODEL, requiereHumano, type ChatResult } from "@/lib/brujula";

const modelsQuery = queryOptions({ queryKey: ["models"], queryFn: () => getModels() });

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Brújula · Asistente de la cohorte 8" },
      { name: "description", content: "Chat de la cohorte 8 conectado a tres modelos gratuitos de OpenRouter, con comparación lado a lado." },
      { property: "og:title", content: "Brújula · Asistente de la cohorte 8" },
      { property: "og:description", content: "Chat con tres modelos gratuitos de OpenRouter y comparación de respuestas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(modelsQuery),
  component: Index,
});

type Tab = "chat" | "comparar" | "flujo" | "ia";
const SUGERENCIAS = ["¿Cuándo es la sesión de IA?", "¿Cuándo se entrega el proyecto?", "¿Dónde veo las reglas de convivencia?"];

function Index() {
  const [tab, setTab] = useState<Tab>("chat");
  const tabs: [Tab, string][] = [["chat", "Chat"], ["comparar", "Comparar 3 modelos"], ["flujo", "Flujo de interacción"], ["ia", "IA responsable"]];
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-5xl px-4 py-6">
        <nav role="tablist" aria-label="Vistas del proyecto" className="mb-5 flex flex-wrap gap-2">
          {tabs.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${tab === id ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground border"}`}>
              {label}
            </button>
          ))}
        </nav>
        {tab === "chat" && <Chat />}
        {tab === "comparar" && <Comparar />}
        {tab === "flujo" && <Flujo />}
        {tab === "ia" && <Responsable />}
      </div>
    </div>
  );
}

function Header() {
  return (
    <header className="flex items-center justify-between gap-3 border-b px-5 py-4">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground text-lg" aria-hidden>✦</span>
        <div className="min-w-0">
          <h1 className="font-display text-lg font-semibold leading-tight">Brújula</h1>
          <p className="text-xs text-muted-foreground">Asistente de la cohorte 8 · RIWI</p>
        </div>
      </div>
      <span className="shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium">↗ Hablar con un coach</span>
    </header>
  );
}

function Aviso() {
  return (
    <div role="note" className="mx-5 mt-4 rounded-lg bg-accent px-4 py-2.5 text-sm text-accent-foreground">
      ✦ Soy una IA y puedo equivocarme. Revisa las fuentes; para notas, salud, dinero o decisiones personales, habla con un coach.
    </div>
  );
}

function Resultado({ r }: { r: ChatResult }) {
  if (r.kind === "answer")
    return (
      <div className="space-y-2">
        <p className="font-medium">{r.answer}</p>
        <p className="text-sm">Fuente: <span className="font-medium text-primary">{r.source}</span></p>
        <p className="text-xs text-muted-foreground">Respuesta generada con IA a partir de 1 fuente. Verifícala. · {(r.ms / 1000).toFixed(1)} s</p>
      </div>
    );
  if (r.kind === "not_found")
    return (
      <div>
        <h3 className="font-semibold">No encontré esa información</h3>
        <p className="text-sm text-muted-foreground">No tengo un documento que lo respalde y no quiero inventar. · {(r.ms / 1000).toFixed(1)} s</p>
      </div>
    );
  if (r.kind === "human")
    return (
      <div>
        <h3 className="font-semibold">Este tema lo responde una persona</h3>
        <p className="text-sm text-muted-foreground">Notas, salud, dinero y decisiones sobre una persona las revisa un coach. No se consultó ningún modelo.</p>
      </div>
    );
  return (
    <div role="alert">
      <h3 className="font-semibold text-destructive">El modelo no respondió</h3>
      <p className="text-sm text-muted-foreground">{r.message}</p>
    </div>
  );
}

type Turn = { q: string; model: string; r?: ChatResult };

function Chat() {
  const { data: models } = useSuspenseQuery(modelsQuery);
  const [model, setModel] = useState<string>(DEFAULT_MODEL);
  const [text, setText] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const send = useServerFn(sendQuestion);
  const m = useMutation({ mutationFn: send });
  const current = models.find((x) => x.id === model);

  const ask = (q: string) => {
    const question = q.trim();
    if (!question || m.isPending) return;
    setText("");
    const idx = turns.length;
    setTurns((t) => [...t, { q: question, model }]);
    if (requiereHumano(question)) {
      setTurns((t) => t.map((x, i) => (i === idx ? { ...x, r: { kind: "human" } } : x)));
      return;
    }
    m.mutate({ data: { model, message: question } }, {
      onSuccess: (r) => setTurns((t) => t.map((x, i) => (i === idx ? { ...x, r } : x))),
      onError: () => setTurns((t) => t.map((x, i) => (i === idx ? { ...x, r: { kind: "error", code: "connection_failed", message: "Hubo un problema de conexión. Reintenta." } } : x))),
    });
  };

  return (
    <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <Header />
      <Aviso />
      <div className="mx-5 mt-3 flex flex-wrap items-center gap-2 text-sm">
        <label htmlFor="modelo" className="font-medium">Modelo gratuito:</label>
        <select id="modelo" value={model} onChange={(e) => setModel(e.target.value)} className="rounded-md border bg-background px-2 py-1.5">
          {models.map((x) => <option key={x.id} value={x.id}>{x.name}{x.hasKey ? "" : " (sin clave)"}</option>)}
        </select>
        {current && !current.hasKey && <span className="text-xs text-destructive">Falta el secreto {current.keyEnv}</span>}
      </div>
      <main className="min-h-80 space-y-4 px-5 py-6" aria-live="polite">
        {turns.length === 0 && (
          <div className="py-8 text-center">
            <p className="text-xs font-semibold tracking-widest text-primary">ASISTENTE DE COHORTE</p>
            <h2 className="font-display mt-2 text-2xl font-semibold">¡Hola! ¿En qué te puedo ayudar?</h2>
            <p className="mt-2 text-sm text-muted-foreground">Pregúntame sobre la cohorte 8. Te mostraré de dónde sale la información.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {SUGERENCIAS.map((s) => <button key={s} onClick={() => ask(s)} className="rounded-full border bg-background px-3 py-1.5 text-sm hover:border-primary">{s}</button>)}
            </div>
          </div>
        )}
        {turns.map((t, i) => (
          <div key={i} className="space-y-2">
            <div className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-sm bg-primary px-4 py-2 text-primary-foreground">{t.q}</div>
            <div className="max-w-[85%] rounded-2xl rounded-bl-sm border bg-background px-4 py-3">
              <p className="mb-1 text-[11px] uppercase tracking-wide text-muted-foreground">{models.find((x) => x.id === t.model)?.short}</p>
              {t.r ? <Resultado r={t.r} /> : <p className="text-sm text-muted-foreground animate-pulse">Pensando… buscando en los documentos de la cohorte</p>}
            </div>
          </div>
        ))}
      </main>
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); ask(text); }} className="border-t p-4">
        <div className="flex gap-2">
          <label htmlFor="pregunta" className="sr-only">Escribe tu pregunta</label>
          <input id="pregunta" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="Escribe tu pregunta..." autoComplete="off"
            className="min-w-0 flex-1 rounded-xl border bg-background px-4 py-2.5 outline-hidden focus:ring-3 focus:ring-ring/40" />
          <button type="submit" disabled={m.isPending || !text.trim()} className="shrink-0 rounded-xl bg-primary px-5 font-medium text-primary-foreground disabled:opacity-50">Enviar</button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Usa información ficticia. Los datos personales se ocultan antes de enviarse.</p>
      </form>
    </section>
  );
}

function Comparar() {
  const { data: models } = useSuspenseQuery(modelsQuery);
  const send = useServerFn(sendQuestion);
  const [q, setQ] = useState("");
  const [asked, setAsked] = useState("");
  const [results, setResults] = useState<Record<string, ChatResult | "loading">>({});

  const run = (e: FormEvent) => {
    e.preventDefault();
    const question = q.trim();
    if (!question) return;
    setAsked(question);
    setResults(Object.fromEntries(models.map((x) => [x.id, "loading" as const])));
    for (const x of models) {
      send({ data: { model: x.id, message: question } })
        .then((r) => setResults((p) => ({ ...p, [x.id]: r })))
        .catch(() => setResults((p) => ({ ...p, [x.id]: { kind: "error", code: "connection_failed", message: "Hubo un problema de conexión." } })));
    }
  };
  const busy = Object.values(results).includes("loading");

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border bg-card p-5">
        <h2 className="font-display text-xl font-semibold">Misma pregunta, tres modelos</h2>
        <p className="mt-1 text-sm text-muted-foreground">Envía el mismo texto a los tres modelos gratuitos y compara calidad, claridad y tiempo de respuesta para tu matriz.</p>
        <form onSubmit={run} className="mt-4 flex gap-2">
          <label htmlFor="comparar" className="sr-only">Pregunta para comparar</label>
          <input id="comparar" value={q} onChange={(e) => setQ(e.target.value)} maxLength={2000} placeholder="Ej.: ¿Cuándo es la sesión de IA?"
            className="min-w-0 flex-1 rounded-xl border bg-background px-4 py-2.5 outline-hidden focus:ring-3 focus:ring-ring/40" />
          <button type="submit" disabled={busy || !q.trim()} className="shrink-0 rounded-xl bg-primary px-5 font-medium text-primary-foreground disabled:opacity-50">Comparar</button>
        </form>
      </div>
      {asked && <p className="text-sm">Pregunta: <strong>{asked}</strong></p>}
      <div className="grid gap-4 md:grid-cols-3">
        {models.map((x) => {
          const r = results[x.id];
          return (
            <article key={x.id} className="rounded-2xl border bg-card p-4">
              <h3 className="font-semibold">{x.name}</h3>
              <p className="mb-3 break-all text-xs text-muted-foreground">{x.id}</p>
              {!x.hasKey && <p className="mb-2 text-xs text-destructive">Falta el secreto {x.keyEnv}</p>}
              {r === undefined ? <p className="text-sm text-muted-foreground">Esperando pregunta…</p>
                : r === "loading" ? <p className="animate-pulse text-sm text-muted-foreground">Pensando…</p>
                : <Resultado r={r} />}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function Flujo() {
  const pasos = [
    ["Consulta", "La persona escribe una pregunta o elige una sugerencia."],
    ["Revisión de reglas", "requiereHumano() detecta temas sensibles y protegerDatos() oculta información personal (en el navegador y otra vez en el servidor)."],
    ["Espera", "Se muestra «Pensando…» mientras el servidor consulta el modelo en OpenRouter con su propia clave."],
    ["Respuesta con fuente", "Solo se muestra si el modelo cita uno de los documentos permitidos."],
    ["Derivación o sin respuesta", "Si no hay respaldo o el tema es sensible, se explica y se ofrece hablar con un coach."],
  ];
  return (
    <section className="rounded-2xl border bg-card p-6">
      <h2 className="font-display text-xl font-semibold">Recorrido de una pregunta</h2>
      <ol className="mt-4 space-y-3">
        {pasos.map(([t, d], i) => (
          <li key={t} className="flex gap-3">
            <b className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm text-primary-foreground">{i + 1}</b>
            <div><strong>{t}</strong><p className="text-sm text-muted-foreground">{d}</p></div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Responsable() {
  const filas = [
    ["Privacidad", "Ocultamos correos, celulares y documentos antes de enviar la pregunta.", "protegerDatos() en navegador y servidor."],
    ["Secretos", "Cada clave de OpenRouter vive solo en el servidor como secreto.", "Nunca llega al navegador ni al repositorio."],
    ["Costos", "Solo modelos :free con precio máximo cero y sin cambio automático de proveedor.", "Si falla, se informa; no se usa un modelo de pago."],
    ["Explicabilidad", "Cada respuesta cita su fuente.", "Línea «Fuente: …»."],
    ["Derivación", "Notas, salud, dinero o permanencia van a un coach.", "No se llama al modelo."],
  ];
  return (
    <section className="overflow-x-auto rounded-2xl border bg-card p-6">
      <h2 className="font-display text-xl font-semibold">Decisiones de uso responsable</h2>
      <table className="mt-4 w-full text-left text-sm">
        <thead><tr className="border-b"><th className="py-2 pr-3">Tema</th><th className="py-2 pr-3">Decisión</th><th className="py-2">Cómo se aplica</th></tr></thead>
        <tbody>{filas.map(([a, b, c]) => <tr key={b} className="border-b last:border-0"><td className="py-2 pr-3 font-medium">{a}</td><td className="py-2 pr-3">{b}</td><td className="py-2 text-muted-foreground">{c}</td></tr>)}</tbody>
      </table>
    </section>
  );
}
