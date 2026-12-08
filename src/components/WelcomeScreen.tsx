import React, { useEffect, useState } from 'react';
import { ArrowRight, Crown, User } from 'lucide-react';
import { GENERATED_ASSETS } from '../data/starterApps';

interface WelcomeScreenProps {
  initialName: string;
  totalApps: number;
  totalOpens: number;
  onEnterCatalog: (visitorName: string) => void;
  onEnterAdmin: (visitorName: string) => void;
}

const GREETING_LINES = [
  'Halo! Selamat datang di ALIEF STORE',
  'Senang bertemu kamu',
  'Siap jelajahi aplikasi?',
] as const;

export function WelcomeScreen({
  initialName,
  onEnterCatalog,
}: WelcomeScreenProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [waveImgFailed, setWaveImgFailed] = useState(false);

  // Start waving immediately on arrival to warmly greet the guest
  const [isWaving, setIsWaving] = useState(true);
  const [isButtonHovered, setIsButtonHovered] = useState(false);
  const [isCharacterHovered, setIsCharacterHovered] = useState(false);
  const [greetingIndex, setGreetingIndex] = useState(0);

  // Steady pose-only welcoming cycle (no swaying or shaking!)
  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setIsWaving(true);
      return;
    }

    const timer = window.setInterval(() => {
      setIsWaving((prev) => {
        const next = !prev;
        if (next) {
          setGreetingIndex((idx) => (idx + 1) % GREETING_LINES.length);
        }
        return next;
      });
    }, 2600);

    return () => window.clearInterval(timer);
  }, []);

  const activeWave = isWaving || isButtonHovered || isCharacterHovered;
  const currentBubbleText = isButtonHovered
    ? 'Yuk, langsung masuk!'
    : GREETING_LINES[greetingIndex];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = initialName.trim().slice(0, 60) || 'Pengunjung';
    onEnterCatalog(cleaned);
  };

  const bothFailed = heroImgFailed && waveImgFailed;

  return (
    <div className="welcome-backdrop min-h-screen w-full relative overflow-hidden flex items-center justify-center px-4 py-8 sm:py-12">
      {/* Gently drifting ambient clay clouds */}
      <div
        aria-hidden="true"
        className="animate-cloud-a pointer-events-none absolute -top-10 right-[14%] w-40 h-20 rounded-full bg-[#dce8ef]/50 blur-[2px] shadow-[0_14px_28px_rgba(24,42,58,0.16)]"
      />
      <div
        aria-hidden="true"
        className="animate-cloud-b pointer-events-none absolute top-[28%] right-[6%] w-28 h-14 rounded-full bg-[#dce8ef]/42 blur-[1px] shadow-[0_12px_22px_rgba(24,42,58,0.12)] hidden md:block"
      />
      <div
        aria-hidden="true"
        className="animate-cloud-a pointer-events-none absolute bottom-10 left-[8%] w-44 h-44 rounded-full bg-[#24384e]/16 blur-2xl"
      />

      <main className="relative z-10 w-full max-w-[440px]">
        <div className="welcome-card-shell animate-welcome-enter rounded-[38px] px-7 pt-8 pb-8 overflow-hidden text-center">
          {/* Crown emblem */}
          <div className="inline-flex items-center justify-center mb-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-b from-[#304963] to-[#1e3144] flex items-center justify-center shadow-[0_10px_20px_-6px_rgba(16,30,44,0.5),inset_0_1.5px_1px_rgba(255,255,255,0.28)]">
              <Crown className="w-6 h-6 text-[#cde3ed] fill-[#cde3ed]/20" />
            </div>
          </div>

          <p className="text-[15px] sm:text-[16px] font-normal tracking-wide text-[#3b5266] leading-snug">
            Selamat Datang
          </p>
          <h1 className="mt-1 font-brand brand-wordmark text-[2.15rem] sm:text-[2.45rem] font-bold uppercase tracking-[0.06em] leading-none text-balance">
            ALIEF STORE
          </h1>
          <p className="mt-2 text-[14px] font-medium text-[#3b5266] max-w-[34ch] mx-auto leading-snug text-balance">
            Aplikasi Freemium dari Alief Production
            <br />
            Created by Alief Neutron
          </p>

          {/* Transparent, steady, box-free 3D Boy & Orange Cat welcoming animation */}
          <div
            onMouseEnter={() => setIsCharacterHovered(true)}
            onMouseLeave={() => setIsCharacterHovered(false)}
            onClick={() => {
              setIsWaving((prev) => !prev);
              setGreetingIndex((idx) => (idx + 1) % GREETING_LINES.length);
            }}
            className="relative mt-5 flex flex-col items-center justify-center select-none"
          >
            {/* Friendly greeting speech bubble */}
            <div className="h-8 mb-1 flex items-center justify-center">
              <div
                key={currentBubbleText}
                className="animate-bubble-pop relative bg-[#24384e] text-[#eef6fa] text-xs font-semibold px-3.5 py-1.5 rounded-2xl shadow-[0_8px_16px_-6px_rgba(18,32,46,0.45)]"
              >
                <span>{currentBubbleText}</span>
                <span
                  aria-hidden="true"
                  className="absolute left-1/2 -bottom-1 -translate-x-1/2 w-2.5 h-2.5 bg-[#24384e] rotate-45 rounded-[2px]"
                />
              </div>
            </div>

            {/* True transparent PNG dual-pose character transition — zero box, zero sway */}
            <div className="relative w-[300px] sm:w-[340px] h-[225px] sm:h-[250px] flex items-end justify-center">
              {!bothFailed ? (
                <>
                  {/* Pose 1: Relaxed friendly smile (transparent PNG) */}
                  {!heroImgFailed && (
                    <img
                      src={GENERATED_ASSETS.welcomeDuo}
                      alt="Karakter 3D dan kucing oranye tersenyum"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className={`absolute inset-0 w-full h-full object-contain object-bottom drop-shadow-[0_12px_18px_rgba(24,42,58,0.18)] transition-opacity duration-200 ease-in-out ${
                        activeWave && !waveImgFailed ? 'opacity-0' : 'opacity-100'
                      }`}
                    />
                  )}

                  {/* Pose 2: Waving hello pose (transparent PNG) */}
                  {!waveImgFailed && (
                    <img
                      src={GENERATED_ASSETS.welcomeWave}
                      alt="Karakter 3D dan kucing oranye melambai menyambut tamu"
                      referrerPolicy="no-referrer"
                      onError={() => setWaveImgFailed(true)}
                      className={`absolute inset-0 w-full h-full object-contain object-bottom drop-shadow-[0_12px_18px_rgba(24,42,58,0.18)] transition-opacity duration-200 ease-in-out ${
                        activeWave || heroImgFailed ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  )}
                </>
              ) : (
                <div className="w-24 h-24 rounded-full bg-[#24384e]/12 flex items-center justify-center text-[#24384e]">
                  <User className="w-12 h-12" />
                </div>
              )}
            </div>
          </div>

          {/* Primary Masuk Button */}
          <form onSubmit={handleSubmit} className="mt-4">
            <button
              type="submit"
              onMouseEnter={() => setIsButtonHovered(true)}
              onMouseLeave={() => setIsButtonHovered(false)}
              className="clay-btn-teal group w-full py-3.5 px-6 rounded-full font-display text-[17px] font-bold tracking-wide inline-flex items-center justify-center gap-2.5 cursor-pointer transition-transform duration-150 hover:scale-[1.015] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#3a7b8b]"
            >
              <span>Masuk</span>
              <ArrowRight className="w-5 h-5 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
