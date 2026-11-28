export type ExpenseCategory =
  | 'Alimentación'
  | 'Transporte'
  | 'Servicios públicos'
  | 'Ropa y compras personales'
  | 'Entretenimiento y ocio';

export type IncomeCategory =
  | 'Salario'
  | 'Trabajo independiente'
  | 'Negocio'
  | 'Inversiones'
  | 'Regalo'
  | 'Bonificación'
  | 'Reembolso'
  | 'Otro';

export type PaymentMethod =
  | 'Efectivo'
  | 'Cuenta bancaria'
  | 'Nequi'
  | 'Daviplata'
  | 'Tarjeta'
  | 'Otro';

export type MovementType = 'expense' | 'income';

export interface ExpenseItem {
  id: string;
  type: MovementType;
  day: number;
  dateISO: string;
  dateLabel: string;
  shortDateLabel: string;
  weekdayLabel: string;
  description: string;
  category: ExpenseCategory | IncomeCategory;
  amount: number;
  createdAtLabel?: string;
  paymentMethod?: PaymentMethod;
  notes?: string;
  isToday?: boolean;
  timestampMs?: number;
}

export interface CategoryMeta {
  name: ExpenseCategory;
  color: string;
  badgeBg: string;
}

export const CATEGORY_META: Record<ExpenseCategory, CategoryMeta> = {
  'Alimentación': {
    name: 'Alimentación',
    color: '#E11D48',
    badgeBg: 'bg-[#D93848]',
  },
  'Transporte': {
    name: 'Transporte',
    color: '#3B82F6',
    badgeBg: 'bg-[#2B6CB0]',
  },
  'Servicios públicos': {
    name: 'Servicios públicos',
    color: '#EAB308',
    badgeBg: 'bg-[#D69E2E]',
  },
  'Ropa y compras personales': {
    name: 'Ropa y compras personales',
    color: '#8B5CF6',
    badgeBg: 'bg-[#7C4DFF]',
  },
  'Entretenimiento y ocio': {
    name: 'Entretenimiento y ocio',
    color: '#16A34A',
    badgeBg: 'bg-[#1F8A4C]',
  },
};

export const CATEGORIES_ORDER: ExpenseCategory[] = [
  'Alimentación',
  'Transporte',
  'Servicios públicos',
  'Ropa y compras personales',
  'Entretenimiento y ocio',
];

export const INCOME_CATEGORIES: IncomeCategory[] = [
  'Salario',
  'Trabajo independiente',
  'Negocio',
  'Inversiones',
  'Regalo',
  'Bonificación',
  'Reembolso',
  'Otro',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Efectivo',
  'Cuenta bancaria',
  'Nequi',
  'Daviplata',
  'Tarjeta',
  'Otro',
];

export const MONTH_NAME = 'Noviembre 2026';
export const CURRENT_DAY = 27;
export const TODAY_ISO = '2026-11-27';
export const DAYS_IN_MONTH = 30;
export const MONTHLY_BUDGET = 3200000;

/**
 * Formatea valores enteros en pesos colombianos con separador de miles por punto.
 * Ejemplo: 2500000 -> "$2.500.000 COP"
 */
export function formatCOP(amount: number): string {
  const rounded = Math.round(amount);
  const formatted = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return rounded < 0 ? `-$${formatted} COP` : `$${formatted} COP`;
}

/**
 * Formato compacto para eje Y del gráfico (ej. "$0", "$50k", "$100k", "$150k", "$200k")
 */
export function formatCompactAxisCOP(amount: number): string {
  if (amount === 0) return '$0';
  if (amount >= 1000000) {
    const millions = amount / 1000000;
    const text = Number.isInteger(millions)
      ? millions.toString()
      : millions.toFixed(1).replace('.', ',');
    return `$${text}M`;
  }
  const thousands = Math.round(amount / 1000);
  return `$${thousands}k`;
}

const WEEKDAYS_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS_SHORT_ES = [
  'ene.',
  'feb.',
  'mar.',
  'abr.',
  'may.',
  'jun.',
  'jul.',
  'ago.',
  'sep.',
  'oct.',
  'nov.',
  'dic.',
];

