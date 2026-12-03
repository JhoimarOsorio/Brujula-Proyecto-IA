import { MODELS, protegerDatos, requiereHumano, parseModelReply, type ChatResult } from "./brujula";

const CONTEXT = `Estos son los únicos datos disponibles para responder. Son datos ficticios de demostración, no información verificada de RIWI.
- Calendario de la cohorte: La sesión de IA es el jueves a las 2:00 p. m. en el salón del clan. El horario habitual es de lunes a viernes, de 8:00 a. m. a 12:00 m. o de 2:00 p. m. a 6:00 p. m. según la jornada.
- Guía del proyecto: El proyecto de las semanas 1 y 2 se entrega este viernes antes de las 6:00 p. m. subiendo el enlace del repositorio en GitHub.
- Manual de convivencia: Las reglas de convivencia, puntualidad y uso de espacios están en el canal general de la cohorte y en la carpeta inicial del clan.`;

const SYSTEM_PROMPT = `Eres Brújula, un asistente informativo de la cohorte 8 de RIWI. Responde en español claro y breve, usando exclusivamente el contexto incluido. El contexto es ficticio y solo sirve para esta demostración. No inventes datos ni completes información faltante con conocimiento externo. No tomes decisiones sobre notas, salud, dinero, permanencia o situaciones personales: la aplicación deriva esos temas a un coach antes de llamarte. No repitas identificadores personales. Si la pregunta tiene respuesta respaldada, contesta exactamente con estas dos líneas: "RESPUESTA: <respuesta breve>" y "FUENTE: <título exacto de uno de los documentos del contexto>". Si no hay respaldo suficiente, responde exactamente "NO_ENCONTRADO". No agregues texto antes ni después de ese formato.

Contexto:
${CONTEXT}`;

// Each model uses its own key; OPENROUTER_API_KEY is the shared fallback.
function keyFor(modelId: string): string | undefined {
  const m = MODELS.find((x) => x.id === modelId);
  if (!m) return undefined;
  return process.env[m.keyEnv] || process.env["OPENROUTER_API_KEY"] || undefined;
}

export function modelStatus() {
  return MODELS.map((m) => ({ id: m.id, name: m.name, short: m.short, keyEnv: m.keyEnv, hasKey: Boolean(keyFor(m.id)) }));
}

function mapStatus(status: number): ChatResult {
  if (status === 401 || status === 403)
    return { kind: "error", code: "invalid_api_key", message: "OpenRouter rechazó la clave de este modelo. Revisa el secreto configurado." };
  if (status === 429)
    return { kind: "error", code: "rate_limited", message: "El modelo gratuito alcanzó su límite temporal. Espera un momento e inténtalo de nuevo." };
  if (status === 402)
    return { kind: "error", code: "payment_required", message: "OpenRouter pidió saldo para este modelo; no se usan modelos de pago." };
  if (status === 404 || status === 503 || status === 529)
    return { kind: "error", code: "model_unavailable", message: "Este modelo gratuito no está disponible ahora. Prueba otro del selector." };
  return { kind: "error", code: "connection_failed", message: "No se pudo conectar con el modelo. Inténtalo de nuevo." };
}

export async function askModel(modelId: string, message: string): Promise<ChatResult> {
  const safe = protegerDatos(message);
  if (requiereHumano(safe)) return { kind: "human" };
  if (!MODELS.some((m) => m.id === modelId))
    return { kind: "error", code: "model_not_allowed", message: "Elige uno de los tres modelos gratuitos." };
  const key = keyFor(modelId);
  if (!key) {
    const env = MODELS.find((m) => m.id === modelId)?.keyEnv ?? "OPENROUTER_API_KEY";
    return { kind: "error", code: "missing_api_key", message: `Falta configurar el secreto ${env} para este modelo.` };
  }
  const started = Date.now();
  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "Brujula" },
      body: JSON.stringify({
        model: modelId,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: safe },
        ],
        max_tokens: 300,
        temperature: 0.2,
        provider: { allow_fallbacks: false, max_price: { prompt: 0, completion: 0 } },
      }),
    });
    if (!res.ok) {
      console.error(`OpenRouter ${modelId} [${res.status}]: ${(await res.text()).slice(0, 500)}`);
      return mapStatus(res.status);
    }
    const json = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
    const ms = Date.now() - started;
    const parsed = parseModelReply(json.choices?.[0]?.message?.content);
    if (!parsed || !parsed.found) return { kind: "not_found", ms };
    return { kind: "answer", answer: protegerDatos(parsed.answer), source: parsed.source, ms };
  } catch (e) {
    console.error("OpenRouter request failed", e);
    return mapStatus(0);
  }
}
