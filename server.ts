import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  GoogleGenAI,
  Type,
  type Content,
  type FunctionCall,
  type FunctionDeclaration,
  type GenerateContentResponse,
} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

const VALID_CATEGORIES = [
  'Alimentación',
  'Transporte',
  'Servicios públicos',
  'Ropa y compras personales',
  'Entretenimiento y ocio',
] as const;

type ValidCategory = (typeof VALID_CATEGORIES)[number];

// Prioritized cascade of active, free-tier compatible Gemini models
const MODEL_CASCADE = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;

const FALLBACK_STATUS_CODES = new Set([429, 503, 404]);

interface IncomingHistoryItem {
  role: 'user' | 'model';
  text: string;
}

interface IncomingBudgetContext {
  userName?: string;
  baseMonthlyBudget?: number;
  totalIncome?: number;
  effectiveBudget?: number;
  totalSpent?: number;
  availableBalance?: number;
  spentPercentage?: number;
  todayISO?: string;
  recentMovements?: Array<{
    type: 'expense' | 'income';
    description: string;
    category: string;
    amount: number;
    dateISO: string;
  }>;
}

interface IncomingAttachment {
  kind?: unknown;
  mimeType?: unknown;
  data?: unknown;
}

interface ValidatedAttachment {
  kind: 'image' | 'audio';
  mimeType: string;
  data: string;
}

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
]);

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/mp3',
  'audio/mpeg',
  'audio/ogg',
  'audio/mp4',
  'audio/aac',
  'audio/flac',
  'audio/x-m4a',
  'audio/m4a',
]);

const MAX_ATTACHMENT_BASE64_LENGTH = 11_000_000; // ~8MB decoded

interface NormalizedExpense {
  amount: number;
  date: string;
  description: string;
  category: ValidCategory;
}

const registerExpenseDeclaration: FunctionDeclaration = {
  name: 'registerExpense',
  description:
    'Registra un nuevo gasto en el presupuesto mensual del usuario en pesos colombianos (COP). Úsala cuando el usuario indique que gastó, pagó o compró algo.',
  parameters: {
    type: Type.OBJECT,
    description: 'Datos estructurados del gasto a registrar en el presupuesto mensual.',
    properties: {
      amount: {
        type: Type.NUMBER,
        description:
          'Monto numérico del gasto en pesos colombianos (COP). Debe ser mayor que 0.',
      },
      date: {
        type: Type.STRING,
        description:
          'Fecha del gasto en formato estricto YYYY-MM-DD. Si el usuario dice "hoy", usa la fecha actual del contexto.',
      },
      description: {
        type: Type.STRING,
        description:
          'Descripción breve y clara del gasto (por ejemplo: "Almuerzo", "Mercado", "Bus").',
      },
      category: {
        type: Type.STRING,
        description:
          'Categoría exacta del gasto. Debe ser una de: "Alimentación", "Transporte", "Servicios públicos", "Ropa y compras personales", "Entretenimiento y ocio".',
      },
    },
    required: ['amount', 'date', 'description', 'category'],
  },
};