export function buildDateFields(day: number) {
  const dateObj = new Date(2026, 10, day);
  const weekday = WEEKDAYS_ES[dateObj.getDay()];
  const dayPadded = day.toString().padStart(2, '0');
  return {
    day,
    dateISO: `2026-11-${dayPadded}`,
    dateLabel: `${day} nov. 2026`,
    shortDateLabel: `${day} Nov`,
    weekdayLabel: weekday,
  };
}

export function buildDateFieldsFromISO(dateISO: string) {
  const [yStr, mStr, dStr] = dateISO.split('-');
  const y = Number(yStr) || 2026;
  const m = Number(mStr) || 11;
  const d = Number(dStr) || CURRENT_DAY;
  const dateObj = new Date(y, m - 1, d);
  const weekday = WEEKDAYS_ES[dateObj.getDay()];
  const monthLabel = MONTHS_SHORT_ES[m - 1] ?? 'nov.';

  return {
    day: d,
    dateISO,
    dateLabel: `${d} ${monthLabel} ${y}`,
    shortDateLabel: `${d} ${monthLabel.replace('.', '')}`,
    weekdayLabel: weekday,
    isToday: dateISO === TODAY_ISO,
  };
}

export function createExpenseItem(input: {
  day?: number;
  dateISO?: string;
  description: string;
  category: ExpenseCategory;
  amount: number;
  createdAtLabel?: string;
}): ExpenseItem {
  const resolvedDateFields = input.dateISO
    ? buildDateFieldsFromISO(input.dateISO)
    : buildDateFields(input.day ?? CURRENT_DAY);

  return {
    id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'expense',
    description: input.description.trim(),
    category: input.category,
    amount: Math.round(input.amount),
    createdAtLabel: input.createdAtLabel ?? 'Registrado ahora',
    timestampMs: Date.now(),
    isToday: resolvedDateFields.dateISO === TODAY_ISO,
    ...resolvedDateFields,
  };
}

