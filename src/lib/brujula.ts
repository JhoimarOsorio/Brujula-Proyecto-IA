// Client-safe rules shared by the browser and the server.
export const MODELS = [
  { id: "google/gemma-4-31b-it:free", name: "Google Gemma 4 31B", short: "Gemma", keyEnv: "OPENROUTER_API_KEY_GEMMA" },
  { id: "baidu/ernie-5.5-flash-preview:free", name: "Baidu ERNIE 5.5 Flash", short: "ERNIE", keyEnv: "OPENROUTER_API_KEY_ERNIE" },
  { id: "nvidia/nemotron-3.5-super-vl:free", name: "NVIDIA Nemotron 3.5 Super VL", short: "Nemotron", keyEnv: "OPENROUTER_API_KEY_NEMOTRON" },
] as const;

export type ModelId = (typeof MODELS)[number]["id"];
export const DEFAULT_MODEL: ModelId = "google/gemma-4-31b-it:free";
export const SOURCES = ["Calendario de la cohorte", "Guía del proyecto", "Manual de convivencia"] as const;

export function protegerDatos(text: string): string {
  return String(text)
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[correo]")
    .replace(/\b3\d{2}[\s-]?\d{3}[\s-]?\d{4}\b/g, "[celular]")
    .replace(/\b\d{6,10}\b/g, "[documento]");
}

const HUMAN_TERMS = [
  "nota", "notas", "calificacion", "aprobar", "perder", "reprobar", "salud", "enfermo", "enferma",
  "medico", "psicologo", "dinero", "pago", "beca", "plata", "permanencia", "expulsar", "sancion",
  "decision sobre una persona",
];

export function requiereHumano(text: string): boolean {
  const n = String(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const tokens = new Set(n.match(/[a-z0-9]+/g) ?? []);
  return HUMAN_TERMS.some((t) => (t.includes(" ") ? n.includes(t) : tokens.has(t)));
}

export type ParsedReply = { found: true; answer: string; source: string } | { found: false };

export function parseModelReply(content: unknown): ParsedReply | null {
  if (typeof content !== "string") return null;
  const text = content.trim();
  if (/^NO_ENCONTRADO\.?$/i.test(text)) return { found: false };
  const m = text.match(/^RESPUESTA:\s*([\s\S]+?)\s*\nFUENTE:\s*(.+?)\s*$/i);
  const source = m?.[2]?.trim();
  const answer = m?.[1]?.trim();
  if (!source || !answer || !(SOURCES as readonly string[]).includes(source)) return null;
  return { found: true, answer, source };
}

export type ChatResult =
  | { kind: "answer"; answer: string; source: string; ms: number }
  | { kind: "not_found"; ms: number }
  | { kind: "human" }
  | { kind: "error"; code: string; message: string };
