import {
  BarChart3,
  Calendar,
  FileText,
  LogOut,
  Menu,
  PieChart,
  TableProperties,
  TrendingUp,
  User as UserIcon,
  X,
} from 'lucide-react';

export type NavSection = 'resumen' | 'movimientos' | 'detalle' | 'categorias' | 'calendario';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  userName?: string;
  userEmail?: string | null;
  onSignOut?: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof BarChart3;
}> = [
  { id: 'resumen', label: 'Resumen', icon: BarChart3 },
  { id: 'movimientos', label: 'Movimientos', icon: TableProperties },
  { id: 'detalle', label: 'Detalle', icon: FileText },
  { id: 'categorias', label: 'Categorías', icon: PieChart },
  { id: 'calendario', label: 'Calendario', icon: Calendar },
];

function BrandMark() {
  return (
    <div className="flex flex-col items-center text-center px-3 pt-2 pb-4">
      <div className="w-12 h-11 flex items-center justify-center mb-2.5">
        <svg viewBox="0 0 48 44" fill="none" className="w-11 h-10" aria-hidden="true">
          <path
            d="M11 10.5L32.5 5.5C34.2 5.1 35.8 6.4 35.8 8.1V12"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <rect
            x="6"
            y="12"
            width="34"
            height="25"
            rx="6"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            fill="#121432"
          />
          <path
            d="M29 20.5H40C41.1 20.5 42 21.4 42 22.5V26.5C42 27.6 41.1 28.5 40 28.5H29C26.8 28.5 25 26.7 25 24.5C25 22.3 26.8 20.5 29 20.5Z"
            fill="#7C5CFF"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <circle cx="30" cy="24.5" r="1.75" fill="#FFFFFF" />
        </svg>
      </div>
      <div className="leading-tight">
        <span className="block text-[15px] font-medium text-slate-200 tracking-tight">
          Mi Presupuesto
        </span>
        <span className="block text-[17px] font-bold text-white tracking-tight">
          Mensual
        </span>
      </div>
    </div>
  );
}

export function Sidebar({
  activeSection,
  onSelectSection,
  mobileOpen,
  onCloseMobile,
  userName,
  userEmail,
  onSignOut,
}: SidebarProps) {
  const handleSelect = (section: NavSection) => {
    onSelectSection(section);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full px-4 py-6 bg-[#10122A] border-r border-white/[0.06]">
      <div>
        <div className="flex items-center justify-end lg:hidden mb-2">
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Cerrar menú"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <BrandMark />

        <nav aria-label="Navegación principal" className="mt-4 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C5CFF] ${
                  isActive
                    ? 'bg-gradient-to-r from-[#5B42CF]/85 to-[#312570]/80 text-white border border-[#8E76FF]/35 shadow-sm'
                    : 'text-slate-300/80 hover:text-white hover:bg-white/[0.05] border border-transparent'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-white' : 'text-slate-400'
                  }`}
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="pt-6">
        <div className="border-t border-white/[0.07] pt-5">
          <p className="px-1 text-xs font-medium text-slate-400 mb-3">
            Información
          </p>
          <div className="relative overflow-hidden rounded-2xl bg-[#16193A] border border-white/[0.07] px-4 py-5 text-center">
            <div className="flex justify-center mb-2.5">
              <TrendingUp className="w-6 h-6 text-[#8E76FF]" strokeWidth={2.2} aria-hidden="true" />
            </div>
            <p className="relative z-10 text-xs sm:text-[13px] leading-relaxed font-medium text-slate-200">
              Organiza tus gastos
              <br />
              y cumple tus metas
            </p>
            <svg
              viewBox="0 0 220 56"
              fill="none"
              className="absolute bottom-0 left-0 w-full h-11 opacity-25 pointer-events-none"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M0 32C45 12 85 48 135 28C172 13 198 22 220 34V56H0V32Z"
                fill="#7C5CFF"
              />
            </svg>
          </div>

          {onSignOut && (
            <div className="mt-4 rounded-2xl bg-[#141736] border border-white/[0.08] p-3 space-y-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#5B3DF5]/20 border border-[#7C5CFF]/35 flex items-center justify-center shrink-0">
                  <UserIcon className="w-4 h-4 text-[#A78BFA]" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white truncate">
                    {userName || 'Mi cuenta'}
                  </p>
                  {userEmail && (
                    <p className="text-[11px] text-slate-400 truncate">{userEmail}</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onCloseMobile();
                  onSignOut();
                }}
                className="w-full h-8 rounded-lg bg-white/[0.05] hover:bg-rose-500/15 border border-white/[0.08] hover:border-rose-400/35 text-xs font-medium text-slate-300 hover:text-rose-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[240px] shrink-0">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[250px] max-w-[82vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}

export function MobileMenuButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Abrir menú de navegación"
      className="lg:hidden p-2 -ml-1 rounded-xl bg-[#171A3C] border border-white/[0.08] text-slate-200 hover:text-white cursor-pointer"
    >
      <Menu className="w-5 h-5" />
    </button>
  );
}