function formatCOPServer(amount: number): string {
  const rounded = Math.round(amount);
  const formatted = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return rounded < 0 ? `-$${formatted} COP` : `$${formatted} COP`;
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizeCategory(rawCategory: unknown, description: string): ValidCategory {
  const candidate = typeof rawCategory === 'string' ? rawCategory.trim() : '';
  const directMatch = VALID_CATEGORIES.find(
    (cat) => normalizeText(cat) === normalizeText(candidate)
  );
  if (directMatch) return directMatch;

  const combined = normalizeText(`${candidate} ${description}`);

  if (
    /(aliment|comida|almuerz|desayun|cena|mercado|supermercado|cafe|panaderia|restaurante|domicilio|snack|bebida|fruta)/.test(
      combined
    )
  ) {
    return 'Alimentación';
  }
  if (
    /(transport|bus|metro|transmilenio|taxi|uber|didi|indrive|pasaje|gasolina|peaje|parqueadero|movilidad|viaje)/.test(
      combined
    )
  ) {
    return 'Transporte';
  }
  if (
    /(servicio|luz|energia|agua|acueducto|gas|internet|telefono|celular|plan|recibo|factura|arriendo)/.test(
      combined
    )
  ) {
    return 'Servicios públicos';
  }
  if (
    /(ropa|camisa|pantalon|zapato|calzado|tienda|compra|personal|aseo|farmacia|regalo|accesorio)/.test(
      combined
    )
  ) {
    return 'Ropa y compras personales';
  }
  if (
    /(entretenimiento|ocio|cine|teatro|concierto|streaming|netflix|spotify|juego|salida|bar|fiesta|evento)/.test(
      combined
    )
  ) {
    return 'Entretenimiento y ocio';
  }

  return 'Ropa y compras personales';
}

function normalizeDateISO(rawDate: unknown, fallbackTodayISO: string): string {
  if (typeof rawDate !== 'string') return fallbackTodayISO;
  const trimmed = rawDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return fallbackTodayISO;
  const [y, m, d] = trimmed.split('-').map(Number);
  const parsed = new Date(y, m - 1, d);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getFullYear() !== y ||
    parsed.getMonth() !== m - 1 ||
    parsed.getDate() !== d
  ) {
    return fallbackTodayISO;
  }
  return trimmed;
}

function validateAndNormalizeExpenseArgs(
  args: Record<string, unknown> | undefined,
  fallbackTodayISO: string
): { valid: true; expense: NormalizedExpense } | { valid: false; reason: string } {
  if (!args || typeof args !== 'object') {
    return { valid: false, reason: 'No se recibieron los datos del gasto.' };
  }

  const rawAmount = typeof args.amount === 'string' ? Number(args.amount.replace(/[^\d.-]/g, '')) : Number(args.amount);
  if (!Number.isFinite(rawAmount) || rawAmount <= 0 || rawAmount > 1_000_000_000) {
    return {
      valid: false,
      reason: 'El monto del gasto debe ser un número positivo válido en pesos colombianos.',
    };
  }

  const rawDescription = typeof args.description === 'string' ? args.description.trim() : '';
  const description = (rawDescription || 'Gasto registrado').slice(0, 120);
  const date = normalizeDateISO(args.date, fallbackTodayISO);
  const category = normalizeCategory(args.category, description);

  return {
    valid: true,
    expense: {
      amount: Math.round(rawAmount),
      date,
      description,
      category,
    },
  };
}

function extractHttpStatus(err: unknown): number {
  if (!err || typeof err !== 'object') return 500;
  const record = err as Record<string, unknown>;

  const directCandidates = [
    record.status,
    record.statusCode,
    record.code,
    (record.error as Record<string, unknown> | undefined)?.code,
    (record.error as Record<string, unknown> | undefined)?.status,
    (record.cause as Record<string, unknown> | undefined)?.status,
  ];

  for (const candidate of directCandidates) {
    if (typeof candidate === 'number' && candidate >= 400 && candidate < 600) {
      return candidate;
    }
    if (typeof candidate === 'string') {
      const numeric = Number(candidate);
      if (Number.isInteger(numeric) && numeric >= 400 && numeric < 600) {
        return numeric;
      }
    }
  }

  const message = String(record.message ?? '');
  if (/\b503\b|UNAVAILABLE|high demand|overloaded|service unavailable/i.test(message)) {
    return 503;
  }
  if (/\b429\b|RESOURCE_EXHAUSTED|quota|rate limit|too many requests/i.test(message)) {
    return 429;
  }
  if (/\b404\b|NOT_FOUND|not found/i.test(message)) {
    return 404;
  }
  if (/\b403\b|PERMISSION_DENIED/i.test(message)) {
    return 403;
  }
  if (/\b400\b|API_KEY_INVALID|INVALID_ARGUMENT/i.test(message)) {
    return 400;
  }

  return 500;
}

