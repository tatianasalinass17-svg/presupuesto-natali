import { AlertCircle, ArrowLeft, CheckCircle2, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { FormEvent, useMemo, useState } from 'react';
import {
  ExpenseItem,
  INCOME_CATEGORIES,
  IncomeCategory,
  PAYMENT_METHODS,
  PaymentMethod,
  TODAY_ISO,
  computeBudgetMetrics,
  formatCOP,
} from '../data/budgetData';

interface RegisterIncomeViewProps {
  movements: ExpenseItem[];
  baseBudget: number;
  onCancel: () => void;
  onSaveIncome: (payload: {
    amount: number;
    description: string;
    category: IncomeCategory;
    dateISO: string;
    paymentMethod: PaymentMethod;
    notes: string;
  }) => void;
}

const DESCRIPTION_EXAMPLES = [
  'Salario',
  'Freelance',
  'Venta de computador',
  'Bonificación',
  'Reembolso',
];

const QUICK_INCOME_AMOUNTS = [250000, 500000, 850000, 1500000, 2500000];

export function RegisterIncomeView({
  movements,
  baseBudget,
  onCancel,
  onSaveIncome,
}: RegisterIncomeViewProps) {
  const [amountInput, setAmountInput] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [category, setCategory] = useState<IncomeCategory | ''>('Salario');
  const [dateISO, setDateISO] = useState<string>(TODAY_ISO);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>('Cuenta bancaria');
  const [notes, setNotes] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);

  const [errors, setErrors] = useState<{
    amount?: string;
    description?: string;
    category?: string;
    dateISO?: string;
    paymentMethod?: string;
  }>({});

  const {
    monthlyBudget: currentEffectiveBudget,
    availableBalance: currentAvailableBalance,
    totalSpent,
  } = useMemo(() => computeBudgetMetrics(movements, baseBudget), [movements, baseBudget]);

  // Formato automático de moneda colombiana mientras el usuario escribe
  const parsedAmount = useMemo(() => {
    const trimmed = amountInput.trim();
    if (!trimmed) return 0;
    if (trimmed.startsWith('-')) return -1;
    const digits = trimmed.replace(/[^\d]/g, '');
    if (!digits) return 0;
    return Number.parseInt(digits, 10);
  }, [amountInput]);

  const projectedBudget = currentEffectiveBudget + Math.max(0, parsedAmount);
  const projectedBalance = currentAvailableBalance + Math.max(0, parsedAmount);
  const projectedSpentPct = Math.round((totalSpent / Math.max(1, projectedBudget)) * 100);

  const handleAmountChange = (raw: string) => {
    if (raw.includes('-')) {
      setErrors((prev) => ({
        ...prev,
        amount: 'No se permiten valores negativos. Ingresa un monto mayor a $0.',
      }));
      return;
    }

    const digits = raw.replace(/[^\d]/g, '');
    if (!digits) {
      setAmountInput('');
      setErrors((prev) => ({ ...prev, amount: undefined }));
      return;
    }

    const num = Number.parseInt(digits, 10);
    const formatted = num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    setAmountInput(`$${formatted}`);
    setErrors((prev) => ({ ...prev, amount: undefined }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const nextErrors: typeof errors = {};

    if (parsedAmount < 0) {
      nextErrors.amount = 'No se permiten valores negativos.';
    } else if (!parsedAmount || parsedAmount <= 0) {
      nextErrors.amount = 'Por favor ingresa un valor mayor a $0 COP.';
    } else if (parsedAmount > 500000000) {
      nextErrors.amount = 'El valor ingresado supera el límite permitido.';
    }

    if (!description.trim()) {
      nextErrors.description = 'La descripción es obligatoria (ej. Salario, Freelance).';
    } else if (description.trim().length < 2) {
      nextErrors.description = 'Escribe al menos 2 caracteres para describir el ingreso.';
    }

    if (!category) {
      nextErrors.category = 'Selecciona una categoría para el ingreso.';
    }

    if (!dateISO) {
      nextErrors.dateISO = 'Selecciona la fecha en que recibiste el ingreso.';
    }

    if (!paymentMethod) {
      nextErrors.paymentMethod = 'Selecciona el medio de pago.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setIsSaving(true);
    setTimeout(() => {
      onSaveIncome({
        amount: parsedAmount,
        description: description.trim(),
        category: category as IncomeCategory,
        dateISO,
        paymentMethod: paymentMethod as PaymentMethod,
        notes: notes.trim(),
      });
    }, 320);
  };

  return (
    <section aria-labelledby="registrar-ingreso-titulo" className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#181B3D] border border-white/[0.08] text-sm font-medium text-slate-100 hover:bg-[#1F234D] hover:border-white/[0.16] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
        >
          <ArrowLeft className="w-4 h-4 text-[#A78BFA]" aria-hidden="true" />
          <span>Volver al Dashboard</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Form Card */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-8 rounded-2xl bg-gradient-to-b from-[#181B3E] to-[#131532] border border-white/[0.08] shadow-xl shadow-black/25 p-6 sm:p-7 space-y-6"
        >
          <div>
            <h2
              id="registrar-ingreso-titulo"
              className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight"
            >
              Registrar Nuevo Ingreso
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Registra cualquier ingreso recibido este mes para aumentar automáticamente tu presupuesto disponible.
            </p>
          </div>

          {/* 💰 Valor del ingreso (obligatorio) */}
          <div className="space-y-2.5">
            <label htmlFor="ingreso-valor" className="block text-sm font-medium text-slate-200">
              💰 Valor del ingreso <span className="text-rose-400">*</span>
            </label>
            <div className="relative">
              <input
                id="ingreso-valor"
                type="text"
                inputMode="numeric"
                autoFocus
                placeholder="$850.000"
                value={amountInput}
                onChange={(e) => handleAmountChange(e.target.value)}
                aria-invalid={Boolean(errors.amount)}
                className={`w-full pl-4 pr-16 py-3.5 rounded-xl bg-[#10122A] border text-xl sm:text-2xl font-bold text-white tabular-nums placeholder:text-slate-600 focus:outline-none focus:ring-2 transition-colors ${
                  errors.amount
                    ? 'border-rose-500/80 focus:ring-rose-500/40'
                    : 'border-white/[0.12] focus:border-[#5B3DF5] focus:ring-[#5B3DF5]/35'
                }`}
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                COP
              </span>
            </div>
            {errors.amount && (
              <p className="flex items-center gap-1.5 text-xs text-rose-400" role="alert">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.amount}</span>
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {QUICK_INCOME_AMOUNTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleAmountChange(preset.toString())}
                  className="px-3 py-1.5 rounded-lg bg-[#212550] hover:bg-[#5B3DF5]/35 border border-white/[0.07] hover:border-[#5B3DF5]/50 text-xs font-medium text-slate-200 tabular-nums transition-all cursor-pointer"
                >
                  ${preset.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                </button>
              ))}
            </div>
          </div>

          {/* 📝 Descripción */}
          <div className="space-y-2">
            <label htmlFor="ingreso-descripcion" className="block text-sm font-medium text-slate-200">
              📝 Descripción <span className="text-rose-400">*</span>
            </label>
            <input
              id="ingreso-descripcion"
              type="text"
              maxLength={70}
              placeholder="Ej. Salario, Freelance, Venta de computador, Bonificación..."
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description) {
                  setErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
              aria-invalid={Boolean(errors.description)}
              className={`w-full px-3.5 py-2.5 rounded-xl bg-[#10122A] border text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 transition-colors ${
                errors.description
                  ? 'border-rose-500/80 focus:ring-rose-500/40'
                  : 'border-white/[0.12] focus:border-[#5B3DF5] focus:ring-[#5B3DF5]/35'
              }`}
            />
            {errors.description && (
              <p className="flex items-center gap-1.5 text-xs text-rose-400" role="alert">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.description}</span>
              </p>
            )}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {DESCRIPTION_EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => {
                    setDescription(ex);
                    if (errors.description) {
                      setErrors((prev) => ({ ...prev, description: undefined }));
                    }
                  }}
                  className="px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-white/[0.09] text-[11px] text-slate-300 transition-colors cursor-pointer"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>

          {/* 📂 Categoría, 📅 Fecha, 🏦 Medio de pago */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label htmlFor="ingreso-categoria" className="block text-sm font-medium text-slate-200">
                📂 Categoría <span className="text-rose-400">*</span>
              </label>
              <select
                id="ingreso-categoria"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value as IncomeCategory);
                  if (errors.category) setErrors((prev) => ({ ...prev, category: undefined }));
                }}
                aria-invalid={Boolean(errors.category)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#10122A] border border-white/[0.12] text-sm text-white focus:outline-none focus:border-[#5B3DF5] focus:ring-2 focus:ring-[#5B3DF5]/35"
              >
                {INCOME_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat} className="bg-[#141634] text-white">
                    {cat}
                  </option>
                ))}
              </select>
              {errors.category && (
                <p className="text-xs text-rose-400" role="alert">
                  {errors.category}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="ingreso-fecha" className="block text-sm font-medium text-slate-200">
                📅 Fecha del ingreso <span className="text-rose-400">*</span>
              </label>
              <input
                id="ingreso-fecha"
                type="date"
                value={dateISO}
                onChange={(e) => {
                  setDateISO(e.target.value);
                  if (errors.dateISO) setErrors((prev) => ({ ...prev, dateISO: undefined }));
                }}
                aria-invalid={Boolean(errors.dateISO)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#10122A] border border-white/[0.12] text-sm text-white tabular-nums focus:outline-none focus:border-[#5B3DF5] focus:ring-2 focus:ring-[#5B3DF5]/35 [color-scheme:dark]"
              />
              {errors.dateISO && (
                <p className="text-xs text-rose-400" role="alert">
                  {errors.dateISO}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="ingreso-medio" className="block text-sm font-medium text-slate-200">
                🏦 Medio de pago <span className="text-rose-400">*</span>
              </label>
              <select
                id="ingreso-medio"
                value={paymentMethod}
                onChange={(e) => {
                  setPaymentMethod(e.target.value as PaymentMethod);
                  if (errors.paymentMethod) {
                    setErrors((prev) => ({ ...prev, paymentMethod: undefined }));
                  }
                }}
                aria-invalid={Boolean(errors.paymentMethod)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#10122A] border border-white/[0.12] text-sm text-white focus:outline-none focus:border-[#5B3DF5] focus:ring-2 focus:ring-[#5B3DF5]/35"
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method} className="bg-[#141634] text-white">
                    {method}
                  </option>
                ))}
              </select>
              {errors.paymentMethod && (
                <p className="text-xs text-rose-400" role="alert">
                  {errors.paymentMethod}
                </p>
              )}
            </div>
          </div>

          {/* 📝 Observaciones (opcional) */}
          <div className="space-y-2">
            <label htmlFor="ingreso-observaciones" className="block text-sm font-medium text-slate-200">
              📝 Observaciones <span className="text-xs font-normal text-slate-400">(opcional)</span>
            </label>
            <textarea
              id="ingreso-observaciones"
              rows={3}
              maxLength={250}
              placeholder="Notas adicionales sobre este ingreso..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#10122A] border border-white/[0.12] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#5B3DF5] focus:ring-2 focus:ring-[#5B3DF5]/35 resize-none"
            />
          </div>

          {/* Action Buttons */}
          <div className="pt-3 flex flex-wrap items-center justify-end gap-3 border-t border-white/[0.07]">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSaving}
              className="px-5 py-2.5 rounded-xl bg-slate-700/60 hover:bg-slate-600/70 border border-white/[0.08] text-sm font-medium text-slate-200 hover:text-white transition-all cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <motion.button
              type="submit"
              disabled={isSaving}
              whileTap={{ scale: 0.97 }}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#5B3DF5] hover:bg-[#6D52FF] text-sm font-semibold text-white shadow-lg shadow-[#5B3DF5]/30 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5] disabled:opacity-90"
            >
              {isSaving ? (
                <>
                  <Sparkles className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Guardar ingreso</span>
                </>
              )}
            </motion.button>
          </div>
        </form>

        {/* Live Impact Summary Card */}
        <aside className="lg:col-span-4 rounded-2xl bg-gradient-to-b from-[#171A3C] to-[#131532] border border-white/[0.08] shadow-xl shadow-black/20 p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <span className="text-lg" aria-hidden="true">
              💵
            </span>
            <h3 className="font-display text-base font-semibold text-white">
              Impacto en tu presupuesto
            </h3>
          </div>

          <div className="space-y-3 text-sm tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Presupuesto actual</span>
              <span className="font-medium text-slate-200">
                {formatCOP(currentEffectiveBudget)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Saldo disponible actual</span>
              <span className="font-medium text-slate-200">
                {formatCOP(currentAvailableBalance)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Nuevo ingreso</span>
              <span className="font-semibold text-[#14B88A]">
                +{formatCOP(Math.max(0, parsedAmount))}
              </span>
            </div>

            <div className="pt-3 border-t border-white/[0.07] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-300 font-medium">Nuevo presupuesto</span>
                <span className="font-semibold text-white">{formatCOP(projectedBudget)}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-white">Nuevo saldo disponible</span>
                <span
                  className={`text-base font-bold ${
                    projectedBalance < 0 ? 'text-rose-400' : 'text-[#14B88A]'
                  }`}
                >
                  {formatCOP(projectedBalance)}
                </span>
              </div>
              <p
                className={`text-right text-xs font-medium ${
                  projectedBalance < 0 ? 'text-rose-400' : 'text-[#14B88A]'
                }`}
              >
                {projectedBalance < 0 ? 'Balance negativo' : 'Balance positivo'}
              </p>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
              <span>Nuevo % gastado del presupuesto</span>
              <span className="font-semibold text-white">{projectedSpentPct}%</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#242854] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#5B3DF5] to-[#987BFF] transition-all duration-200"
                style={{ width: `${Math.min(100, projectedSpentPct)}%` }}
              />
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
