import { Bus, Clapperboard, Shirt, Utensils, Zap } from 'lucide-react';
import {
  CATEGORY_META,
  ExpenseCategory,
  IncomeCategory,
  MovementType,
} from '../data/budgetData';

interface CategoryIconProps {
  category: ExpenseCategory | IncomeCategory;
  type?: MovementType;
  size?: 'sm' | 'md';
}

export function CategoryIcon({ category, type = 'expense', size = 'md' }: CategoryIconProps) {
  const boxSize = size === 'sm' ? 'w-8 h-8 rounded-full' : 'w-10 h-10 rounded-full';
  const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  if (type === 'income') {
    return (
      <div
        className={`${boxSize} bg-[#10B981]/20 border border-[#14B88A]/45 text-[#14B88A] flex items-center justify-center shrink-0 shadow-xs`}
        aria-hidden="true"
      >
        <span className={size === 'sm' ? 'text-sm leading-none' : 'text-base leading-none'}>
          💵
        </span>
      </div>
    );
  }

  const meta =
    CATEGORY_META[category as ExpenseCategory] ?? CATEGORY_META['Alimentación'];

  const renderIcon = () => {
    switch (category) {
      case 'Alimentación':
        return <Utensils className={iconSize} strokeWidth={2} aria-hidden="true" />;
      case 'Transporte':
        return <Bus className={iconSize} strokeWidth={2} aria-hidden="true" />;
      case 'Servicios públicos':
        return <Zap className={iconSize} strokeWidth={2} aria-hidden="true" />;
      case 'Ropa y compras personales':
        return <Shirt className={iconSize} strokeWidth={2} aria-hidden="true" />;
      case 'Entretenimiento y ocio':
        return <Clapperboard className={iconSize} strokeWidth={2} aria-hidden="true" />;
      default:
        return <Utensils className={iconSize} strokeWidth={2} aria-hidden="true" />;
    }
  };

  return (
    <div
      className={`${boxSize} ${meta.badgeBg} text-white flex items-center justify-center shrink-0 shadow-xs`}
    >
      {renderIcon()}
    </div>
  );
}