function mapStatusToSpanishError(status: number): string {
  switch (status) {
    case 503:
      return 'El asistente está muy solicitado en este momento. Por favor, intenta de nuevo en un minuto.';
    case 429:
      return 'He alcanzado mi límite de mensajes por ahora. Intenta de nuevo más tarde.';
    case 404:
      return 'El modelo del asistente no se encuentra disponible en este momento. Intenta nuevamente.';
    case 400:
    case 403:
      return 'La clave de acceso a Gemini no es válida o no tiene permisos. Revísala en Settings > Secrets.';
    default:
      return 'Ocurrió un error al consultar el asistente. Por favor, intenta de nuevo.';
  }
}

function sanitizeTechnicalError(err: unknown, status: number): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
      ? err
      : `Error HTTP ${status}`;
  return raw
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .slice(0, 260);
}

function extractResponseParts(response: GenerateContentResponse): {
  text: string;
  functionCalls: FunctionCall[];
  modelContent: Content | undefined;
} {
  const candidate = response.candidates?.[0];
  const modelContent = candidate?.content;
  const parts = modelContent?.parts ?? [];
  const textSegments: string[] = [];
  const functionCalls: FunctionCall[] = [];

  for (const part of parts) {
    const partWithThought = part as typeof part & { thought?: boolean };
    if (
      typeof part.text === 'string' &&
      part.text.trim().length > 0 &&
      !partWithThought.thought
    ) {
      textSegments.push(part.text.trim());
    }
    if (part.functionCall) {
      functionCalls.push(part.functionCall);
    }
  }

  return {
    text: textSegments.join('\n').trim(),
    functionCalls,
    modelContent,
  };
}

function buildSystemInstruction(ctx: {
  userName: string;
  baseMonthlyBudget: number;
  totalIncome: number;
  effectiveBudget: number;
  totalSpent: number;
  availableBalance: number;
  spentPercentage: number;
  todayISO: string;
  recentMovementsText: string;
}): string {
  return [
    'Eres un asistente experto en finanzas personales integrado en la app colombiana "Mi Presupuesto Mensual".',
    'Responde siempre en español, de forma breve, amable, clara y práctica (máximo 2-4 frases).',
    'Todos los valores monetarios están en pesos colombianos (COP).',
    `Nombre del usuario: ${ctx.userName}`,
    `Fecha actual de referencia: ${ctx.todayISO} (Noviembre 2026).`,
    '',
    'Estado financiero actual del mes:',
    `- Presupuesto base asignado: ${formatCOPServer(ctx.baseMonthlyBudget)}`,
    `- Ingresos adicionales registrados: ${formatCOPServer(ctx.totalIncome)}`,
    `- Presupuesto total disponible para el mes: ${formatCOPServer(ctx.effectiveBudget)}`,
    `- Total gastado hasta ahora: ${formatCOPServer(ctx.totalSpent)} (${ctx.spentPercentage}%)`,
    `- Saldo disponible actual: ${formatCOPServer(ctx.availableBalance)}`,
    ctx.recentMovementsText
      ? `- Movimientos recientes:\n${ctx.recentMovementsText}`
      : '- Movimientos recientes: Aún no hay gastos registrados este mes.',
    '',
    'Reglas importantes:',
    '1. Cuando el usuario exprese que gastó, pagó o compró algo (por ejemplo: "Gasté 500 en comida hoy", "Pagué 25.000 de almuerzo", "18 mil en bus"), llama inmediatamente a la función registerExpense.',
    '2. Si el usuario no indica un monto numérico claro, pide amablemente el valor en COP antes de llamar a registerExpense.',
    '3. Mapea la categoría exclusivamente a una de estas 5 opciones exactas: "Alimentación", "Transporte", "Servicios públicos", "Ropa y compras personales", "Entretenimiento y ocio".',
    `4. Si el usuario dice "hoy", usa exactamente la fecha "${ctx.todayISO}". Si dice "ayer", resta un día en formato YYYY-MM-DD.`,
    '5. Al confirmar un gasto registrado con registerExpense, confirma brevemente el monto en COP, la descripción, la categoría, la fecha y menciona cómo queda el saldo disponible.',
    '6. Si el usuario pregunta por su presupuesto, saldo o gastos, responde usando únicamente los datos reales del estado financiero proporcionado arriba.',
    '',
    'Extensión multimodal y reglas de contexto dinámico:',
    '7. Imagen (ticket, recibo, captura de compra o apunte de gasto): Extrae monto, fecha y descripción. Si la imagen es borrosa, algún dato no se ve o está dudoso, pregunta al usuario antes de guardar; NO inventes información ni datos.',
    '8. Audio (nota de voz grabada o cargada): Transcribe o analiza el audio y extrae monto, fecha y descripción. Si falta algún dato o no es claro, solicita aclaración antes de guardar; NO inventes datos.',
    '9. Validación financiera: Si la imagen o el audio NO tienen que ver con gastos, recibos, compras o finanzas de Mi Presupuesto Mensual, indica amablemente que no puedes procesarlo ni registrarlo.',
    `10. Reglas de registro y contexto dinámico: Usa siempre la herramienta registerExpense para guardar datos confirmados. Al finalizar un registro, dirígete al usuario por su nombre (ej: "¡Listo, ${ctx.userName}! He guardado tu gasto..."). Para consultas de compras, compara el gasto solicitado con el saldo disponible actual (${formatCOPServer(ctx.availableBalance)}). Utiliza siempre la fecha actual (${ctx.todayISO}), el nombre del usuario (${ctx.userName}) y el saldo disponible proporcionados en cada mensaje.`,
  ].join('\n');
}

