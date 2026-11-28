import { User, onAuthStateChanged, signOut, updateProfile } from 'firebase/auth';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Plus,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { AssistantDrawer } from './components/AssistantDrawer';
import { AuthScreen } from './components/AuthScreen';
import { BudgetOnboardingScreen } from './components/BudgetOnboardingScreen';
import { DailyExpensesChart } from './components/DailyExpensesChart';
import { MonthlySummary } from './components/MonthlySummary';
import { MovementDetailView } from './components/MovementDetailView';
import { RecentMovements } from './components/RecentMovements';
import { RegisterExpenseView } from './components/RegisterExpenseView';
import { RegisterIncomeView } from './components/RegisterIncomeView';
import { CalendarView, CategoriesView, MovementsView } from './components/SecondaryViews';
import { MobileMenuButton, NavSection, Sidebar } from './components/Sidebar';
import { auth } from './firebase';
import {
  UserBudgetProfile,
  persistUserMovement,
  saveInitialUserProfile,
  subscribeUserMovements,
  subscribeUserProfile,
  updateUserDisplayName,
  updateUserMonthlyBudget,
} from './services/budgetPersistence';
import {
  CURRENT_DAY,
  DAYS_IN_MONTH,
  ExpenseCategory,
  ExpenseItem,
  IncomeCategory,
  MONTHLY_BUDGET,
  MONTH_NAME,
  PaymentMethod,
  computeBudgetMetrics,
  createExpenseItem,
  createIncomeItem,
  formatCOP,
} from './data/budgetData';

