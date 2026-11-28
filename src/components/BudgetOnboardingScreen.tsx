import {
  AlertCircle,
  ArrowRight,
  LogOut,
  Sparkles,
  User,
  Wallet,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { formatCOP } from '../data/budgetData';

interface BudgetOnboardingScreenProps {
  initialName: string;
  email: string | null;
  onComplete: (payload: { displayName: string; monthlyBudget: number }) => Promise<void>;
  onSignOut: () => Promise<void>;
}

const PRESET_BUDGETS = [1500000, 2500000, 3200000, 5000000];

export function BudgetOnboardingScreen({
  initialName,
  email,
  onComplete,
  onSignOut,
}: BudgetOnboardingScreenProps) {
  const [displayName, setDisplayName] = useState(initialName);
  const [budgetRaw, setBudgetRaw] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedBudget = Number(budgetRaw.replace(/[^\d]/g, '')) || 0;

  const handleBudgetChange = (value: string) => {
    const digits = value.replace(/[^\d]/g, '');
    setBudgetRaw(digits);
    setError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const trimmedName = displayName.trim() || initialName || 'Usuario';
    if (parsedBudget <= 0) {
      setError('Ingresa un presupuesto mensual mayor a $0 COP para comenzar.');
      return;
    }

    setSubmitting(true);
    try {
      await onComplete({
        displayName: trimmedName.slice(0, 60),
        monthlyBudget: Math.round(parsedBudget),
      });
    } catch {
      setError('No pudimos guardar tu presupuesto inicial. Intenta de nuevo.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0E21] text-slate-100 relative overflow-hidden flex items-center justify-center px-4 py-10">
      <div
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[340px] rounded-full bg-[#5B3DF5]/16 blur-3xl"
        aria-hidden="true"
      />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="relative z-10 w-full max-w-lg rounded-2xl bg-gradient-to-b from-[#171A3C] to-[#131532] border border-white/[0.09] shadow-2xl shadow-black/45 p-6 sm:p-8 space-y-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#5B3DF5]/20 border border-[#7C5CFF]/40 flex items-center justify-center shrink-0">
              <Wallet className="w-6 h-6 text-[#A78BFA]" aria-hidden="true" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#34D399]">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cuenta nueva · Empieza desde cero</span>
              </span>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white mt-0.5">
                ¿Cuál es tu presupuesto mensual?
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void onSignOut()}
            title="Cerrar sesión"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-slate-300 hover:text-white cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Salir</span>
          </button>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed">
          {email ? (
            <>
              Estás ingresando por primera vez con{' '}
              <span className="font-semibold text-white">{email}</span>. Define tu presupuesto
              base del mes para calcular tu saldo disponible desde hoy.
            </>
          ) : (
            'Define tu presupuesto base del mes para empezar a controlar tus gastos desde cero.'
          )}
        </p>

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-rose-500/12 border border-rose-400/35 px-3.5 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-rose-100"
          >
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
            <p>{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="onboarding-name"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              ¿Cómo te gustaría que te llamemos?
            </label>
            <div className="relative">
              <User
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="onboarding-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Tu nombre"
                maxLength={60}
                className="w-full h-11 rounded-xl bg-[#0D0F24] border border-white/[0.1] focus:border-[#7C5CFF] pl-10 pr-3.5 text-sm text-white placeholder:text-slate-500 outline-none transition-colors"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="onboarding-budget"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Presupuesto mensual (COP)
            </label>
            <div className="relative">
              <span className="text-sm font-semibold text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2">
                $
              </span>
              <input
                id="onboarding-budget"
                type="text"
                inputMode="numeric"
                value={
                  budgetRaw
                    ? Number(budgetRaw).toLocaleString('es-CO')
                    : ''
                }
                onChange={(e) => handleBudgetChange(e.target.value)}
                placeholder="Ej: 3.200.000"
                autoFocus
                className="w-full h-12 rounded-xl bg-[#0D0F24] border border-white/[0.12] focus:border-[#7C5CFF] pl-8 pr-16 text-lg font-bold text-white tabular-nums placeholder:text-slate-500 placeholder:font-normal outline-none transition-colors"
              />
              <span className="text-xs font-semibold text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2">
                COP
              </span>
            </div>

            {parsedBudget > 0 && (
              <p className="mt-1.5 text-xs text-[#34D399] font-medium tabular-nums">
                Presupuesto inicial: {formatCOP(parsedBudget)}
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              {PRESET_BUDGETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setBudgetRaw(String(preset));
                    setError(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                    parsedBudget === preset
                      ? 'bg-[#5B3DF5]/25 border-[#7C5CFF] text-white'
                      : 'bg-[#1A1E45] hover:bg-[#232859] border-white/[0.08] text-slate-300'
                  }`}
                >
                  {formatCOP(preset)}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-xl bg-[#5B3DF5] hover:bg-[#6D52FF] border border-[#7C5CFF]/40 text-sm font-semibold text-white shadow-lg shadow-[#5B3DF5]/25 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <span>{submitting ? 'Guardando presupuesto...' : 'Guardar y entrar al dashboard'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </motion.div>
    </div>
  );
}