async function generateWithCascade(
  ai: GoogleGenAI,
  params: {
    contents: Content[];
    systemInstruction: string;
    preferredModels?: readonly string[];
  }
): Promise<{ response: GenerateContentResponse; modelUsed: string }> {
  const modelsToTry = params.preferredModels ?? MODEL_CASCADE;
  let lastError: unknown = null;
  let lastStatus = 500;

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          tools: [{ functionDeclarations: [registerExpenseDeclaration] }],
        },
      });
      return { response, modelUsed: model };
    } catch (err) {
      const status = extractHttpStatus(err);
      lastError = err;
      lastStatus = status;

      if (FALLBACK_STATUS_CODES.has(status)) {
        console.warn(
          `[Assistant] Model "${model}" returned HTTP ${status}. Falling back to next model...`
        );
        continue;
      }

      throw err;
    }
  }

  const finalError = new Error(mapStatusToSpanishError(lastStatus)) as Error & {
    status?: number;
    cause?: unknown;
  };
  finalError.status = lastStatus;
  finalError.cause = lastError;
  throw finalError;
}

function sanitizeBudgetContext(raw: IncomingBudgetContext | undefined) {
  const toSafeNumber = (val: unknown, fallback = 0) => {
    const n = Number(val);
    return Number.isFinite(n) && Math.abs(n) <= 1_000_000_000_000 ? Math.round(n) : fallback;
  };

  const rawName = typeof raw?.userName === 'string' ? raw.userName.trim() : '';
  const userName = (rawName || 'Tatiana').replace(/[\r\n<>]/g, '').slice(0, 50) || 'Tatiana';
  const baseMonthlyBudget = Math.max(0, toSafeNumber(raw?.baseMonthlyBudget, 3200000));
  const totalIncome = Math.max(0, toSafeNumber(raw?.totalIncome, 0));
  const effectiveBudget = Math.max(0, toSafeNumber(raw?.effectiveBudget, baseMonthlyBudget + totalIncome));
  const totalSpent = Math.max(0, toSafeNumber(raw?.totalSpent, 0));
  const availableBalance = toSafeNumber(raw?.availableBalance, effectiveBudget - totalSpent);
  const spentPercentage = Math.max(0, toSafeNumber(raw?.spentPercentage, 0));
  const todayISO = normalizeDateISO(raw?.todayISO, '2026-11-27');

  const recentList = Array.isArray(raw?.recentMovements) ? raw.recentMovements.slice(0, 6) : [];
  const recentMovementsText = recentList
    .filter((item) => item && typeof item.description === 'string')
    .map((item) => {
      const sign = item.type === 'income' ? '+' : '-';
      const amt = formatCOPServer(Math.max(0, toSafeNumber(item.amount, 0)));
      const safeDesc = String(item.description).slice(0, 80);
      const safeCat = String(item.category || '').slice(0, 40);
      const safeDate = normalizeDateISO(item.dateISO, todayISO);
      return `  * ${safeDate}: ${safeDesc} (${safeCat}) ${sign}${amt}`;
    })
    .join('\n');

  return {
    userName,
    baseMonthlyBudget,
    totalIncome,
    effectiveBudget,
    totalSpent,
    availableBalance,
    spentPercentage,
    todayISO,
    recentMovementsText,
  };
}

