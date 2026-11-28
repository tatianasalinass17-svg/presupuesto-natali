import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  FileAudio,
  ImagePlus,
  Mic,
  Pencil,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  User,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import {
  CATEGORIES_ORDER,
  ExpenseCategory,
  ExpenseItem,
  TODAY_ISO,
  computeBudgetMetrics,
  formatCOP,
} from '../data/budgetData';
import { CategoryIcon } from './CategoryIcon';

export interface AssistantRegisteredExpense {
  amount: number;
  date: string;
  description: string;
  category: ExpenseCategory;
}

interface PendingAttachment {
  kind: 'image' | 'audio';
  mimeType: string;
  data: string; // pure base64
  previewUrl: string;
  label: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  attachmentPreview?: {
    kind: 'image' | 'audio';
    previewUrl: string;
    label: string;
  };
  transcript?: string | null;
  registeredExpense?: AssistantRegisteredExpense | null;
}

interface AssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  movements: ExpenseItem[];
  baseMonthlyBudget: number;
  userName: string;
  onUpdateUserName: (name: string) => void;
  onRegisterExpense: (expense: {
    amount: number;
    dateISO: string;
    description: string;
    category: ExpenseCategory;
  }) => void;
}

const SUGGESTIONS = [
  'Gasté 25.000 en comida hoy',
  '¿Me alcanza para comprar algo de $150.000?',
  '¿Cómo va mi saldo disponible?',
];

function isValidExpenseCategory(value: string): value is ExpenseCategory {
  return (CATEGORIES_ORDER as readonly string[]).includes(value);
}

function getSpecificErrorMessage(
  status: number,
  serverError?: string,
  technicalDetail?: string
): string {
  if (status === 503) {
    return 'El asistente está muy solicitado en este momento. Por favor, intenta de nuevo en un minuto.';
  }
  if (status === 429) {
    return 'He alcanzado mi límite de mensajes por ahora. Intenta de nuevo más tarde.';
  }
  return (
    technicalDetail ||
    serverError ||
    `Error del servidor (HTTP ${status || 500}). Por favor, intenta de nuevo.`
  );
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function readBlobAsBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      if (!base64) {
        reject(new Error('No se pudo leer el archivo.'));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Error leyendo el archivo seleccionado.'));
    reader.readAsDataURL(blob);
  });
}

async function prepareImageAttachment(file: File): Promise<PendingAttachment> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.readAsDataURL(file);
  });

  // Compress/resize oversized images via canvas while keeping receipt text crisp
  if (file.type !== 'image/gif') {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const imageEl = new Image();
        imageEl.onload = () => resolve(imageEl);
        imageEl.onerror = () => reject(new Error('Imagen inválida'));
        imageEl.src = dataUrl;
      });

      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      if (scale < 1 || file.size > 1_500_000) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.86);
          const base64 = compressedDataUrl.split(',')[1] ?? '';
          return {
            kind: 'image',
            mimeType: 'image/jpeg',
            data: base64,
            previewUrl: compressedDataUrl,
            label: file.name || 'Recibo / imagen',
          };
        }
      }
    } catch {
      // Fallback to raw image data if browser cannot decode (e.g. HEIC)
    }
  }

  const rawBase64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  return {
    kind: 'image',
    mimeType: file.type || 'image/jpeg',
    data: rawBase64,
    previewUrl: dataUrl,
    label: file.name || 'Imagen adjunta',
  };
}

function getMediaPermissionMessage(err: unknown, device: 'micrófono' | 'cámara'): string {
  const name =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name?: string }).name)
      : '';
  const msg =
    err && typeof err === 'object' && 'message' in err
      ? String((err as { message?: string }).message)
      : '';

  if (
    name === 'NotAllowedError' ||
    name === 'PermissionDeniedError' ||
    /permission denied/i.test(msg)
  ) {
    return `Permiso denegado para acceder al ${device}. Habilita el permiso en tu navegador o usa la opción de subir archivo.`;
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return `No se encontró un ${device} disponible en este dispositivo. Puedes subir un archivo directamente.`;
  }
  return `No se pudo iniciar el ${device}. Puedes cargar un archivo desde tu dispositivo.`;
}