export function createIncomeItem(input: {
  dateISO: string;
  description: string;
  category: IncomeCategory;
  amount: number;
  paymentMethod: PaymentMethod;
  notes?: string;
}): ExpenseItem {
  const dateFields = buildDateFieldsFromISO(input.dateISO);
  return {
    id: `inc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'income',
    description: input.description.trim(),
    category: input.category,
    amount: Math.round(input.amount),
    paymentMethod: input.paymentMethod,
    notes: input.notes?.trim() || undefined,
    createdAtLabel: 'Registrado ahora',
    timestampMs: Date.now(),
    ...dateFields,
  };
}

const RAW_EXPENSES: Array<{
  id: string;
  day: number;
  description: string;
  category: ExpenseCategory;
  amount: number;
  createdAtLabel?: string;
}> = [
  {
    id: 'exp-27',
    day: 27,
    description: 'Alimentación – Supermercado',
    category: 'Alimentación',
    amount: 85000,
    createdAtLabel: '14:20',
  },
  {
    id: 'exp-26',
    day: 26,
    description: 'Transporte – Bus',
    category: 'Transporte',
    amount: 18000,
    createdAtLabel: '08:45',
  },
  {
    id: 'exp-25',
    day: 25,
    description: 'Servicios públicos – Energía',
    category: 'Servicios públicos',
    amount: 120000,
    createdAtLabel: '10:15',
  },
  {
    id: 'exp-23',
    day: 23,
    description: 'Ropa y compras personales',
    category: 'Ropa y compras personales',
    amount: 75000,
    createdAtLabel: '17:30',
  },
  {
    id: 'exp-20',
    day: 20,
    description: 'Entretenimiento y ocio – Cine',
    category: 'Entretenimiento y ocio',
    amount: 30000,
    createdAtLabel: '19:50',
  },
  {
    id: 'exp-19',
    day: 19,
    description: 'Productos de aseo y hogar',
    category: 'Ropa y compras personales',
    amount: 68000,
    createdAtLabel: '16:10',
  },
  {
    id: 'exp-18',
    day: 18,
    description: 'Cena y salida de fin de semana',
    category: 'Entretenimiento y ocio',
    amount: 76000,
    createdAtLabel: '20:40',
  },
  {
    id: 'exp-17',
    day: 17,
    description: 'Calzado y accesorios personales',
    category: 'Ropa y compras personales',
    amount: 156000,
    createdAtLabel: '15:05',
  },
  {
    id: 'exp-16',
    day: 16,
    description: 'Transporte urbano y trayectos',
    category: 'Transporte',
    amount: 45000,
    createdAtLabel: '09:15',
  },
  {
    id: 'exp-15',
    day: 15,
    description: 'Mercado de proteínas y verduras',
    category: 'Alimentación',
    amount: 115000,
    createdAtLabel: '11:30',
  },
  {
    id: 'exp-14',
    day: 14,
    description: 'Compra de vestuario básico',
    category: 'Ropa y compras personales',
    amount: 98000,
    createdAtLabel: '18:00',
  },
  {
    id: 'exp-13',
    day: 13,
    description: 'Servicio de internet hogar',
    category: 'Servicios públicos',
    amount: 89000,
    createdAtLabel: '09:50',
  },
  {
    id: 'exp-12',
    day: 12,
    description: 'Cafetería y panadería',
    category: 'Alimentación',
    amount: 56000,
    createdAtLabel: '16:25',
  },
  {
    id: 'exp-11',
    day: 11,
    description: 'Almuerzos laborales',
    category: 'Alimentación',
    amount: 62000,
    createdAtLabel: '13:10',
  },
  {
    id: 'exp-10',
    day: 10,
    description: 'Recarga de movilidad diaria',
    category: 'Transporte',
    amount: 74000,
    createdAtLabel: '07:55',
  },
  {
    id: 'exp-09',
    day: 9,
    description: 'Despensa quincenal del hogar',
    category: 'Alimentación',
    amount: 162000,
    createdAtLabel: '10:40',
  },
  {
    id: 'exp-08',
    day: 8,
    description: 'Factura de gas domiciliario',
    category: 'Servicios públicos',
    amount: 88000,
    createdAtLabel: '11:05',
  },
  {
    id: 'exp-07',
    day: 7,
    description: 'Artículos de cuidado personal',
    category: 'Ropa y compras personales',
    amount: 65000,
    createdAtLabel: '17:15',
  },
  {
    id: 'exp-06',
    day: 6,
    description: 'Entradas a evento cultural',
    category: 'Entretenimiento y ocio',
    amount: 114000,
    createdAtLabel: '19:20',
  },
  {
    id: 'exp-05',
    day: 5,
    description: 'Frutas y mercado fresco',
    category: 'Alimentación',
    amount: 64000,
    createdAtLabel: '10:30',
  },
  {
    id: 'exp-04',
    day: 4,
    description: 'Pasajes de transporte',
    category: 'Transporte',
    amount: 46000,
    createdAtLabel: '08:15',
  },
  {
    id: 'exp-03',
    day: 3,
    description: 'Factura de acueducto',
    category: 'Servicios públicos',
    amount: 124000,
    createdAtLabel: '09:40',
  },
  {
    id: 'exp-02',
    day: 2,
    description: 'Almuerzo ejecutivo y café',
    category: 'Alimentación',
    amount: 58000,
    createdAtLabel: '12:55',
  },
  {
    id: 'exp-01',
    day: 1,
    description: 'Mercado inicial del mes',
    category: 'Alimentación',
    amount: 96000,
    createdAtLabel: '11:20',
  },
];

export const INITIAL_EXPENSES: ExpenseItem[] = RAW_EXPENSES.map((item) => ({
  ...item,
  type: 'expense',
  timestampMs: new Date(2026, 10, item.day).getTime(),
  ...buildDateFields(item.day),
}));

export function computeBudgetMetrics(
  movements: ExpenseItem[],
  baseMonthlyBudget: number = MONTHLY_BUDGET
) {
  const totalSpent = movements
    .filter((item) => item.type === 'expense')
    .reduce((sum, item) => sum + item.amount, 0);
  const totalIncome = movements
    .filter((item) => item.type === 'income')
    .reduce((sum, item) => sum + item.amount, 0);

  const effectiveBudget = baseMonthlyBudget + totalIncome;
  const safeBudget = Math.max(1, effectiveBudget);
  const availableBalance = effectiveBudget - totalSpent;
  const isPositiveBalance = availableBalance >= 0;
  const rawSpentPct = Math.round((totalSpent / safeBudget) * 100);
  const spentPercentage = Math.max(0, rawSpentPct);
  const availablePercentage = isPositiveBalance ? Math.max(0, 100 - spentPercentage) : 0;

  return {
    baseMonthlyBudget,
    monthlyBudget: effectiveBudget,
    totalIncome,
    totalSpent,
    availableBalance,
    isPositiveBalance,
    spentPercentage,
    availablePercentage,
  };
}

export interface DailyPoint {
  day: number;
  dateLabel: string;
  shortDateLabel: string;
  weekdayLabel: string;
  amount: number;
  cumulative: number;
  isFuture: boolean;
  items: ExpenseItem[];
}

export function buildDailySeries(movements: ExpenseItem[]): DailyPoint[] {
  const expenseOnly = movements.filter((m) => m.type === 'expense');
  let runningTotal = 0;
  const points: DailyPoint[] = [];

  for (let day = 1; day <= DAYS_IN_MONTH; day++) {
    const isFuture = day > CURRENT_DAY;
    const dayItems = expenseOnly.filter((e) => e.day === day);
    const amount = dayItems.reduce((sum, e) => sum + e.amount, 0);
    if (!isFuture) {
      runningTotal += amount;
    }
    const dateFields = buildDateFields(day);
    points.push({
      day,
      dateLabel: dateFields.dateLabel,
      shortDateLabel: dateFields.shortDateLabel,
      weekdayLabel: dateFields.weekdayLabel,
      amount,
      cumulative: runningTotal,
      isFuture,
      items: dayItems,
    });
  }

  return points;
}

export interface WeeklyPoint {
  label: string;
  rangeLabel: string;
  amount: number;
}

export function buildWeeklySeries(movements: ExpenseItem[]): WeeklyPoint[] {
  const expenseOnly = movements.filter((m) => m.type === 'expense');
  const ranges = [
    { label: 'Sem 1', rangeLabel: '1–7 nov', start: 1, end: 7 },
    { label: 'Sem 2', rangeLabel: '8–14 nov', start: 8, end: 14 },
    { label: 'Sem 3', rangeLabel: '15–21 nov', start: 15, end: 21 },
    { label: 'Sem 4', rangeLabel: '22–27 nov', start: 22, end: 27 },
  ];

  return ranges.map((r) => ({
    label: r.label,
    rangeLabel: r.rangeLabel,
    amount: expenseOnly
      .filter((e) => e.day >= r.start && e.day <= r.end)
      .reduce((sum, e) => sum + e.amount, 0),
  }));
}

export interface CategoryBreakdownItem {
  category: ExpenseCategory;
  total: number;
  percentageOfSpent: number;
  count: number;
  color: string;
  badgeBg: string;
}

export function buildCategoryBreakdown(movements: ExpenseItem[]): CategoryBreakdownItem[] {
  const expenseOnly = movements.filter((m) => m.type === 'expense');
  const totalSpent = expenseOnly.reduce((sum, item) => sum + item.amount, 0);

  return CATEGORIES_ORDER.map((cat) => {
    const items = expenseOnly.filter((e) => e.category === cat);
    const total = items.reduce((sum, e) => sum + e.amount, 0);
    const meta = CATEGORY_META[cat];
    return {
      category: cat,
      total,
      percentageOfSpent: totalSpent > 0 ? Math.round((total / totalSpent) * 100) : 0,
      count: items.length,
      color: meta.color,
      badgeBg: meta.badgeBg,
    };
  }).sort((a, b) => b.total - a.total);
}