function validateAttachment(
  raw: unknown
): { valid: true; attachment: ValidatedAttachment | null } | { valid: false; error: string } {
  if (raw === undefined || raw === null) {
    return { valid: true, attachment: null };
  }
  if (typeof raw !== 'object') {
    return { valid: false, error: 'Formato de archivo adjunto inválido.' };
  }

  const record = raw as IncomingAttachment;
  const kind = record.kind;
  if (kind !== 'image' && kind !== 'audio') {
    return { valid: false, error: 'Solo se permiten archivos de imagen o audio.' };
  }

  const rawMime = typeof record.mimeType === 'string' ? record.mimeType.split(';')[0].trim().toLowerCase() : '';
  const allowedSet = kind === 'image' ? ALLOWED_IMAGE_MIMES : ALLOWED_AUDIO_MIMES;
  if (!allowedSet.has(rawMime)) {
    return {
      valid: false,
      error: `Tipo de archivo no compatible (${rawMime || 'desconocido'}).`,
    };
  }

  if (typeof record.data !== 'string') {
    return { valid: false, error: 'El archivo adjunto está vacío o corrupto.' };
  }

  const cleanBase64 = record.data.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
  if (!cleanBase64 || cleanBase64.length > MAX_ATTACHMENT_BASE64_LENGTH) {
    return {
      valid: false,
      error: 'El archivo supera el tamaño máximo permitido (8 MB).',
    };
  }

  if (!/^[A-Za-z0-9+/]+=*$/.test(cleanBase64)) {
    return { valid: false, error: 'Codificación del archivo adjunto inválida.' };
  }

  const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime === 'audio/m4a' ? 'audio/mp4' : rawMime;
  return {
    valid: true,
    attachment: {
      kind,
      mimeType: normalizedMime,
      data: cleanBase64,
    },
  };
}

async function transcribeAudioAttachment(
  ai: GoogleGenAI,
  attachment: ValidatedAttachment
): Promise<string | null> {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: attachment.mimeType,
              data: attachment.data,
            },
          },
          {
            text: 'Transcribe con exactitud este audio en español, conservando montos, números, fechas y descripciones tal como se escuchan. Si el audio no contiene habla clara o es ruido, indícalo brevemente.',
          },
        ],
      },
    });
    const extracted = extractResponseParts(response);
    return extracted.text || null;
  } catch (err) {
    const status = extractHttpStatus(err);
    console.warn(
      `[Assistant] Audio transcription with gemini-3.5-transcribe returned HTTP ${status}; falling back to multimodal cascade.`
    );
    return null;
  }
}

