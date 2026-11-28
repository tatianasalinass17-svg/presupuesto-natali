import { ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import {
  CATEGORIES_ORDER,
  CURRENT_DAY,
  ExpenseCategory,
  ExpenseItem,
  computeBudgetMetrics,
  formatCOP,
} from '../data/budgetData';
import { CategoryIcon } from './CategoryIcon';

interface RegisterExpenseViewProps {
  expenses: ExpenseItem[];
  monthlyBudget: number;
  onCancel: () => void;
  onSaveExpense: (payload: {
    amount: number;
    category: ExpenseCategory;
    description: string;
    day: number;
  }) => void;
}

const QUICK_AMOUNTS = [15000, 25000, 50000, 100000, 150000];

const DESCRIPTION_SUGGESTIONS: Record<ExpenseCategory, string[]> = {
  'Alimentación': ['Almuerzo', 'Supermercado', 'Café y panadería'],
  'Transporte': ['Pasaje bus', 'Recarga movilidad', 'Trayecto urbano'],
  'Servicios públicos': ['Energía eléctrica', 'Internet hogar', 'Acueducto'],
  'Ropa y compras personales': ['Aseo personal', 'Prenda de vestir', 'Farmacia'],
  'Entretenimiento y ocio': ['Cine', 'Salida con amigos', 'Evento cultural'],
};

export function RegisterExpenseView({
  expenses,
  monthlyBudget,
  onCancel,
  onSaveExpense,
}: RegisterExpenseViewProps) {
  const [amountInput, setAmountInput] = useState<string>('');
  const [category, setCategory] = useState<ExpenseCategory>('Alimentación');
  const [description, setDescription] = useState<string>('');
  const [day, setDay] = useState<number>(CURRENT_DAY);
  const [errors, setErrors] = useState<{
    amount?: string;
    description?: string;
    day?: string;
  }>({});

  const {
    monthlyBudget: effectiveBudget,
    availableBalance,
    totalSpent,
  } = useMemo(
    () => computeBudgetMetrics(expenses, monthlyBudget),
    [expenses, monthlyBudget]
  );

  // Parse digits cleanly so users can type e.g. "28000" or "28.000"
  const parsedAmount = useMemo(() => {
    const digits = amountInput.replace(/[^\d]/g, '');
    if (!digits) return 0;
    return Number.parseInt(digits, 10);
  }, [amountInput]);

  const projectedBalance = availableBalance - parsedAmount;
  const projectedSpent = totalSpent + parsedAmount;
  const projectedSpentPct = Math.round((projectedSpent / Math.max(1, effectiveBudget)) * 100);

  const handleAmountChange = (raw: string) => {
    const digits = raw.replace(/[^\d]/g, '');
    if (!digits) {
      setAmountInput('');
      if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
      return;
    }
    const num = Number.parseInt(digits, 10);
    setAmountInput(num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'));
    if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    const nextErrors: { amount?: string; description?: string; day?: string } = {};

    if (!parsedAmount || parsedAmount <= 0) {
      nextErrors.amount = 'Ingresa un monto válido mayor a $0 COP.';
    } else if (parsedAmount > 50000000) {
      nextErrors.amount = 'El monto ingresado excede el límite permitido.';
    }

    const cleanDesc = description.trim();
    if (cleanDesc.length < 2) {
      nextErrors.description = 'Escribe una breve descripción (mínimo 2 caracteres).';
    }

    if (!Number.isInteger(day) || day < 1 || day > CURRENT_DAY) {
      nextErrors.day = `Selecciona un día válido entre el 1 y el ${CURRENT_DAY} de noviembre.`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSaveExpense({
      amount: parsedAmount,
      category,
      description: cleanDesc,
      day,
    });
  };

  const daysOptions = Array.from({ length: CURRENT_DAY }, (_, i) => CURRENT_DAY - i);

  return (
    <section aria-labelledby="registrar-gasto-titulo" className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#181B3D] border border-white/[0.08] text-sm font-medium text-slate-100 hover:bg-[#1F234D] hover:border-white/[0.16] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C5CFF]"
        >
          <ArrowLeft className="w-4 h-4 text-[#A78BFA]" aria-hidden="true" />
          <span>Volver al Dashboard</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Fast <30s Registration Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-8 rounded-2xl bg-gradient-to-b from-[#181B3E] to-[#131532] border border-white/[0.08] p-6 sm:p-7 space-y-6"
        >
          <div>
            <h2
              id="registrar-gasto-titulo"
              className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight"
            >
              Registrar nuevo gasto
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Ingresa monto, categoría y concepto para actualizar tu saldo al instante.
            </p>
          </div>

          {/* 1. Monto (COP) */}
          <div className="space-y-2.5">
            <label htmlFor="gasto-monto" className="block text-sm font-medium text-slate-200">
              1. Monto pagado (COP)
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-400">
                $
              </span>
              <input
                id="gasto-monto"
                type="text"
                inputMode="numeric"
                autoFocus
                placeholder="0"
                value={amountInput}
                onChange={(e) => handleAmountChange(e.target.value)}
                aria-invalid={Boolean(errors.amount)}
                className={`w-full pl-9 pr-16 py-3.5 rounded-xl bg-[#10122A] border text-xl sm:text-2xl font-bold text-white tabular-nums placeholder:text-slate-600 focus:outline-none focus:ring-2 transition-colors ${
                  errors.amount
                    ? 'border-rose-500/80 focus:ring-rose-500/40'
                    : 'border-white/[0.12] focus:border-[#7C5CFF] focus:ring-[#7C5CFF]/35'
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

            {/* Quick Tap Presets */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {QUICK_AMOUNTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleAmountChange(preset.toString())}
                  className="px-3 py-1.5 rounded-lg bg-[#212550] hover:bg-[#2B3066] border border-white/[0.07] text-xs font-medium text-slate-200 tabular-nums transition-colors cursor-pointer"
                >
                  ${preset.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Categoría */}
          <div className="space-y-2.5">
            <span className="block text-sm font-medium text-slate-200">
              2. Categoría
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CATEGORIES_ORDER.map((cat) => {
                const selected = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#7C5CFF]/20 border-[#8E76FF] text-white'
                        : 'bg-[#10122A]/80 border-white/[0.08] text-slate-300 hover:border-white/[0.18] hover:text-white'
                    }`}
                  >
                    <CategoryIcon category={cat} size="sm" />
                    <span className="text-sm font-medium truncate">{cat}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Descripción y Fecha */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-8 space-y-2">
              <label htmlFor="gasto-descripcion" className="block text-sm font-medium text-slate-200">
                3. Descripción del gasto
              </label>
              <input
                id="gasto-descripcion"
                type="text"
                maxLength={60}
                placeholder="Ej. Almuerzo, supermercado, transporte..."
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
                    : 'border-white/[0.12] focus:border-[#7C5CFF] focus:ring-[#7C5CFF]/35'
                }`}
              />
              {errors.description && (
                <p className="flex items-center gap-1.5 text-xs text-rose-400" role="alert">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.description}</span>
                </p>
              )}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {DESCRIPTION_SUGGESTIONS[category].map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => {
                      setDescription(suggestion);
                      if (errors.description) {
                        setErrors((prev) => ({ ...prev, description: undefined }));
                      }
                    }}
                    className="px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-white/[0.09] text-[11px] text-slate-300 transition-colors cursor-pointer"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>

            <div className="sm:col-span-4 space-y-2">
              <label htmlFor="gasto-fecha" className="block text-sm font-medium text-slate-200">
                4. Fecha
              </label>
              <select
                id="gasto-fecha"
                value={day}
                onChange={(e) => setDay(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#10122A] border border-white/[0.12] text-sm text-white tabular-nums focus:outline-none focus:border-[#7C5CFF] focus:ring-2 focus:ring-[#7C5CFF]/35"
              >
                {daysOptions.map((d) => (
                  <option key={d} value={d} className="bg-[#141634] text-white">
                    {d} nov. 2026 {d === CURRENT_DAY ? '(Hoy)' : ''}
                  </option>
                ))}
              </select>
              {errors.day && (
                <p className="text-xs text-rose-400" role="alert">
                  {errors.day}
                </p>
              )}
            </div>
          </div>

          {/* Primary Save Action */}
          <div className="pt-2 flex flex-wrap items-center justify-end gap-3 border-t border-white/[0.07]">
            <button
              type="button"
              onClick={onCancel}
              className="px-5 py-2.5 rounded-xl bg-transparent border border-white/[0.1] text-sm font-medium text-slate-300 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#5E42E8] hover:from-[#8C70FF] hover:to-[#6E54F0] text-sm font-semibold text-white shadow-lg shadow-[#5E42E8]/25 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C5CFF]"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>Guardar gasto</span>
            </button>
          </div>
        </form>

        {/* Live Impact Summary Card */}
        <aside className="lg:col-span-4 rounded-2xl bg-gradient-to-b from-[#171A3C] to-[#131532] border border-white/[0.08] p-5 sm:p-6 space-y-5">
          <h3 className="font-display text-base font-semibold text-white">
            Impacto en tu mes
          </h3>

          <div className="space-y-3 text-sm tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Saldo actual</span>
              <span className="font-medium text-slate-200">{formatCOP(availableBalance)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Nuevo gasto</span>
              <span className="font-semibold text-[#A78BFA]">
                − {formatCOP(parsedAmount)}
              </span>
            </div>
            <div className="pt-3 border-t border-white/[0.07] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-white">Saldo resultante</span>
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
              <span>Uso proyectado del presupuesto</span>
              <span
                className={`font-semibold ${
                  projectedBalance < 0 ? 'text-rose-400' : 'text-white'
                }`}
              >
                {projectedSpentPct}%
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#242854] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  projectedBalance < 0
                    ? 'bg-gradient-to-r from-rose-600 to-amber-500'
                    : 'bg-gradient-to-r from-[#5D3FD3] to-[#987BFF]'
                }`}
                style={{ width: `${Math.min(100, projectedSpentPct)}%` }}
              />
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
