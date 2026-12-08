import { useState } from 'react';
import {
  Clock,
  Crown,
  Flame,
  LayoutGrid,
  LogOut,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { GENERATED_ASSETS } from '../data/starterApps';
import type { ActiveNavSection } from '../types/app';

interface SidebarProps {
  visitorName: string;
  activeSection: ActiveNavSection;
  isAdminAuthenticated: boolean;
  adminEmail: string | null;
  totalAppsCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectSection: (section: ActiveNavSection) => void;
  onReturnWelcome: () => void;
  onAdminSignOut: () => void;
}

const NAV_ITEMS: {
  id: ActiveNavSection;
  label: string;
  Icon: typeof LayoutGrid;
}[] = [
  { id: 'catalog', label: 'Katalog Aplikasi', Icon: LayoutGrid },
  { id: 'popular', label: 'Terpopuler', Icon: Flame },
  { id: 'history', label: 'Riwayat Saya', Icon: Clock },
  { id: 'admin', label: 'Dashboard Admin', Icon: ShieldCheck },
];

export function Sidebar({
  visitorName,
  activeSection,
  isAdminAuthenticated,
  adminEmail,
  totalAppsCount,
  mobileOpen,
  onCloseMobile,
  onSelectSection,
  onReturnWelcome,
  onAdminSignOut,
}: SidebarProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const sidebarContent = (
    <aside
      aria-label="Navigasi utama"
      className="clay-sidebar w-[248px] h-full rounded-[28px] p-5 flex flex-col justify-between text-[#d8e5ee] select-none"
    >
      <div>
        {/* Mobile close button */}
        <div className="flex justify-end lg:hidden mb-1">
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup menu navigasi"
            className="p-2 rounded-xl text-[#b7ccda] hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3D Sculpted Avatar & Greeting (Matching Image 1 Sidebar Header) */}
        <div className="flex flex-col items-center text-center pt-1 pb-6">
          <button
            type="button"
            onClick={onReturnWelcome}
            aria-label="Ubah nama pengunjung atau kembali ke layar sambutan"
            title="Kembali ke layar sambutan atau ubah nama"
            className="group relative w-[86px] h-[86px] rounded-full p-1 bg-gradient-to-b from-[#6a889e] to-[#284056] shadow-[0_12px_24px_rgba(8,16,24,0.48),inset_0_1.5px_1px_rgba(255,255,255,0.35)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8ebfc3]"
          >
            <div className="w-full h-full rounded-full overflow-hidden bg-[#2c4257] flex items-center justify-center">
              {!avatarFailed ? (
                <img
                  src={GENERATED_ASSETS.heroExplorer}
                  alt="Avatar pengguna"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                />
              ) : (
                <User className="w-9 h-9 text-[#c4d8e5]" />
              )}
            </div>
          </button>

          <p className="mt-3.5 font-display text-[19px] font-bold tracking-tight text-white max-w-[190px] truncate">
            Halo, {visitorName}!
          </p>
          <p className="mt-0.5 text-xs text-[#95b1c5]">
            {isAdminAuthenticated ? 'Mode Admin Aktif' : `${totalAppsCount} aplikasi tersedia`}
          </p>
        </div>

        {/* Primary Navigation Links */}
        <nav className="space-y-2">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectSection(id);
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-[16px] text-[14px] font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8ebfc3] ${
                  isActive
                    ? 'clay-sidebar-active text-[#182c3e]'
                    : 'text-[#bdd0de] hover:text-white hover:bg-white/7'
                }`}
              >
                <Icon
                  className={`w-[19px] h-[19px] shrink-0 ${
                    isActive ? 'text-[#2b5b6b]' : 'text-[#89a7bc]'
                  }`}
                />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Sculpted Inset Panel (Matching Image 1's Bottom Crown Card) */}
      <div className="clay-sidebar-inset rounded-[22px] p-4 mt-6 text-center">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-b from-[#c8dae6] to-[#8ea8b8] text-[#1f3447] flex items-center justify-center mx-auto mb-3 shadow-[0_8px_16px_rgba(7,14,22,0.45),inset_0_1.5px_1px_rgba(255,255,255,0.75)]">
          <Crown className="w-5 h-5" />
        </div>

        <p className="font-display text-[15px] font-bold text-white">
          {isAdminAuthenticated ? 'Admin Terverifikasi' : 'Akses Admin'}
        </p>
        <p className="mt-1 text-[12px] text-[#9ab4c6] leading-snug">
          {isAdminAuthenticated
            ? adminEmail || 'Hak penuh kelola kartu & statistik'
            : 'Kelola kartu aplikasi & pantau siapa yang akses.'}
        </p>

        {isAdminAuthenticated ? (
          <div className="mt-3.5 space-y-2">
            <button
              type="button"
              onClick={() => {
                onSelectSection('admin');
                onCloseMobile();
              }}
              className="clay-btn-teal w-full py-2 px-3 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Buka Dashboard
            </button>
            <button
              type="button"
              onClick={onAdminSignOut}
              className="w-full py-2 px-3 rounded-full bg-white/8 hover:bg-white/14 text-[#cfe0ec] text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar Admin
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              onSelectSection('admin');
              onCloseMobile();
            }}
            className="clay-btn-teal mt-3.5 w-full py-2.5 px-4 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            Masuk Admin
          </button>
        )}
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:block shrink-0">{sidebarContent}</div>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi"
        >
          <div
            className="fixed inset-0 bg-[#102030]/55 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 p-3 h-full max-w-[274px]">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
