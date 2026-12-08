import { ArrowRight, Clock, ExternalLink, Menu } from 'lucide-react';
import type { AccessLogEntry, AppCard } from '../types/app';
import { formatDateTimeId, formatNumberId, summarizeVisitors } from '../utils/analytics';
import { AppArtwork } from './AppArtwork';

interface VisitorHistoryViewProps {
  visitorName: string;
  localHistory: AccessLogEntry[];
  apps: AppCard[];
  onSelectApp: (app: AppCard) => void;
  onGoToCatalog: () => void;
  onOpenMobileMenu: () => void;
}

export function VisitorHistoryView({
  visitorName,
  localHistory,
  apps,
  onSelectApp,
  onGoToCatalog,
  onOpenMobileMenu,
}: VisitorHistoryViewProps) {
  const appById = new Map(apps.map((a) => [a.id, a]));
  const summary = summarizeVisitors(localHistory)[0];

  return (
    <div className="flex-1 min-w-0 flex flex-col gap-5">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Buka menu navigasi"
            className="lg:hidden clay-panel w-10 h-10 rounded-2xl flex items-center justify-center text-[#1a3044] cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-[26px] sm:text-[30px] font-bold tracking-tight text-[#1a2e40]">
              Riwayat Akses Saya
            </h1>
            <p className="text-xs sm:text-sm text-[#385064]">
              Aktivitas pembukaan aplikasi untuk {visitorName} di perangkat ini.
            </p>
          </div>
        </div>
      </header>

      {localHistory.length === 0 ? (
        <div className="clay-panel rounded-[26px] p-10 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#24384e] text-[#cfe2ec] flex items-center justify-center mx-auto mb-4">
            <Clock className="w-7 h-7" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#182c3e]">
            Belum ada aplikasi yang dibuka
          </h2>
          <p className="mt-1.5 text-sm text-[#395064] max-w-md mx-auto">
            Saat kamu mengklik tombol Buka Aplikasi pada halaman detail, riwayat pembukaanmu akan muncul otomatis di sini.
          </p>
          <button
            type="button"
            onClick={onGoToCatalog}
            className="clay-btn-teal mt-5 px-5 py-2.5 rounded-full text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <span>Jelajahi Katalog</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <>
          {summary && (
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {summary.perAppCounts.map((item) => {
                const matchedApp = appById.get(item.appId);
                return (
                  <div
                    key={item.appId}
                    className="clay-card-slate rounded-[22px] p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AppArtwork
                        name={item.appName}
                        iconPreset={matchedApp?.iconPreset ?? 'utility'}
                        customIconUrl={matchedApp?.customIconUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="font-display font-bold text-sm text-[#142534] truncate">
                          {item.appName}
                        </p>
                        <p className="text-xs font-mono-num text-[#324a5e]">
                          Dibuka {formatNumberId(item.count)}× oleh kamu
                        </p>
                      </div>
                    </div>

                    {matchedApp && (
                      <button
                        type="button"
                        onClick={() => onSelectApp(matchedApp)}
                        aria-label={`Buka detail ${matchedApp.name}`}
                        className="clay-btn-teal px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Detail
                      </button>
                    )}
                  </div>
                );
              })}
            </section>
          )}

          <section className="clay-panel rounded-[26px] p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold text-[#172b3d] mb-4">
              Urutan Aktivitas Terakhir
            </h2>
            <div className="divide-y divide-[#1d3448]/10">
              {localHistory.slice(0, 25).map((entry) => {
                const matchedApp = appById.get(entry.appId);
                return (
                  <div
                    key={entry.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#152736]">
                        {entry.appName}
                      </p>
                      <p className="text-xs text-[#3f576b] font-mono-num">
                        {formatDateTimeId(entry.openedAtMs)} · {entry.deviceLabel}
                      </p>
                    </div>

                    {matchedApp && (
                      <a
                        href={matchedApp.targetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1c4b5c] hover:underline whitespace-nowrap"
                      >
                        Buka Lagi
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