export function AssistantDrawer({
  isOpen,
  onClose,
  movements,
  baseMonthlyBudget,
  userName,
  onUpdateUserName,
  onRegisterExpense,
}: AssistantDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `¡Hola, ${userName}! Soy tu asistente financiero. Puedes escribirme, enviarme una foto de un recibo o grabar una nota de voz para registrar tus gastos o consultar tu saldo disponible.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<PendingAttachment | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [lastFailedRequest, setLastFailedRequest] = useState<{
    text: string;
    attachment: PendingAttachment | null;
  } | null>(null);

  // Editable user name state
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(userName);

  // Audio recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);

  // Camera capture state
  const [cameraOpen, setCameraOpen] = useState(false);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const metrics = computeBudgetMetrics(movements, baseMonthlyBudget);

  useEffect(() => {
    setNameDraft(userName);
  }, [userName]);

  const stopRecordingCleanup = () => {
    if (recordingTimerRef.current !== null) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((track) => track.stop());
      audioStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
  };

  const closeCameraCleanup = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopRecordingCleanup();
      closeCameraCleanup();
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (cameraOpen) {
          closeCameraCleanup();
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 180);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [isOpen, cameraOpen, onClose]);

  useEffect(() => {
    return () => {
      stopRecordingCleanup();
      closeCameraCleanup();
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading, errorBanner, isOpen]);

  const handleSaveName = () => {
    const cleaned = nameDraft.trim();
    if (cleaned) {
      onUpdateUserName(cleaned.slice(0, 50));
    } else {
      setNameDraft(userName);
    }
    setEditingName(false);
  };

  const handleSelectImageFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setErrorBanner(null);

    if (!file.type.startsWith('image/')) {
      setErrorBanner('Selecciona un archivo de imagen válido (JPG, PNG, WEBP).');
      return;
    }
    if (file.size > 12_000_000) {
      setErrorBanner('La imagen supera el límite permitido de 12 MB.');
      return;
    }

    try {
      const prepared = await prepareImageAttachment(file);
      setPendingAttachment(prepared);
    } catch {
      setErrorBanner('No se pudo procesar la imagen seleccionada. Intenta con otra.');
    }
  };

  const handleSelectAudioFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setErrorBanner(null);

    if (!file.type.startsWith('audio/')) {
      setErrorBanner('Selecciona un archivo de audio válido (MP3, WAV, M4A, OGG, WEBM).');
      return;
    }
    if (file.size > 8_000_000) {
      setErrorBanner('El audio supera el tamaño máximo permitido (8 MB).');
      return;
    }

    try {
      const base64 = await readBlobAsBase64(file);
      const previewUrl = URL.createObjectURL(file);
      setPendingAttachment({
        kind: 'audio',
        mimeType: file.type || 'audio/mp3',
        data: base64,
        previewUrl,
        label: file.name || 'Nota de voz',
      });
    } catch {
      setErrorBanner('No se pudo leer el archivo de audio seleccionado.');
    }
  };

  const handleToggleRecording = async () => {
    setErrorBanner(null);

    if (isRecording) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorBanner(
        'Tu navegador no soporta grabación de audio directa. Puedes cargar una nota de voz desde tu dispositivo.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;
      audioChunksRef.current = [];

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/mp4',
      ];
      const supportedMime =
        typeof MediaRecorder !== 'undefined'
          ? preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) ?? ''
          : '';

      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const finalMime = (recorder.mimeType || supportedMime || 'audio/webm')
          .split(';')[0]
          .trim();
        const audioBlob = new Blob(audioChunksRef.current, { type: finalMime });
        const recordedDuration = recordingSeconds;
        stopRecordingCleanup();

        if (audioBlob.size === 0) {
          setErrorBanner('No se capturó audio. Intenta grabar nuevamente.');
          return;
        }
        if (audioBlob.size > 8_000_000) {
          setErrorBanner('La nota de voz es demasiado larga (máximo 8 MB).');
          return;
        }

        try {
          const base64 = await readBlobAsBase64(audioBlob);
          const previewUrl = URL.createObjectURL(audioBlob);
          setPendingAttachment({
            kind: 'audio',
            mimeType: finalMime,
            data: base64,
            previewUrl,
            label: `Nota de voz (${formatDuration(Math.max(1, recordedDuration))})`,
          });
        } catch {
          setErrorBanner('No se pudo procesar la nota de voz grabada.');
        }
      };

      recorder.start(250);
      setIsRecording(true);
      setRecordingSeconds(0);
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      stopRecordingCleanup();
      setErrorBanner(getMediaPermissionMessage(err, 'micrófono'));
    }
  };

  const handleOpenCamera = async () => {
    setErrorBanner(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorBanner(
        'La cámara en vivo no está disponible aquí. Usa el botón de imagen para subir una foto o recibo.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      cameraStreamRef.current = stream;
      setCameraOpen(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch (err) {
      closeCameraCleanup();
      setErrorBanner(getMediaPermissionMessage(err, 'cámara'));
    }
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setErrorBanner('La cámara aún se está iniciando. Intenta de nuevo en un segundo.');
      return;
    }

    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setErrorBanner('No se pudo capturar la fotografía.');
      closeCameraCleanup();
      return;
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    const base64 = dataUrl.split(',')[1] ?? '';

    closeCameraCleanup();
    setPendingAttachment({
      kind: 'image',
      mimeType: 'image/jpeg',
      data: base64,
      previewUrl: dataUrl,
      label: 'Foto de recibo / gasto',
    });
  };

  const sendMessage = async (
    rawText: string,
    attachmentOverride?: PendingAttachment | null,
    options?: { isRetry?: boolean }
  ) => {
    const trimmed = rawText.trim();
    const activeAttachment =
      attachmentOverride !== undefined ? attachmentOverride : pendingAttachment;

    if ((!trimmed && !activeAttachment) || isLoading) return;

    setErrorBanner(null);
    setLastFailedRequest(null);

    if (!options?.isRetry) {
      const displayLabel =
        trimmed ||
        (activeAttachment?.kind === 'image'
          ? `📷 ${activeAttachment.label}`
          : `🎙️ ${activeAttachment?.label ?? 'Nota de voz'}`);

      const userMsg: ChatMessage = {
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        text: displayLabel,
        attachmentPreview: activeAttachment
          ? {
              kind: activeAttachment.kind,
              previewUrl: activeAttachment.previewUrl,
              label: activeAttachment.label,
            }
          : undefined,
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setPendingAttachment(null);
    }

    setIsLoading(true);

    try {
      const historyPayload = messages
        .filter((m) => m.id !== 'welcome')
        .slice(-8)
        .map((m) => ({
          role: m.role === 'assistant' ? ('model' as const) : ('user' as const),
          text: m.transcript ? `${m.text}\n[Transcripción]: ${m.transcript}` : m.text,
        }));

      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: trimmed,
          attachment: activeAttachment
            ? {
                kind: activeAttachment.kind,
                mimeType: activeAttachment.mimeType,
                data: activeAttachment.data,
              }
            : null,
          history: historyPayload,
          budgetContext: {
            userName,
            baseMonthlyBudget: metrics.baseMonthlyBudget,
            totalIncome: metrics.totalIncome,
            effectiveBudget: metrics.monthlyBudget,
            totalSpent: metrics.totalSpent,
            availableBalance: metrics.availableBalance,
            spentPercentage: metrics.spentPercentage,
            todayISO: TODAY_ISO,
            recentMovements: movements.slice(0, 6).map((item) => ({
              type: item.type,
              description: item.description,
              category: item.category,
              amount: item.amount,
              dateISO: item.dateISO,
            })),
          },
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        reply?: string;
        transcript?: string | null;
        registeredExpense?: {
          amount: number;
          date: string;
          description: string;
          category: string;
        } | null;
        error?: string;
        detail?: string;
        code?: number;
      } | null;

      if (!response.ok) {
        const statusCode = payload?.code || response.status;
        setErrorBanner(
          getSpecificErrorMessage(statusCode, payload?.error, payload?.detail)
        );
        setLastFailedRequest({ text: trimmed, attachment: activeAttachment ?? null });
        return;
      }

      const rawExpense = payload?.registeredExpense;
      let validRegistered: AssistantRegisteredExpense | null = null;

      if (
        rawExpense &&
        typeof rawExpense.amount === 'number' &&
        Number.isFinite(rawExpense.amount) &&
        rawExpense.amount > 0 &&
        typeof rawExpense.description === 'string' &&
        typeof rawExpense.date === 'string'
      ) {
        const safeCategory: ExpenseCategory = isValidExpenseCategory(rawExpense.category)
          ? rawExpense.category
          : 'Ropa y compras personales';

        validRegistered = {
          amount: Math.round(rawExpense.amount),
          date: rawExpense.date,
          description: rawExpense.description,
          category: safeCategory,
        };

        onRegisterExpense({
          amount: validRegistered.amount,
          dateISO: validRegistered.date,
          description: validRegistered.description,
          category: validRegistered.category,
        });
      }

      const assistantMsg: ChatMessage = {
        id: `ast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        text: payload?.reply?.trim() || 'Listo, he procesado tu solicitud.',
        transcript: payload?.transcript ?? null,
        registeredExpense: validRegistered,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setErrorBanner(
        'No se pudo establecer conexión con el servidor del asistente. Verifica tu red e intenta nuevamente.'
      );
      setLastFailedRequest({ text: trimmed, attachment: activeAttachment ?? null });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void sendMessage(input);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="assistant-drawer-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            aria-hidden="true"
          />

          {/* Slide-over Drawer Panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="relative z-10 w-full max-w-md h-full bg-[#10122A] border-l border-white/[0.1] shadow-2xl shadow-black/60 flex flex-col"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-white/[0.08] bg-[#141736]/90 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#5B3DF5]/20 border border-[#7C5CFF]/40 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4.5 h-4.5 text-[#A78BFA]" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="assistant-drawer-title"
                    className="font-display text-base font-bold text-white truncate"
                  >
                    Asistente de Presupuesto
                  </h2>
                  <p className="text-xs text-slate-400 truncate">
                    Texto, recibos en imagen o notas de voz
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar asistente"
                className="w-8 h-8 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Live Budget & User Name Context Bar */}
            <div className="px-5 py-3 bg-[#151839] border-b border-white/[0.06] space-y-2.5">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0E1025] border border-white/[0.06] px-3 py-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <User className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" aria-hidden="true" />
                  {editingName ? (
                    <input
                      type="text"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSaveName();
                        }
                      }}
                      maxLength={50}
                      autoFocus
                      aria-label="Tu nombre"
                      className="bg-transparent border-b border-[#7C5CFF] text-xs font-semibold text-white outline-none w-36 py-0.5"
                    />
                  ) : (
                    <span className="text-xs text-slate-300 truncate">
                      Hola, <strong className="text-white font-semibold">{userName}</strong>
                    </span>
                  )}
                </div>

                {editingName ? (
                  <button
                    type="button"
                    onClick={handleSaveName}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#34D399] hover:text-emerald-200 cursor-pointer shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Guardar</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingName(true)}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white cursor-pointer shrink-0"
                  >
                    <Pencil className="w-3 h-3" aria-hidden="true" />
                    <span>Cambiar</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-[#0E1025] border border-white/[0.06] px-3 py-2">
                  <span className="block text-[11px] text-slate-400">Saldo disponible</span>
                  <span
                    className={`text-sm font-bold tabular-nums ${
                      metrics.isPositiveBalance ? 'text-[#34D399]' : 'text-rose-400'
                    }`}
                  >
                    {formatCOP(metrics.availableBalance)}
                  </span>
                </div>
                <div className="rounded-xl bg-[#0E1025] border border-white/[0.06] px-3 py-2">
                  <span className="block text-[11px] text-slate-400">Total gastado</span>
                  <span className="text-sm font-bold text-white tabular-nums">
                    {formatCOP(metrics.totalSpent)}
                  </span>
                </div>
              </div>
            </div>

            {/* Inline Camera Capture Modal */}
            {cameraOpen && (
              <div className="px-5 py-3 bg-[#0D0F24] border-b border-[#7C5CFF]/30 space-y-2.5">
                <div className="relative rounded-xl overflow-hidden bg-black border border-white/[0.1] aspect-video">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeCameraCleanup}
                    className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-slate-200 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleCapturePhoto}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#5B3DF5] hover:bg-[#6D52FF] text-xs font-semibold text-white cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tomar foto</span>
                  </button>
                </div>
              </div>
            )}

            {/* Conversation History */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        isUser
                          ? 'bg-[#5B3DF5] text-white rounded-br-sm shadow-md shadow-[#5B3DF5]/20'
                          : 'bg-[#181B3D] text-slate-100 border border-white/[0.08] rounded-bl-sm'
                      }`}
                    >
                      {msg.attachmentPreview?.kind === 'image' && (
                        <div className="mb-2.5 rounded-xl overflow-hidden border border-white/20 bg-black/30">
                          <img
                            src={msg.attachmentPreview.previewUrl}
                            alt={msg.attachmentPreview.label}
                            className="max-h-48 w-full object-cover"
                          />
                        </div>
                      )}

                      {msg.attachmentPreview?.kind === 'audio' && (
                        <div className="mb-2.5 rounded-xl bg-black/25 border border-white/15 px-3 py-2 space-y-1.5">
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-white/90">
                            <FileAudio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{msg.attachmentPreview.label}</span>
                          </div>
                          <audio
                            controls
                            src={msg.attachmentPreview.previewUrl}
                            className="w-full h-8"
                          />
                        </div>
                      )}

                      {msg.transcript && (
                        <div className="mb-2 rounded-lg bg-[#0F122B] border border-white/[0.08] px-2.5 py-1.5 text-xs text-slate-300">
                          <span className="font-semibold text-[#C4B5FD]">Transcripción: </span>
                          <span>“{msg.transcript}”</span>
                        </div>
                      )}

                      <p className="whitespace-pre-line">{msg.text}</p>

                      {msg.registeredExpense && (
                        <div className="mt-3 rounded-xl bg-[#0F122B] border border-[#14B88A]/40 p-3 flex items-center gap-3">
                          <CategoryIcon
                            category={msg.registeredExpense.category}
                            type="expense"
                            size="sm"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#34D399]">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Gasto registrado</span>
                            </div>
                            <p className="text-xs font-medium text-white truncate mt-0.5">
                              {msg.registeredExpense.description}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {msg.registeredExpense.category} · {msg.registeredExpense.date}
                            </p>
                          </div>
                          <span className="text-xs font-bold text-white tabular-nums shrink-0">
                            {formatCOP(msg.registeredExpense.amount)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {isLoading && (
                <div className="flex items-start" role="status" aria-live="polite">
                  <div className="rounded-2xl rounded-bl-sm bg-[#181B3D] border border-white/[0.08] px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-slate-300">
                    <span>Escribiendo</span>
                    <span className="inline-flex items-center gap-1" aria-hidden="true">
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[#A78BFA] animate-bounce"
                        style={{ animationDelay: '0ms' }}
                      />
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[#A78BFA] animate-bounce"
                        style={{ animationDelay: '150ms' }}
                      />
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[#A78BFA] animate-bounce"
                        style={{ animationDelay: '300ms' }}
                      />
                    </span>
                  </div>
                </div>
              )}

              {errorBanner && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-500/12 border border-rose-400/35 px-4 py-3 text-xs sm:text-sm text-rose-100 space-y-2"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="leading-relaxed">{errorBanner}</p>
                  </div>
                  {lastFailedRequest && (
                    <button
                      type="button"
                      onClick={() =>
                        void sendMessage(lastFailedRequest.text, lastFailedRequest.attachment, {
                          isRetry: true,
                        })
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-200 hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reintentar</span>
                    </button>
                  )}
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Quick Suggestion Chips */}
            <div className="px-5 pt-2 pb-2 border-t border-white/[0.06] bg-[#121531]/80 flex flex-wrap gap-1.5">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  disabled={isLoading}
                  onClick={() => void sendMessage(suggestion, null)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#1A1E45] hover:bg-[#232859] border border-white/[0.08] text-[11px] font-medium text-slate-300 hover:text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {suggestion}
                </button>
              ))}
            </div>

            {/* Pending Attachment Preview */}
            {pendingAttachment && (
              <div className="px-4 py-2.5 bg-[#131634] border-t border-white/[0.08] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {pendingAttachment.kind === 'image' ? (
                    <img
                      src={pendingAttachment.previewUrl}
                      alt={pendingAttachment.label}
                      className="w-11 h-11 rounded-lg object-cover border border-white/15 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-[#5B3DF5]/25 border border-[#7C5CFF]/40 flex items-center justify-center shrink-0">
                      <FileAudio className="w-4 h-4 text-[#C4B5FD]" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-white truncate">
                      {pendingAttachment.label}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {pendingAttachment.kind === 'image'
                        ? 'Imagen lista para analizar'
                        : 'Audio listo para transcribir'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setPendingAttachment(null)}
                  aria-label="Quitar archivo adjunto"
                  className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-slate-300 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Recording Indicator Bar */}
            {isRecording && (
              <div className="px-4 py-2 bg-rose-500/15 border-t border-rose-400/30 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-rose-200">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                  <span>Grabando nota de voz... {formatDuration(recordingSeconds)}</span>
                </div>
                <button
                  type="button"
                  onClick={handleToggleRecording}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-600 text-xs font-semibold text-white cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                  <span>Detener</span>
                </button>
              </div>
            )}

            {/* Composer Form */}
            <form
              onSubmit={handleSubmit}
              className="p-3.5 bg-[#141736] border-t border-white/[0.08] space-y-2.5"
            >
              {/* Hidden file inputs */}
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                onChange={handleSelectImageFile}
                className="hidden"
              />
              <input
                ref={audioInputRef}
                type="file"
                accept="audio/*"
                onChange={handleSelectAudioFile}
                className="hidden"
              />

              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Escribe, sube recibo o graba voz..."
                  disabled={isLoading || isRecording}
                  maxLength={1000}
                  aria-label="Escribe un mensaje para el asistente"
                  className="flex-1 h-11 rounded-xl bg-[#0D0F24] border border-white/[0.1] focus:border-[#7C5CFF] px-3.5 text-sm text-white placeholder:text-slate-500 outline-none transition-colors disabled:opacity-60"
                />

                <button
                  type="submit"
                  disabled={isLoading || isRecording || (!input.trim() && !pendingAttachment)}
                  aria-label="Enviar mensaje"
                  className="h-11 w-11 rounded-xl bg-[#5B3DF5] hover:bg-[#6D52FF] disabled:bg-[#2B2F5E] disabled:text-slate-500 text-white flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0 shadow-md shadow-[#5B3DF5]/25"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* Multimodal Action Toolbar */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isLoading || isRecording}
                  onClick={() => imageInputRef.current?.click()}
                  title="Subir ticket, recibo o captura"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1A1E45] hover:bg-[#232859] border border-white/[0.08] text-[11px] font-medium text-slate-300 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#A78BFA]" aria-hidden="true" />
                  <span>Recibo / Imagen</span>
                </button>

                <button
                  type="button"
                  disabled={isLoading || isRecording}
                  onClick={() => void handleOpenCamera()}
                  title="Tomar foto con cámara"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1A1E45] hover:bg-[#232859] border border-white/[0.08] text-[11px] font-medium text-slate-300 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Camera className="w-3.5 h-3.5 text-[#A78BFA]" aria-hidden="true" />
                  <span>Cámara</span>
                </button>

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => void handleToggleRecording()}
                  title={isRecording ? 'Detener grabación' : 'Grabar nota de voz'}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                    isRecording
                      ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                      : 'bg-[#1A1E45] hover:bg-[#232859] border-white/[0.08] text-slate-300 hover:text-white'
                  }`}
                >
                  {isRecording ? (
                    <>
                      <Square className="w-3 h-3 fill-current text-rose-400" aria-hidden="true" />
                      <span>Detener</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
                      <span>Grabar voz</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isLoading || isRecording}
                  onClick={() => audioInputRef.current?.click()}
                  title="Cargar nota de voz"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1A1E45] hover:bg-[#232859] border border-white/[0.08] text-[11px] font-medium text-slate-300 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  <FileAudio className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
                  <span>Audio</span>
                </button>
              </div>
            </form>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
