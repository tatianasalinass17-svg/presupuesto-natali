import { ChevronRight, Clock } from 'lucide-react';
import { ExpenseItem, formatCOP } from '../data/budgetData';
import { CategoryIcon } from './CategoryIcon';

interface RecentMovementsProps {
  expenses: ExpenseItem[];
  onViewAll: () => void;
  onSelectExpense: (expense: ExpenseItem) => void;
}

export function RecentMovements({
  expenses,
  onViewAll,
  onSelectExpense,
}: RecentMovementsProps) {
  const recentFive = expenses.slice(0, 5);

  return (
    <section
      aria-labelledby="ultimos-movimientos-titulo"
      className="rounded-2xl bg-gradient-to-b from-[#171A3C] to-[#131532] border border-white/[0.08] p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-4 mb-3">
        <div className="flex items-center gap-2.5">
          <Clock className="w-5 h-5 text-[#8E76FF]" strokeWidth={2} aria-hidden="true" />
          <h2
            id="ultimos-movimientos-titulo"
            className="font-display text-base sm:text-lg font-semibold tracking-tight text-white"
          >
            Últimos Movimientos
          </h2>
        </div>

        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#A78BFA] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C5CFF]"
        >
          <span>Ver todos</span>
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <ul
        className="divide-y divide-white/[0.06]"
        aria-label="Lista de los 5 movimientos más recientes"
      >
        {recentFive.map((movement) => {
          const isIncome = movement.type === 'income';
          const dateDisplay = movement.isToday ? 'Hoy' : movement.dateLabel;

          return (
            <li key={movement.id}>
              <button
                type="button"
                onClick={() => onSelectExpense(movement)}
                className="w-full py-3 px-2 -mx-2 rounded-xl hover:bg-white/[0.04] transition-colors grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1.4fr)_160px_145px_20px] items-center gap-3 sm:gap-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C5CFF]"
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
                    <p className="sm:hidden text-xs text-slate-400 tabular-nums mt-0.5">
                      {isIncome ? `${dateDisplay} • Ingreso` : movement.dateLabel}
                    </p>
                  </div>
                </div>

                <time
                  dateTime={movement.dateISO}
                  className={`hidden sm:block text-xs sm:text-sm tabular-nums ${
                    isIncome ? 'text-[#14B88A] font-medium' : 'text-slate-400'
                  }`}
                >
                  {isIncome ? `${dateDisplay} • Ingreso` : movement.dateLabel}
                </time>

                <p
                  className={`text-sm sm:text-[15px] font-semibold text-right tabular-nums whitespace-nowrap ${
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
    </section>
  );
}
