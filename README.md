# Brújula — asistente de la cohorte 8 RIWI

Chat informativo conectado a **tres modelos gratuitos de OpenRouter** (Gemma 4 31B,
ERNIE 5.5 Flash y Nemotron 3.5 Super VL). Cada modelo usa su propia API key.

No necesita base de datos ni cuentas externas: solo Node/Bun y las claves de OpenRouter.

---

## 1. Requisitos

| Herramienta | Versión mínima | Cómo comprobarla |
| --- | --- | --- |
| Node.js | 20.19+ (probado con 22) | `node -v` |
| npm | 10+ (viene con Node) | `npm -v` |
| Bun (opcional, recomendado) | 1.2+ | `bun -v` |

El proyecto trae `bun.lock`, así que Bun instala exactamente las mismas versiones
que se usaron aquí. Con npm también funciona (`npm i`), pero puede resolver
alguna versión distinta.

## 2. Instalar dependencias

```sh
# con Bun (recomendado)
bun install

# o con npm
npm install
```

## 3. Configurar las claves de OpenRouter

Crea una cuenta gratis en <https://openrouter.ai> y copia tu clave en
**Keys → Create Key**. Crea una clave por modelo si quieres separarlas.

```sh
cp .env.example .env
```

Abre `.env` y pega las claves:

```sh
OPENROUTER_API_KEY_GEMMA=sk-or-v1-xxxx
OPENROUTER_API_KEY_ERNIE=sk-or-v1-xxxx
OPENROUTER_API_KEY_NEMOTRON=sk-or-v1-xxxx
```

| Variable | Modelo |
| --- | --- |
| `OPENROUTER_API_KEY_GEMMA` | `google/gemma-4-31b-it:free` |
| `OPENROUTER_API_KEY_ERNIE` | `baidu/ernie-5.5-flash-preview:free` |
| `OPENROUTER_API_KEY_NEMOTRON` | `nvidia/nemotron-3.5-super-vl:free` |
| `OPENROUTER_API_KEY` | opcional, respaldo para los tres |

Las claves se leen **solo en el servidor** (`src/lib/brujula.server.ts`); nunca
llegan al navegador. `.env` está fuera del control de versiones.

> Sin `.env` la app abre igual, pero al preguntar responde
> "Falta configurar el secreto …".

## 4. Ejecutar en localhost

```sh
bun run dev        # o: npm run dev
```

Abre la URL que imprime la terminal — por defecto
**<http://localhost:5173>** (en el sandbox de Lovable es el puerto 8080).

## 5. Otros comandos

```sh
bun run build      # build de producción (nitro, destino cloudflare)
bun run preview    # sirve el build anterior
bun run test       # pruebas con vitest
bun run lint       # eslint
bun run format     # prettier
```

## 6. Estructura del proyecto

```text
.
├── .env.example              plantilla de las 3 claves
├── package.json              scripts y dependencias
├── bun.lock                  versiones fijadas (Bun)
├── vite.config.ts            config de Vite + TanStack Start
├── tsconfig.json             TypeScript (alias @/ → src/)
├── vitest.config.ts          pruebas
├── public/                   favicon, robots.txt
└── src/
    ├── server.ts             entrada SSR
    ├── start.ts              middlewares (CSRF, errores)
    ├── router.tsx            router TanStack
    ├── routeTree.gen.ts      autogenerado — no editarlo
    ├── styles.css            Tailwind v4 + tokens de diseño
    ├── routes/
    │   ├── __root.tsx        shell de la app
    │   └── index.tsx         pantalla principal (4 pestañas)
    ├── lib/
    │   ├── brujula.ts            modelos, reglas y parseo (lado cliente)
    │   ├── brujula.server.ts     llamada a OpenRouter (solo servidor)
    │   ├── brujula.functions.ts  server functions getModels / sendQuestion
    │   └── …                     manejo de errores
    ├── components/ui/        componentes shadcn/radix
    └── test/                 pruebas
```

## 7. Qué hace la app

- **Chat**: pregunta con selector de modelo.
- **Comparar 3 modelos**: la misma pregunta a los tres a la vez, con el tiempo
  de respuesta de cada uno.
- **Flujo de interacción** e **IA responsable**: material del reto.

Reglas activas (en `src/lib/brujula.ts`):

- Se ocultan correos, celulares y documentos antes de enviar el texto.
- Temas de notas, salud, dinero, permanencia o sanciones se derivan a un coach.
- Solo los tres modelos `:free`, con `max_price: 0` y `allow_fallbacks: false`:
  nunca se cae a un modelo de pago.

## 8. Problemas frecuentes

| Mensaje | Causa y solución |
| --- | --- |
| "Falta configurar el secreto …" | Esa variable no está en `.env` o escribiste mal el nombre. |
| "OpenRouter rechazó la clave" (401/403) | Clave incorrecta, sin crédito o sin permiso para ese modelo. |
| "límite temporal" (429) | Los modelos gratis tienen cuota por hora/minuto: espera y reintenta. |
| "pidió saldo" (402) | Ese modelo ya no es gratis; cámbialo en `src/lib/brujula.ts`. |
| "no está disponible ahora" (404/503/529) | El modelo gratuito está saturado; prueba otro del selector. |
| El navegador no abre nada | Revisa el puerto que imprimió la terminal y que `.env` exista. |

---

Proyecto construido con [Lovable](https://lovable.dev) sobre TanStack Start,
React 19, TypeScript y Tailwind CSS v4.