function sanitizeHistory(rawHistory: unknown): Content[] {
  if (!Array.isArray(rawHistory)) return [];
  const contents: Content[] = [];
  for (const item of rawHistory.slice(-10)) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Partial<IncomingHistoryItem>;
    if (record.role !== 'user' && record.role !== 'model') continue;
    if (typeof record.text !== 'string') continue;
    const trimmed = record.text.trim().slice(0, 1000);
    if (!trimmed) continue;
    contents.push({
      role: record.role,
      parts: [{ text: trimmed }],
    });
  }
  return contents;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.post('/api/assistant', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(500).json({
        error: 'El asistente no tiene configurada la clave de API en el servidor.',
        code: 500,
      });
      return;
    }

    const body = req.body as {
      message?: unknown;
      attachment?: unknown;
      history?: unknown;
      budgetContext?: IncomingBudgetContext;
    } | null;

    const rawMessage = typeof body?.message === 'string' ? body.message.trim() : '';
    const attachmentCheck = validateAttachment(body?.attachment);
    if (!attachmentCheck.valid) {
      res.status(400).json({
        error: attachmentCheck.error,
        code: 400,
      });
      return;
    }
    const attachment = attachmentCheck.attachment;

    if (!rawMessage && !attachment) {
      res.status(400).json({
        error: 'Escribe un mensaje o adjunta una imagen o nota de voz para continuar.',
        code: 400,
      });
      return;
    }

    if (rawMessage.length > 1000) {
      res.status(400).json({
        error: 'El mensaje es demasiado largo. Intenta resumirlo en menos de 1000 caracteres.',
        code: 400,
      });
      return;
    }

    const budgetCtx = sanitizeBudgetContext(body?.budgetContext);
    const historyContents = sanitizeHistory(body?.history);
    const systemInstruction = buildSystemInstruction(budgetCtx);

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const userParts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [];
    let audioTranscript: string | null = null;

    if (attachment?.kind === 'image') {
      userParts.push({
        inlineData: {
          mimeType: attachment.mimeType,
          data: attachment.data,
        },
      });
      userParts.push({
        text:
          rawMessage ||
          'Analiza esta imagen (ticket, recibo, captura de compra o apunte). Extrae monto, fecha y descripción. Si es borrosa o falta algún dato, pregúntame antes de guardar sin inventar datos. Si no trata sobre gastos o finanzas, indícame que no puedes procesarlo.',
      });
    } else if (attachment?.kind === 'audio') {
      audioTranscript = await transcribeAudioAttachment(ai, attachment);
      if (audioTranscript) {
        userParts.push({
          text: [
            `[Nota de voz transcrita de ${budgetCtx.userName}]: "${audioTranscript}"`,
            rawMessage ? `Mensaje adicional del usuario: ${rawMessage}` : '',
            'Extrae monto, fecha y descripción del gasto si la nota trata sobre gastos o finanzas de Mi Presupuesto; si falta algún dato, pregunta antes de guardar sin inventar información. Si el audio no trata sobre gastos o finanzas, indica que no puedes procesarlo.',
          ]
            .filter(Boolean)
            .join('\n'),
        });
      } else {
        userParts.push({
          inlineData: {
            mimeType: attachment.mimeType,
            data: attachment.data,
          },
        });
        userParts.push({
          text:
            rawMessage ||
            'Transcribe esta nota de voz y extrae monto, fecha y descripción del gasto. Si falta algún dato, solicita aclaración antes de guardar sin inventar datos. Si el audio no tiene que ver con gastos o finanzas, indica que no puedes procesarlo.',
        });
      }
    } else {
      userParts.push({ text: rawMessage });
    }

    const conversationContents: Content[] = [
      ...historyContents,
      { role: 'user', parts: userParts },
    ];

    try {
      const turn1 = await generateWithCascade(ai, {
        contents: conversationContents,
        systemInstruction,
      });

      const extracted1 = extractResponseParts(turn1.response);
      const expenseCall = extracted1.functionCalls.find(
        (fn) => fn.name === 'registerExpense'
      );

      if (expenseCall && extracted1.modelContent) {
        const validation = validateAndNormalizeExpenseArgs(
          expenseCall.args as Record<string, unknown> | undefined,
          budgetCtx.todayISO
        );

        if (!validation.valid) {
          // Inform the model that parameters were incomplete so it asks politely
          const retryContents: Content[] = [
            ...conversationContents,
            extracted1.modelContent,
            {
              role: 'user',
              parts: [
                {
                  functionResponse: {
                    id: expenseCall.id,
                    name: 'registerExpense',
                    response: { ok: false, error: validation.reason },
                  },
                },
              ],
            },
          ];

          const turn2Invalid = await generateWithCascade(ai, {
            contents: retryContents,
            systemInstruction,
            preferredModels: [
              turn1.modelUsed,
              ...MODEL_CASCADE.filter((m) => m !== turn1.modelUsed),
            ],
          });

          const extractedInvalid = extractResponseParts(turn2Invalid.response);
          res.json({
            reply:
              extractedInvalid.text ||
              `${budgetCtx.userName}, ¿me confirmas el valor exacto en pesos colombianos (COP) para poder registrar el gasto?`,
            registeredExpense: null,
            transcript: audioTranscript,
            modelUsed: turn2Invalid.modelUsed,
          });
          return;
        }

        const expense = validation.expense;
        const newTotalSpent = budgetCtx.totalSpent + expense.amount;
        const newAvailableBalance = budgetCtx.effectiveBudget - newTotalSpent;

        const turn2Contents: Content[] = [
          ...conversationContents,
          extracted1.modelContent,
          {
            role: 'user',
            parts: [
              {
                functionResponse: {
                  id: expenseCall.id,
                  name: 'registerExpense',
                  response: {
                    ok: true,
                    userName: budgetCtx.userName,
                    registeredExpense: expense,
                    updatedSummary: {
                      effectiveBudget: budgetCtx.effectiveBudget,
                      totalSpent: newTotalSpent,
                      availableBalance: newAvailableBalance,
                      formattedAmount: formatCOPServer(expense.amount),
                      formattedAvailableBalance: formatCOPServer(newAvailableBalance),
                    },
                  },
                },
              },
            ],
          },
        ];

        let confirmationReply = extracted1.text;
        let finalModel = turn1.modelUsed;

        try {
          const turn2 = await generateWithCascade(ai, {
            contents: turn2Contents,
            systemInstruction,
            preferredModels: [
              turn1.modelUsed,
              ...MODEL_CASCADE.filter((m) => m !== turn1.modelUsed),
            ],
          });
          const extracted2 = extractResponseParts(turn2.response);
          if (extracted2.text) {
            confirmationReply = extracted2.text;
          }
          finalModel = turn2.modelUsed;
        } catch (turn2Err) {
          // Turn 1 already extracted a valid expense; preserve registration and use concise text
          console.warn('[Assistant] Turn 2 confirmation fallback:', turn2Err);
        }

        res.json({
          reply:
            confirmationReply ||
            `¡Listo, ${budgetCtx.userName}! He guardado tu gasto de ${formatCOPServer(expense.amount)} en ${expense.category} (${expense.description}) el ${expense.date}. Tu saldo disponible queda en ${formatCOPServer(newAvailableBalance)}.`,
          registeredExpense: expense,
          transcript: audioTranscript,
          modelUsed: finalModel,
        });
        return;
      }

      if (!extracted1.text) {
        res.status(502).json({
          error: 'El asistente no devolvió una respuesta legible. Intenta reformular tu mensaje.',
          code: 502,
        });
        return;
      }

      res.json({
        reply: extracted1.text,
        registeredExpense: null,
        transcript: audioTranscript,
        modelUsed: turn1.modelUsed,
      });
    } catch (err) {
      const status = extractHttpStatus(err);
      const userMessage = mapStatusToSpanishError(status);
      const technicalDetail = sanitizeTechnicalError(err, status);
      console.error(`[Assistant] Request failed with HTTP ${status}:`, err);
      res.status(status).json({
        error: userMessage,
        detail: technicalDetail,
        code: status,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mi Presupuesto Mensual server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