type ActiveScreen =
  | { type: 'section'; section: NavSection }
  | { type: 'register-expense' }
  | { type: 'register-income' }
  | { type: 'detail'; expenseId: string; returnTo: 'resumen' | 'movimientos' };

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [userProfile, setUserProfile] = useState<UserBudgetProfile | null>(null);
  const [firestoreError, setFirestoreError] = useState<Error | null>(null);

  const [movements, setMovements] = useState<ExpenseItem[]>([]);
  const [monthlyBudget, setMonthlyBudget] = useState<number>(MONTHLY_BUDGET);
  const [screen, setScreen] = useState<ActiveScreen>({
    type: 'section',
    section: 'resumen',
  });
  const [selectedMovementId, setSelectedMovementId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [periodPopoverOpen, setPeriodPopoverOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [userName, setUserName] = useState('Usuario');
  const [lastSavedNotice, setLastSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      // Reset all in-memory account state cleanly when switching accounts or signing out
      setMovements([]);
      setMonthlyBudget(0);
      setUserProfile(null);
      setSelectedMovementId(null);
      setLastSavedNotice(null);
      setAssistantOpen(false);
      setMobileMenuOpen(false);
      setScreen({ type: 'section', section: 'resumen' });

      if (user) {
        setProfileLoading(true);
        setUserName(user.displayName || user.email?.split('@')[0] || 'Usuario');
      } else {
        setProfileLoading(false);
        setUserName('Usuario');
      }

      setCurrentUser(user);
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!authReady || !currentUser) return;

    setProfileLoading(true);
    const unsubProfile = subscribeUserProfile(
      currentUser.uid,
      (profile) => {
        setUserProfile(profile);
        if (profile) {
          setMonthlyBudget(profile.monthlyBudget);
          setUserName(profile.displayName);
        } else {
          setMonthlyBudget(0);
          setUserName(
            currentUser.displayName || currentUser.email?.split('@')[0] || 'Usuario'
          );
        }
        setProfileLoading(false);
      },
      (err) => {
        setProfileLoading(false);
        setFirestoreError(err);
      }
    );

    const unsubMovements = subscribeUserMovements(
      currentUser.uid,
      (items) => {
        setMovements(items);
      },
      (err) => {
        setFirestoreError(err);
      }
    );

    return () => {
      unsubProfile();
      unsubMovements();
    };
  }, [authReady, currentUser]);

  if (firestoreError) {
    throw firestoreError;
  }

  const hasExpenses = movements.some((m) => m.type === 'expense');

  const activeNavSection: NavSection =
    screen.type === 'section'
      ? screen.section
      : screen.type === 'detail'
      ? 'detalle'
      : 'resumen';

  const { monthlyBudget: effectiveBudget } = computeBudgetMetrics(movements, monthlyBudget);

  const handleSelectSection = (section: NavSection) => {
    setLastSavedNotice(null);
    setScreen({ type: 'section', section });
  };

  const handleOpenDetail = (movement: ExpenseItem, returnTo: 'resumen' | 'movimientos') => {
    setLastSavedNotice(null);
    setSelectedMovementId(movement.id);
    setScreen({ type: 'detail', expenseId: movement.id, returnTo });
  };

  const handleCompleteOnboarding = async (payload: {
    displayName: string;
    monthlyBudget: number;
  }) => {
    if (!currentUser) return;
    if (payload.displayName !== currentUser.displayName) {
      await updateProfile(currentUser, { displayName: payload.displayName }).catch(() => {});
    }
    await saveInitialUserProfile(currentUser, payload, Boolean(userProfile));
    setMonthlyBudget(payload.monthlyBudget);
    setUserName(payload.displayName);
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleUpdateBudget = (newBudget: number) => {
    setMonthlyBudget(newBudget);
    setLastSavedNotice(`Presupuesto mensual actualizado a ${formatCOP(newBudget)}.`);
    if (currentUser) {
      void updateUserMonthlyBudget(currentUser.uid, newBudget).catch((err) => {
        setFirestoreError(err instanceof Error ? err : new Error(String(err)));
      });
    }
  };

  const handleUpdateUserName = (newName: string) => {
    setUserName(newName);
    if (currentUser) {
      void updateUserDisplayName(currentUser.uid, newName).catch((err) => {
        setFirestoreError(err instanceof Error ? err : new Error(String(err)));
      });
    }
  };

  const handleSaveExpense = (payload: {
    amount: number;
    category: ExpenseCategory;
    description: string;
    day: number;
  }) => {
    const newItem = createExpenseItem({
      day: payload.day,
      category: payload.category,
      description: payload.description,
      amount: payload.amount,
      createdAtLabel: 'Registrado ahora',
    });

    setMovements((prev) =>
      [newItem, ...prev].sort((a, b) => {
        if (b.dateISO !== a.dateISO) return b.dateISO.localeCompare(a.dateISO);
        return (b.timestampMs ?? 0) - (a.timestampMs ?? 0);
      })
    );
    setLastSavedNotice(`${newItem.description} (${formatCOP(newItem.amount)}) agregado al mes.`);
    setScreen({ type: 'section', section: 'resumen' });

    if (currentUser) {
      void persistUserMovement(currentUser.uid, newItem).catch((err) => {
        setFirestoreError(err instanceof Error ? err : new Error(String(err)));
      });
    }
  };

  const handleRegisterExpenseFromAssistant = (payload: {
    amount: number;
    dateISO: string;
    description: string;
    category: ExpenseCategory;
  }) => {
    const newItem = createExpenseItem({
      dateISO: payload.dateISO,
      category: payload.category,
      description: payload.description,
      amount: payload.amount,
      createdAtLabel: 'Asistente',
    });

    setMovements((prev) =>
      [newItem, ...prev].sort((a, b) => {
        if (b.dateISO !== a.dateISO) return b.dateISO.localeCompare(a.dateISO);
        return (b.timestampMs ?? 0) - (a.timestampMs ?? 0);
      })
    );
    setLastSavedNotice(
      `${newItem.description} (${formatCOP(newItem.amount)}) registrado desde el asistente.`
    );

    if (currentUser) {
      void persistUserMovement(currentUser.uid, newItem).catch((err) => {
        setFirestoreError(err instanceof Error ? err : new Error(String(err)));
      });
    }
  };

  const handleSaveIncome = (payload: {
    amount: number;
    description: string;
    category: IncomeCategory;
    dateISO: string;
    paymentMethod: PaymentMethod;
    notes: string;
  }) => {
    const newIncome = createIncomeItem(payload);

    setMovements((prev) =>
      [newIncome, ...prev].sort((a, b) => {
        if (b.dateISO !== a.dateISO) return b.dateISO.localeCompare(a.dateISO);
        return (b.timestampMs ?? 0) - (a.timestampMs ?? 0);
      })
    );
    setLastSavedNotice('✅ Ingreso registrado correctamente.');
    setScreen({ type: 'section', section: 'resumen' });

    if (currentUser) {
      void persistUserMovement(currentUser.uid, newIncome).catch((err) => {
        setFirestoreError(err instanceof Error ? err : new Error(String(err)));
      });
    }
  };

  if (!authReady || (currentUser && profileLoading)) {
    return (
      <div className="min-h-screen bg-[#0D0E21] text-slate-200 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 text-[#7C5CFF] animate-spin" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-300">Cargando tu presupuesto...</p>
      </div>
    );
  }

  if (!currentUser) {
    return <AuthScreen />;
  }

  if (!userProfile || !userProfile.budgetConfigured) {
    return (
      <BudgetOnboardingScreen
        initialName={userName}
        email={currentUser.email}
        onComplete={handleCompleteOnboarding}
        onSignOut={handleSignOut}
      />
    );
  }

  const detailMovement =
    screen.type === 'detail'
      ? movements.find((e) => e.id === screen.expenseId) ?? null
      : screen.type === 'section' && screen.section === 'detalle' && hasExpenses && selectedMovementId
      ? movements.find((e) => e.id === selectedMovementId) ?? null
      : null;

  const screenKey =
    screen.type === 'section'
      ? `section-${screen.section}-${hasExpenses ? 'data' : 'empty'}`
      : screen.type === 'detail'
      ? `detail-${screen.expenseId}`
      : screen.type;

  return (
    <div className="min-h-screen bg-[#0D0E21] text-slate-100 flex">
      {/* Left Navigation Sidebar */}
      <Sidebar
        activeSection={activeNavSection}
        onSelectSection={handleSelectSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        userName={userName}
        userEmail={currentUser.email}
        onSignOut={() => void handleSignOut()}
      />

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 relative overflow-x-hidden">
        <div
          className="pointer-events-none absolute -top-28 left-1/3 w-[520px] h-[320px] rounded-full bg-[#5B3DF5]/12 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5">
          {/* Top Header Row */}
          <header className="flex flex-wrap items-center justify-between gap-4 pb-1">
            <div className="flex items-center gap-3">
              <MobileMenuButton onClick={() => setMobileMenuOpen(true)} />
              <h1 className="font-display text-xl sm:text-[26px] font-bold tracking-tight text-white">
                Mi Presupuesto Mensual
              </h1>
            </div>

            <div className="flex items-center gap-3 sm:gap-4">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setPeriodPopoverOpen((prev) => !prev)}
                  aria-expanded={periodPopoverOpen}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#181B3D] border border-white/[0.08] text-xs sm:text-sm font-medium text-slate-100 hover:border-white/[0.16] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
                >
                  <CalendarIcon className="w-4 h-4 text-slate-300" aria-hidden="true" />
                  <span>{MONTH_NAME}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                </button>

                {periodPopoverOpen && (
                  <div className="absolute right-0 mt-2 w-52 rounded-xl bg-[#191C40] border border-white/[0.1] shadow-xl p-2 z-30">
                    <button
                      type="button"
                      onClick={() => setPeriodPopoverOpen(false)}
                      className="w-full text-left px-3 py-2 rounded-lg bg-[#5B3DF5]/25 text-xs sm:text-sm font-medium text-white flex items-center justify-between cursor-pointer"
                    >
                      <span>{MONTH_NAME}</span>
                      <span className="text-[11px] text-[#A78BFA]">Actual</span>
                    </button>
                  </div>
                )}
              </div>

              <span className="hidden sm:inline text-xs sm:text-sm font-medium text-slate-400 tabular-nums whitespace-nowrap">
                Día {CURRENT_DAY} de {DAYS_IN_MONTH}
              </span>

              <button
                type="button"
                onClick={() => setAssistantOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#5B3DF5]/18 hover:bg-[#5B3DF5]/30 border border-[#7C5CFF]/45 text-xs sm:text-sm font-semibold text-[#C4B5FD] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
              >
                <Sparkles className="w-4 h-4 text-[#A78BFA]" aria-hidden="true" />
                <span>Asistente</span>
              </button>
            </div>
          </header>

          {/* Inline Confirmation Banner */}
          {lastSavedNotice && screen.type === 'section' && screen.section === 'resumen' && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              role="status"
              className="rounded-xl bg-[#10B981]/15 border border-[#14B88A]/40 px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm text-emerald-100"
            >
              <div className="flex items-center gap-2.5">
                {!lastSavedNotice.startsWith('✅') && (
                  <CheckCircle2 className="w-4 h-4 text-[#14B88A] shrink-0" aria-hidden="true" />
                )}
                <span className="font-medium">{lastSavedNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setLastSavedNotice(null)}
                className="text-xs text-emerald-300 hover:text-white cursor-pointer shrink-0"
              >
                Cerrar
              </button>
            </motion.div>
          )}

          {/* Smooth Screen Transitions */}
          <AnimatePresence mode="wait">
            <motion.div
              key={screenKey}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
            >
              {/* Screen 1: Dashboard (Resumen) - Versión vacía o con datos */}
              {screen.type === 'section' && screen.section === 'resumen' && (
                <main>
                  <MonthlySummary
                    expenses={movements}
                    monthlyBudget={monthlyBudget}
                    onUpdateBudget={handleUpdateBudget}
                  />

                  {!hasExpenses ? (
                    /* Dashboard vacío integrado dentro del dashboard principal */
                    <section
                      aria-labelledby="dashboard-vacio-titulo"
                      className="mt-7 rounded-2xl bg-gradient-to-b from-[#171A3C] to-[#131532] border border-white/[0.08] shadow-lg shadow-black/20 px-6 py-12 sm:py-14 text-center flex flex-col items-center"
                    >
                      <div className="w-14 h-14 rounded-2xl bg-[#232652] border border-[#7C5CFF]/25 flex items-center justify-center mb-5">
                        <Wallet
                          className="w-7 h-7 text-[#A78BFA]"
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                      </div>

                      <h2
                        id="dashboard-vacio-titulo"
                        className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight"
                      >
                        Aún no hay gastos este mes
                      </h2>
                      <p className="mt-2 max-w-md text-sm text-slate-400 leading-relaxed">
                        Registra el primero y empieza a ver en qué se va la plata
                      </p>

                      <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setLastSavedNotice(null);
                            setScreen({ type: 'register-expense' });
                          }}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#5B3DF5] hover:bg-[#6D52FF] border border-[#7C5CFF]/40 text-sm font-semibold text-white shadow-lg shadow-[#5B3DF5]/25 transition-all whitespace-nowrap cursor-pointer active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
                        >
                          <Plus className="w-4 h-4 shrink-0" strokeWidth={2.4} aria-hidden="true" />
                          <span>Registrar tu primer gasto</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setLastSavedNotice(null);
                            setScreen({ type: 'register-income' });
                          }}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#132C33] hover:bg-[#173A43] border border-[#14B88A]/45 text-sm font-semibold text-[#34D399] hover:text-emerald-200 transition-all whitespace-nowrap cursor-pointer active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14B88A]"
                        >
                          <TrendingUp
                            className="w-4 h-4 shrink-0"
                            strokeWidth={2.2}
                            aria-hidden="true"
                          />
                          <span>Registrar nuevo ingreso</span>
                        </button>
                      </div>
                    </section>
                  ) : (
                    /* Versión normal del Dashboard cuando hay gastos registrados */
                    <>
                      <section
                        aria-labelledby="acciones-rapidas-titulo"
                        className="mt-7 mb-6 flex justify-center"
                      >
                        <div className="w-full sm:w-auto rounded-2xl bg-gradient-to-b from-[#171A3C]/90 to-[#131532]/90 border border-white/[0.08] shadow-lg shadow-black/20 px-5 py-4 sm:px-7 sm:py-4">
                          <h2
                            id="acciones-rapidas-titulo"
                            className="text-xs font-medium text-slate-400 text-center tracking-wide mb-3"
                          >
                            Acciones rápidas
                          </h2>
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                setLastSavedNotice(null);
                                setScreen({ type: 'register-income' });
                              }}
                              className="w-full sm:w-[228px] h-11 inline-flex items-center justify-center gap-2 px-5 rounded-xl bg-[#132C33] hover:bg-[#173A43] border border-[#14B88A]/45 text-xs sm:text-sm font-semibold text-[#34D399] hover:text-emerald-200 shadow-md shadow-emerald-950/25 transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14B88A]"
                            >
                              <TrendingUp
                                className="w-4 h-4 shrink-0"
                                strokeWidth={2.2}
                                aria-hidden="true"
                              />
                              <span>Registrar nuevo ingreso</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setLastSavedNotice(null);
                                setScreen({ type: 'register-expense' });
                              }}
                              className="w-full sm:w-[228px] h-11 inline-flex items-center justify-center gap-2 px-5 rounded-xl bg-[#5B3DF5] hover:bg-[#6D52FF] border border-[#7C5CFF]/40 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-[#5B3DF5]/25 transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3DF5]"
                            >
                              <Plus
                                className="w-4 h-4 shrink-0"
                                strokeWidth={2.4}
                                aria-hidden="true"
                              />
                              <span>Registrar nuevo gasto</span>
                            </button>
                          </div>
                        </div>
                      </section>

                      <div className="space-y-5">
                        <DailyExpensesChart
                          expenses={movements}
                          monthlyBudget={effectiveBudget}
                        />
                        <RecentMovements
                          expenses={movements}
                          onViewAll={() => handleSelectSection('movimientos')}
                          onSelectExpense={(movement) => handleOpenDetail(movement, 'resumen')}
                        />
                      </div>
                    </>
                  )}
                </main>
              )}

              {/* Screen 2: Movimientos (Chronological list or empty state) */}
              {screen.type === 'section' && screen.section === 'movimientos' && (
                <main>
                  <MovementsView
                    expenses={movements}
                    onBackToSummary={() => handleSelectSection('resumen')}
                    onSelectExpense={(movement) => handleOpenDetail(movement, 'movimientos')}
                    onRegisterExpense={() => {
                      setLastSavedNotice(null);
                      setScreen({ type: 'register-expense' });
                    }}
                  />
                </main>
              )}

              {/* Screen 3: Detalle del Movimiento (o versión vacía sin botón) */}
              {(screen.type === 'detail' ||
                (screen.type === 'section' && screen.section === 'detalle')) && (
                <main>
                  <MovementDetailView
                    expense={detailMovement}
                    allExpenses={movements}
                    monthlyBudget={monthlyBudget}
                    onBack={() =>
                      setScreen({
                        type: 'section',
                        section: screen.type === 'detail' ? screen.returnTo : 'movimientos',
                      })
                    }
                  />
                </main>
              )}

              {/* Screen 4: Registrar Nuevo Gasto */}
              {screen.type === 'register-expense' && (
                <main>
                  <RegisterExpenseView
                    expenses={movements}
                    monthlyBudget={monthlyBudget}
                    onCancel={() => handleSelectSection('resumen')}
                    onSaveExpense={handleSaveExpense}
                  />
                </main>
              )}

              {/* Screen 5: Registrar Nuevo Ingreso */}
              {screen.type === 'register-income' && (
                <main>
                  <RegisterIncomeView
                    movements={movements}
                    baseBudget={monthlyBudget}
                    onCancel={() => handleSelectSection('resumen')}
                    onSaveIncome={handleSaveIncome}
                  />
                </main>
              )}

              {/* Auxiliary Sidebar Views */}
              {screen.type === 'section' && screen.section === 'categorias' && (
                <main>
                  <CategoriesView
                    expenses={movements}
                    onBackToSummary={() => handleSelectSection('resumen')}
                  />
                </main>
              )}

              {screen.type === 'section' && screen.section === 'calendario' && (
                <main>
                  <CalendarView
                    expenses={movements}
                    onBackToSummary={() => handleSelectSection('resumen')}
                  />
                </main>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <AssistantDrawer
        key={currentUser.uid}
        isOpen={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        movements={movements}
        baseMonthlyBudget={monthlyBudget}
        userName={userName}
        onUpdateUserName={handleUpdateUserName}
        onRegisterExpense={handleRegisterExpenseFromAssistant}
      />
    </div>
  );
}
