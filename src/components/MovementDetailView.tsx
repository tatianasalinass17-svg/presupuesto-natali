import {
  ArrowLeft,
  Calendar,
  Clock,
  CreditCard,
  FileText,
  Hash,
  Layers,
  Pencil,
  PieChart,
} from 'lucide-react';
import { ExpenseItem, computeBudgetMetrics, formatCOP } from '../data/budgetData';
import { CategoryIcon } from './CategoryIcon';

interface MovementDetailViewProps {
  expense: ExpenseItem | null;
  allExpenses: ExpenseItem[];
  monthlyBudget: number;
  onBack: () => void;
}

export function MovementDetailView({
  expense,
  allExpenses,
  monthlyBudget,
  onBack,
}: MovementDetailViewProps) {
  // Detalle vacío: texto suave sin botón
  if (!expense) {
    return (
      <section aria-label="Detalle vacío" className="py-4">
        <div className="rounded-2xl bg-gradient-to-b from-[#181B3E] to-[#131532] border border-white/[0.08] px-6 py-16 text-center">
          <p className="text-sm sm:text-base text-slate-400 font-normal">
            Selecciona un gasto en Movimientos para ver el detalle
          </p>
        </div>
      </section>
    );
  }

  const isIncome = expense.type === 'income';
  const { totalSpent, monthlyBudget: effectiveBudget } = computeBudgetMetrics(
    allExpenses,
    monthlyBudget
  );
  const pctOfBudget = ((expense.amount / Math.max(1, effectiveBudget)) * 100)
    .toFixed(1)
    .replace('.', ',');
  const pctOfSpent =
    !isIncome && totalSpent > 0
      ? ((expense.amount / totalSpent) * 100).toFixed(1).replace('.', ',')
      : '0,0';

  return (
    <section aria-labelledby="detalle-gasto-titulo" className="space-y-5">
      {/* Top Action Bar: Volver + Editar (sin funcionalidad) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#181B3D] border border-white/[0.08] text-sm font-medium text-slate-100 hover:bg-[#1F234D] hover:border-white/[0.16] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C5CFF]"
        >
          <ArrowLeft className="w-4 h-4 text-[#A78BFA]" aria-hidden="true" />
          <span>Volver</span>
        </button>

        <button
          type="button"
          aria-disabled="true"
          title="Edición disponible próximamente"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#181B3D] border border-white/[0.1] text-sm font-medium text-slate-300 opacity-75 cursor-not-allowed"
        >
          <Pencil className="w-4 h-4 text-slate-400" aria-hidden="true" />
          <span>Editar</span>
        </button>
      </div>

      {/* Main Detail Card */}
      <article className="rounded-2xl bg-gradient-to-b from-[#181B3E] to-[#131532] border border-white/[0.08] p-6 sm:p-8 space-y-7">
        {/* Hero Amount & Description */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5 pb-6 border-b border-white/[0.07]">
          <div className="flex items-start sm:items-center gap-4">
            <CategoryIcon category={expense.category} type={expense.type} />
            <div>
              <p className="text-xs font-medium text-slate-400">
                {isIncome ? 'Detalle del ingreso' : 'Detalle del gasto'}
              </p>
              <h2
                id="detalle-gasto-titulo"
                className="mt-1 font-display text-xl sm:text-2xl font-bold text-white tracking-tight"
              >
                {expense.description}
              </h2>
              <p className={`mt-1 text-sm ${isIncome ? 'text-[#14B88A]' : 'text-slate-400'}`}>
                {expense.category} {isIncome ? '· Ingreso' : ''}
              </p>
            </div>
          </div>

          <div className="sm:text-right shrink-0">
            <p className="text-xs font-medium text-slate-400">
              {isIncome ? 'Valor recibido' : 'Monto registrado'}
            </p>
            <p
              className={`mt-1 font-display text-2xl sm:text-3xl font-bold tabular-nums ${
                isIncome ? 'text-[#14B88A]' : 'text-white'
              }`}
            >
              {isIncome ? `+${formatCOP(expense.amount)}` : formatCOP(expense.amount)}
            </p>
          </div>
        </div>

        {/* Complete Structured Fields */}
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <div className="rounded-xl bg-[#10122A]/65 border border-white/[0.06] p-4">
            <dt className="flex items-center gap-2 text-xs font-medium text-slate-400">
              <Layers className="w-3.5 h-3.5 text-[#8E76FF]" aria-hidden="true" />
              <span>Categoría</span>
            </dt>
            <dd className="mt-2 text-sm font-semibold text-white">{expense.category}</dd>
          </div>

          <div className="rounded-xl bg-[#10122A]/65 border border-white/[0.06] p-4">
            <dt className="flex items-center gap-2 text-xs font-medium text-slate-400">
              <Calendar className="w-3.5 h-3.5 text-[#8E76FF]" aria-hidden="true" />
              <span>Fecha del movimiento</span>
            </dt>
            <dd className="mt-2 text-sm font-semibold text-white tabular-nums">
              {expense.weekdayLabel}, {expense.dateLabel}
            </dd>
          </div>

          <div className="rounded-xl bg-[#10122A]/65 border border-white/[0.06] p-4">
            <dt className="flex items-center gap-2 text-xs font-medium text-slate-400">
              <Clock className="w-3.5 h-3.5 text-[#8E76FF]" aria-hidden="true" />
              <span>Hora / Registro</span>
            </dt>
            <dd className="mt-2 text-sm font-semibold text-white tabular-nums">
              {expense.createdAtLabel ?? 'Registrado en el mes'}
            </dd>
          </div>

          {expense.paymentMethod && (
            <div className="rounded-xl bg-[#10122A]/65 border border-white/[0.06] p-4">
              <dt className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <CreditCard className="w-3.5 h-3.5 text-[#14B88A]" aria-hidden="true" />
                <span>Medio de pago</span>
              </dt>
              <dd className="mt-2 text-sm font-semibold text-white">{expense.paymentMethod}</dd>
            </div>
          )}

          <div className="rounded-xl bg-[#10122A]/65 border border-white/[0.06] p-4">
            <dt className="flex items-center gap-2 text-xs font-medium text-slate-400">
              <PieChart className="w-3.5 h-3.5 text-[#14B88A]" aria-hidden="true" />
              <span>
                {isIncome ? 'Aporte al presupuesto total' : 'Peso en el presupuesto mensual'}
              </span>
            </dt>
            <dd className="mt-2 text-sm font-semibold text-white tabular-nums">
              {pctOfBudget}% de {formatCOP(effectiveBudget)}
            </dd>
          </div>

          {!isIncome && (
            <div className="rounded-xl bg-[#10122A]/65 border border-white/[0.06] p-4">
              <dt className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <PieChart className="w-3.5 h-3.5 text-[#8E76FF]" aria-hidden="true" />
                <span>Participación en gastos del mes</span>
              </dt>
              <dd className="mt-2 text-sm font-semibold text-white tabular-nums">
                {pctOfSpent}% del total gastado
              </dd>
            </div>
          )}

          <div className="rounded-xl bg-[#10122A]/65 border border-white/[0.06] p-4">
            <dt className="flex items-center gap-2 text-xs font-medium text-slate-400">
              <Hash className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span>Referencia interna</span>
            </dt>
            <dd className="mt-2 text-sm font-mono text-slate-300 uppercase">
              {expense.id}
            </dd>
          </div>

          {expense.notes && (
            <div className="sm:col-span-2 lg:col-span-3 rounded-xl bg-[#10122A]/65 border border-white/[0.06] p-4">
              <dt className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <FileText className="w-3.5 h-3.5 text-[#8E76FF]" aria-hidden="true" />
                <span>Observaciones</span>
              </dt>
              <dd className="mt-2 text-sm text-slate-200 whitespace-pre-line leading-relaxed">
                {expense.notes}
              </dd>
            </div>
          )}
        </dl>
      </article>
    </section>
  );
}
