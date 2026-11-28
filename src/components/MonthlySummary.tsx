import {
  AlertTriangle,
  BarChart2,
  Check,
  CircleDollarSign,
  Pencil,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { FormEvent, KeyboardEvent, useEffect, useState } from 'react';
import { ExpenseItem, computeBudgetMetrics, formatCOP } from '../data/budgetData';

interface MonthlySummaryProps {
  expenses: ExpenseItem[];
  monthlyBudget: number;
  onUpdateBudget: (newBudget: number) => void;
}

function formatAmountNumber(amount: number): string {
  const rounded = Math.round(amount);
  const absFormatted = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return rounded < 0 ? `-$${absFormatted}` : `$${absFormatted}`;
}

function formatDigitsInput(num: number): string {
  return Math.round(num)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function MonthlySummary({
  expenses,
  monthlyBudget,
  onUpdateBudget,
}: MonthlySummaryProps) {
  const {
    baseMonthlyBudget,
    monthlyBudget: effectiveBudget,
    totalIncome,
    totalSpent,
    availableBalance,
    isPositiveBalance,
    spentPercentage,
    availablePercentage,
  } = computeBudgetMetrics(expenses, monthlyBudget);

  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState(() => formatDigitsInput(monthlyBudget));
  const [budgetError, setBudgetError] = useState<string | null>(null);

  useEffect(() => {
    if (!isEditingBudget) {
      setBudgetInput(formatDigitsInput(monthlyBudget));
    }
  }, [monthlyBudget, isEditingBudget]);

  const startEditing = () => {
    setBudgetInput(formatDigitsInput(monthlyBudget));
    setBudgetError(null);
    setIsEditingBudget(true);
  };

  const cancelEditing = () => {
    setBudgetInput(formatDigitsInput(monthlyBudget));
    setBudgetError(null);
    setIsEditingBudget(false);
  };

  const handleBudgetInputChange = (raw: string) => {
    const digits = raw.replace(/[^\d]/g, '');
    if (!digits) {
      setBudgetInput('');
      setBudgetError(null);
      return;
    }
    const parsed = Number.parseInt(digits, 10);
    setBudgetInput(formatDigitsInput(parsed));
    setBudgetError(null);
  };

  const commitBudget = () => {
    const digits = budgetInput.replace(/[^\d]/g, '');
    if (!digits) {
      setBudgetError('Ingresa un monto mayor a $0 COP.');
      return;
    }
    const parsed = Number.parseInt(digits, 10);
    if (!parsed || parsed <= 0) {
      setBudgetError('El presupuesto debe ser mayor a $0 COP.');
      return;
    }
    if (parsed > 100000000) {
      setBudgetError('Ingresa un valor menor o igual a $100.000.000 COP.');
      return;
    }
    onUpdateBudget(parsed);
    setBudgetError(null);
    setIsEditingBudget(false);
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    commitBudget();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      cancelEditing();
    }
  };

  return (
    <section aria-labelledby="resumen-mensual-titulo" className="space-y-4">
      <h2 id="resumen-mensual-titulo" className="sr-only">
        Resumen financiero del mes
      </h2>

      {/* 3 KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 xl:gap-5">
        {/* Card 1: Saldo disponible del mes + Estado de cuenta */}
        <article
          className={`relative overflow-hidden rounded-2xl border px-5 py-5 flex items-center gap-4 transition-colors ${
            isPositiveBalance
              ? 'bg-gradient-to-br from-[#191C3F] to-[#141634] border-white/[0.08]'
              : 'bg-gradient-to-br from-[#2A162B] to-[#1B1328] border-rose-500/45'
          }`}
        >
          <div
            className={`w-13 h-13 sm:w-14 sm:h-14 rounded-full flex items-center justify-center shrink-0 border ${
              isPositiveBalance
                ? 'bg-[#292664]/90 border-[#7C5CFF]/25'
                : 'bg-rose-500/20 border-rose-400/35'
            }`}
          >
            {isPositiveBalance ? (
              <Wallet className="w-6 h-6 text-[#C4B5FD]" strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-6 h-6 text-rose-300" strokeWidth={2} aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 relative z-10">
            <p className="text-xs sm:text-[13px] text-slate-400 font-medium">
              Saldo disponible del mes
            </p>
            <p
              className={`mt-1 font-display text-2xl xl:text-[26px] font-bold tracking-tight tabular-nums leading-tight ${
                isPositiveBalance ? 'text-white' : 'text-rose-300'
              }`}
            >
              {formatAmountNumber(availableBalance)}{' '}
              <span
                className={`text-sm sm:text-base font-semibold ${
                  isPositiveBalance ? 'text-slate-200' : 'text-rose-200/90'
                }`}
              >
                COP
              </span>
            </p>
            <p className="mt-1.5 text-xs flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
              {isPositiveBalance ? (
                <>
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#10B981]/20 text-[#14B88A] shrink-0">
                    <TrendingUp className="w-2.5 h-2.5" strokeWidth={2.5} aria-hidden="true" />
                  </span>
                  <span className="font-semibold text-[#14B88A]">Balance positivo</span>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span className="text-slate-400">
                    Queda el <strong className="text-slate-200 font-semibold">{availablePercentage}%</strong>
                  </span>
                </>
              ) : (
                <>
                  <span className="font-semibold text-rose-400">Balance negativo</span>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span className="text-rose-200/85">
                    Excedido por {formatCOP(Math.abs(availableBalance))}
                  </span>
                </>
              )}
            </p>
          </div>
          <svg
            viewBox="0 0 180 60"
            fill="none"
            className="absolute -bottom-1 right-0 w-36 h-12 opacity-15 pointer-events-none"
            aria-hidden="true"
          >
            <path
              d="M20 60C55 20 110 42 180 8V60H20Z"
              fill={isPositiveBalance ? '#7C5CFF' : '#F43F5E'}
            />
          </svg>
        </article>

        {/* Card 2: Presupuesto disponible / mensual (Base + Ingresos) */}
        <article className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#191C3F] to-[#141634] border border-white/[0.08] px-5 py-5 flex items-center gap-4">
          <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-[#734DFF] to-[#4A28B8] flex items-center justify-center shrink-0 shadow-md shadow-[#5B35E5]/25">
            <CircleDollarSign className="w-6 h-6 text-white" strokeWidth={1.9} aria-hidden="true" />
          </div>

          <div className="min-w-0 flex-1 relative z-10">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs sm:text-[13px] text-slate-400 font-medium">
                Presupuesto mensual
              </p>
              {!isEditingBudget && (
                <button
                  type="button"
                  onClick={startEditing}
                  aria-label="Editar presupuesto mensual"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-[#5B3DF5]/30 border border-white/[0.08] hover:border-[#8E76FF]/40 text-[11px] font-medium text-[#C4B5FD] hover:text-white transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C5CFF]"
                >
                  <Pencil className="w-3 h-3" aria-hidden="true" />
                  <span>Editar</span>
                </button>
              )}
            </div>

            {isEditingBudget ? (
              <form onSubmit={handleFormSubmit} className="mt-1.5 space-y-2">
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1 min-w-0">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      $
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoFocus
                      aria-label="Nuevo presupuesto base mensual en COP"
                      value={budgetInput}
                      onChange={(e) => handleBudgetInputChange(e.target.value)}
                      onKeyDown={handleKeyDown}
                      className="w-full pl-6 pr-2 py-1.5 rounded-lg bg-[#0E1027] border border-[#5B3DF5] text-base font-bold text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#5B3DF5]/40"
                    />
                  </div>
                  <button
                    type="submit"
                    aria-label="Guardar presupuesto"
                    className="p-1.5 rounded-lg bg-[#5B3DF5] hover:bg-[#6E54F0] text-white transition-colors cursor-pointer shrink-0"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={cancelEditing}
                    aria-label="Cancelar edición"
                    className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {budgetError ? (
                  <p className="text-[11px] text-rose-400" role="alert">
                    {budgetError}
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-400">
                    Presupuesto base (Enter para guardar)
                  </p>
                )}
              </form>
            ) : (
              <>
                <p className="mt-1 font-display text-2xl xl:text-[26px] font-bold tracking-tight text-white tabular-nums leading-tight">
                  {formatAmountNumber(effectiveBudget)}{' '}
                  <span className="text-sm sm:text-base font-semibold text-slate-200">COP</span>
                </p>
                {totalIncome > 0 ? (
                  <p className="mt-1.5 text-xs text-slate-400 tabular-nums truncate">
                    Base {formatAmountNumber(baseMonthlyBudget)} + Ingresos{' '}
                    <span className="text-[#14B88A] font-medium">
                      +{formatAmountNumber(totalIncome)}
                    </span>
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs text-slate-400">
                    Monto base asignado para el mes
                  </p>
                )}
              </>
            )}
          </div>
          <svg
            viewBox="0 0 180 60"
            fill="none"
            className="absolute -bottom-1 right-0 w-36 h-12 opacity-15 pointer-events-none"
            aria-hidden="true"
          >
            <path d="M25 60C65 25 120 45 180 12V60H25Z" fill="#7C5CFF" />
          </svg>
        </article>

        {/* Card 3: Total gastado */}
        <article className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#191C3F] to-[#141634] border border-white/[0.08] px-5 py-5 flex items-center gap-4">
          <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-[#139E78] to-[#0B6652] flex items-center justify-center shrink-0 shadow-md shadow-[#10B981]/20">
            <BarChart2 className="w-6 h-6 text-white" strokeWidth={2.2} aria-hidden="true" />
          </div>
          <div className="min-w-0 relative z-10">
            <p className="text-xs sm:text-[13px] text-slate-400 font-medium">
              Total gastado
            </p>
            <p className="mt-1 font-display text-2xl xl:text-[26px] font-bold tracking-tight text-white tabular-nums leading-tight">
              {formatAmountNumber(totalSpent)}{' '}
              <span className="text-sm sm:text-base font-semibold text-slate-200">COP</span>
            </p>
            <p className="mt-1.5 text-xs text-slate-400 tabular-nums">
              Equivale al{' '}
              <strong
                className={`font-semibold ${
                  isPositiveBalance ? 'text-slate-200' : 'text-rose-400'
                }`}
              >
                {spentPercentage}%
              </strong>{' '}
              del presupuesto
            </p>
          </div>
          <svg
            viewBox="0 0 180 60"
            fill="none"
            className="absolute -bottom-1 right-0 w-36 h-12 opacity-15 pointer-events-none"
            aria-hidden="true"
          >
            <path d="M25 60C65 25 120 45 180 12V60H25Z" fill="#14B88A" />
          </svg>
        </article>
      </div>

      {/* Progress Bar & Account Status Row */}
      <div className="pt-1 space-y-2.5">
        <div
          role="progressbar"
          aria-label="Porcentaje del presupuesto gastado frente a disponible"
          aria-valuenow={Math.min(100, spentPercentage)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="w-full h-3 rounded-full bg-[#242854] overflow-hidden"
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isPositiveBalance
                ? 'bg-gradient-to-r from-[#5B3DF5] via-[#7C5CFF] to-[#987BFF]'
                : 'bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500'
            }`}
            style={{ width: `${Math.min(100, spentPercentage)}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[13px] tabular-nums">
          <div className="flex items-center gap-2">
            <span
              className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${
                isPositiveBalance ? 'bg-[#8B6DFF]' : 'bg-rose-500'
              }`}
              aria-hidden="true"
            />
            <span className="text-slate-200 font-medium">
              Gastado:{' '}
              <strong
                className={`font-semibold ${
                  isPositiveBalance ? 'text-white' : 'text-rose-400'
                }`}
              >
                {spentPercentage}%
              </strong>
            </span>
            <span className="text-slate-400">({formatCOP(totalSpent)})</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                isPositiveBalance ? 'text-[#14B88A]' : 'text-rose-400'
              }`}
            >
              {isPositiveBalance ? (
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full bg-[#14B88A] shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                Estado de cuenta: {isPositiveBalance ? 'Balance positivo' : 'Balance negativo'}
              </span>
            </span>

            <span className="text-slate-500" aria-hidden="true">·</span>

            {isPositiveBalance ? (
              <span className="text-slate-300">
                Disponible:{' '}
                <strong className="font-semibold text-[#14B88A]">{availablePercentage}%</strong>{' '}
                <span className="text-slate-400">({formatCOP(availableBalance)})</span>
              </span>
            ) : (
              <span className="text-rose-300">
                Déficit: <strong className="font-semibold">{formatCOP(availableBalance)}</strong>
              </span>
            )}
          </div>
        </div>

        <div className="pt-0.5 text-xs text-slate-400 space-y-0.5">
          <p>
            Cálculo del mes: Presupuesto total (base + ingresos) − Gastos registrados = Saldo disponible
          </p>
          <p className="tabular-nums text-slate-300/90">
            {formatCOP(effectiveBudget)} − {formatCOP(totalSpent)} ={' '}
            <span className={isPositiveBalance ? 'text-slate-200' : 'text-rose-400 font-medium'}>
              {formatCOP(availableBalance)}
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}
