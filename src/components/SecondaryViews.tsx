import { ArrowLeft, ChevronRight, Plus, ReceiptText } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CATEGORIES_ORDER,
  CURRENT_DAY,
  DAYS_IN_MONTH,
  ExpenseCategory,
  ExpenseItem,
  buildCategoryBreakdown,
  buildDailySeries,
  formatCOP,
} from '../data/budgetData';
import { CategoryIcon } from './CategoryIcon';

interface MovementsViewProps {
  expenses: ExpenseItem[];
  onBackToSummary: () => void;
  onSelectExpense: (expense: ExpenseItem) => void;
  onRegisterExpense: () => void;
}

type MovementFilter = 'Todas' | 'Ingresos' | ExpenseCategory;

export function MovementsView({
  expenses,
  onBackToSummary,
  onSelectExpense,
  onRegisterExpense,
}: MovementsViewProps) {
  const [filter, setFilter] = useState<MovementFilter>('Todas');

  const hasRegisteredExpenses = useMemo(
    () => expenses.some((item) => item.type === 'expense'),
    [expenses]
  );

  const chronologicalMovements = useMemo(() => {
    const base =
      filter === 'Todas'
        ? expenses
        : filter === 'Ingresos'
        ? expenses.filter((e) => e.type === 'income')
        : expenses.filter((e) => e.type === 'expense' && e.category === filter);

    return [...base].sort((a, b) => {
      if (b.day !== a.day) return b.day - a.day;
      return (b.timestampMs ?? 0) - (a.timestampMs ?? 0);
    });
  }, [expenses, filter]);

  const filteredNet = useMemo(
    () =>
      chronologicalMovements.reduce(
        (sum, item) => (item.type === 'income' ? sum + item.amount : sum - item.amount),
        0
      ),
    [chronologicalMovements]
  );

  const filteredTotalAmount = useMemo(
    () => chronologicalMovements.reduce((sum, item) => sum + item.amount, 0),
    [chronologicalMovements]
  );

  // Versión vacía de Movimientos cuando no hay ningún gasto registrado
  if (!hasRegisteredExpenses) {
    return (
      <section aria-labelledby="movimientos-vacio-titulo" className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToSummary}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#A78BFA] hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Volver al resumen</span>
          </button>
        </div>

        <div className="rounded-2xl bg-gradient-to-b from-[#171A3C] to-[#131532] border border-white/[0.08] px-6 py-14 sm:py-16 text-center flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-[#232652] border border-[#7C5CFF]/25 flex items-center justify-center mb-5">
            <ReceiptText className="w-7 h-7 text-[#A78BFA]" strokeWidth={1.8} aria-hidden="true" />
          </div>

          <h2
            id="movimientos-vacio-titulo"
            className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight"
          >
            Tus gastos van a vivir aquí
          </h2>
          <p className="mt-2 max-w-md text-sm text-slate-400 leading-relaxed">
            cada vez que pagues algo, lo registras y aparece en esta lista
          </p>

          <button
            type="button"
            onClick={onRegisterExpense}
            className="mt-7 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#5B3DF5] hover:bg-[#6D52FF] border border-[#7C5CFF]/40 text-sm font-semibold text-white shadow-lg shadow-[#5B3DF5]/25 transition-all cursor-pointer active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
          >
            <Plus className="w-4 h-4" strokeWidth={2.4} aria-hidden="true" />
            <span>Registrar gasto</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="movimientos-mes-titulo" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToSummary}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#A78BFA] hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Volver al resumen</span>
        </button>
        <p className="text-sm text-slate-400 tabular-nums">
          {chronologicalMovements.length}{' '}
          {chronologicalMovements.length === 1 ? 'movimiento' : 'movimientos'} ·{' '}
          {filter === 'Todas' ? (
            <>
              Balance filtrado:{' '}
              <span className="font-semibold text-white">{formatCOP(filteredNet)}</span>
            </>
          ) : (
            <>
              Total:{' '}
              <span
                className={`font-semibold ${
                  filter === 'Ingresos' ? 'text-[#14B88A]' : 'text-white'
                }`}
              >
                {filter === 'Ingresos'
                  ? `+${formatCOP(filteredTotalAmount)}`
                  : formatCOP(filteredTotalAmount)}
              </span>
            </>
          )}
        </p>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setFilter('Todas')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-full border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            filter === 'Todas'
              ? 'bg-[#5B3DF5] text-white border-[#5B3DF5]'
              : 'bg-[#171A3C] text-slate-300 border-white/[0.08] hover:text-white'
          }`}
        >
          Todas
        </button>
        <button
          type="button"
          onClick={() => setFilter('Ingresos')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-full border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            filter === 'Ingresos'
              ? 'bg-[#10B981] text-white border-[#10B981]'
              : 'bg-[#171A3C] text-[#14B88A] border-white/[0.08] hover:border-[#14B88A]/40'
          }`}
        >
          Ingresos
        </button>
        {CATEGORIES_ORDER.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-full border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === cat
                ? 'bg-[#5B3DF5] text-white border-[#5B3DF5]'
                : 'bg-[#171A3C] text-slate-300 border-white/[0.08] hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-gradient-to-b from-[#171A3C] to-[#131532] border border-white/[0.08] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 id="movimientos-mes-titulo" className="font-display text-lg font-semibold text-white">
            Movimientos cronológicos del mes
          </h2>
          <span className="text-xs text-slate-400">
            Selecciona un movimiento para ver su detalle
          </span>
        </div>

        {chronologicalMovements.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            No hay movimientos registrados en esta categoría todavía.
          </p>
        ) : (
          <ul className="divide-y divide-white/[0.06]">
            {chronologicalMovements.map((movement) => {
              const isIncome = movement.type === 'income';
              const dateDisplay = movement.isToday ? 'Hoy' : movement.dateLabel;

              return (
                <li key={movement.id}>
                  <button
                    type="button"
                    onClick={() => onSelectExpense(movement)}
                    className="w-full py-3.5 px-2 -mx-2 rounded-xl hover:bg-white/[0.04] transition-colors grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1.4fr)_180px_145px_145px_20px] items-center gap-3 sm:gap-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryIcon
                        category={movement.category}
                        type={movement.type}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-100 truncate">
                          {movement.description}
                        </p>
                        <p className="sm:hidden text-xs text-slate-400 mt-0.5 tabular-nums">
                          {isIncome
                            ? `${dateDisplay} • Ingreso`
                            : `${movement.category} · ${movement.dateLabel}`}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`hidden sm:block text-xs truncate ${
                        isIncome ? 'text-[#14B88A] font-medium' : 'text-slate-400'
                      }`}
                    >
                      {isIncome ? `${movement.category} • Ingreso` : movement.category}
                    </span>
                    <time className="hidden sm:block text-xs sm:text-sm text-slate-400 tabular-nums">
                      {isIncome ? dateDisplay : movement.dateLabel}
                    </time>
                    <p
                      className={`text-sm font-semibold text-right tabular-nums whitespace-nowrap ${
                        isIncome ? 'text-[#14B88A]' : 'text-white'
                      }`}
                    >
                      {isIncome ? `+${formatCOP(movement.amount)}` : formatCOP(movement.amount)}
                    </p>
                    <ChevronRight
                      className="hidden sm:block w-4 h-4 text-slate-500"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

interface SimpleSecondaryViewProps {
  expenses: ExpenseItem[];
  onBackToSummary: () => void;
}

export function CategoriesView({ expenses, onBackToSummary }: SimpleSecondaryViewProps) {
  const totalSpent = useMemo(
    () =>
      expenses
        .filter((item) => item.type === 'expense')
        .reduce((sum, item) => sum + item.amount, 0),
    [expenses]
  );
  const breakdown = useMemo(() => buildCategoryBreakdown(expenses), [expenses]);

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToSummary}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#A78BFA] hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Volver al resumen</span>
        </button>
        <p className="text-sm text-slate-400 tabular-nums">
          Total gastado: <span className="font-semibold text-white">{formatCOP(totalSpent)}</span>
        </p>
      </div>

      <div className="rounded-2xl bg-gradient-to-b from-[#171A3C] to-[#131532] border border-white/[0.08] p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-white mb-5">
          Gastos por categoría
        </h2>

        <div className="space-y-5">
          {breakdown.map((item) => (
            <div key={item.category} className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <CategoryIcon category={item.category} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">
                      {item.category}
                    </p>
                    <p className="text-xs text-slate-400 tabular-nums">
                      {item.count} {item.count === 1 ? 'registro' : 'registros'} ·{' '}
                      {item.percentageOfSpent}% del total gastado
                    </p>
                  </div>
                </div>
                <p className="text-sm sm:text-base font-semibold text-white tabular-nums shrink-0">
                  {formatCOP(item.total)}
                </p>
              </div>
              <div className="w-full h-2 rounded-full bg-[#242854] overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${item.percentageOfSpent}%`,
                    backgroundColor: item.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CalendarView({ expenses, onBackToSummary }: SimpleSecondaryViewProps) {
  const dailySeries = useMemo(() => buildDailySeries(expenses), [expenses]);

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToSummary}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#A78BFA] hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Volver al resumen</span>
        </button>
        <p className="text-sm text-slate-400 tabular-nums">
          Noviembre 2026 · Día {CURRENT_DAY} de {DAYS_IN_MONTH}
        </p>
      </div>

      <div className="rounded-2xl bg-gradient-to-b from-[#171A3C] to-[#131532] border border-white/[0.08] p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-white mb-4">
          Calendario diario de gastos
        </h2>

        <div className="grid grid-cols-7 gap-2 text-center text-xs font-medium text-slate-400 mb-2">
          <span>Dom</span>
          <span>Lun</span>
          <span>Mar</span>
          <span>Mié</span>
          <span>Jue</span>
          <span>Vie</span>
          <span>Sáb</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
          {dailySeries.map((d) => (
            <div
              key={d.day}
              className={`rounded-xl border p-2.5 min-h-[76px] flex flex-col justify-between ${
                d.isFuture
                  ? 'bg-[#10122A]/50 border-white/[0.04] opacity-55'
                  : 'bg-[#1A1E44]/70 border-white/[0.08]'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200 tabular-nums">{d.day}</span>
                <span className="text-[10px] text-slate-400 sm:hidden">{d.weekdayLabel}</span>
              </div>
              {d.isFuture ? (
                <span className="text-[11px] text-slate-500">Próximo</span>
              ) : (
                <p className="text-xs font-semibold text-[#A78BFA] tabular-nums truncate">
                  {formatCOP(d.amount).replace(' COP', '')}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
