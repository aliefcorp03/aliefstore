import { useEffect, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Camera,
  Code2,
  Compass,
  Gamepad2,
  Globe,
  Layers,
  Music,
  Palette,
  Rocket,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Wallet,
  Wrench,
} from 'lucide-react';
import { GENERATED_ASSETS } from '../data/starterApps';
import type { IconPreset } from '../types/app';

interface AppArtworkProps {
  name: string;
  iconPreset: IconPreset;
  customIconUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const PRESET_IMAGE_MAP: Partial<Record<IconPreset, string>> = {
  productivity: GENERATED_ASSETS.iconProductivity,
  finance: GENERATED_ASSETS.iconFinance,
  creative: GENERATED_ASSETS.iconCreative,
};

const PRESET_FALLBACK_STYLE: Record<
  IconPreset,
  { bg: string; iconColor: string; Icon: typeof Briefcase }
> = {
  productivity: {
    bg: 'from-[#7eb5ba] to-[#4e878f]',
    iconColor: 'text-[#eef8f9]',
    Icon: Briefcase,
  },
  finance: {
    bg: 'from-[#8a8eb8] to-[#5e6291]',
    iconColor: 'text-[#f1f2fc]',
    Icon: Wallet,
  },
  creative: {
    bg: 'from-[#9ac3d8] to-[#5689a4]',
    iconColor: 'text-[#f2f9fc]',
    Icon: Palette,
  },
  education: {
    bg: 'from-[#52b69a] to-[#2c7a7b]',
    iconColor: 'text-[#eefaf7]',
    Icon: BookOpen,
  },
  utility: {
    bg: 'from-[#728fa8] to-[#425c73]',
    iconColor: 'text-[#f0f5f9]',
    Icon: Wrench,
  },
  entertainment: {
    bg: 'from-[#7e8ac4] to-[#4b5691]',
    iconColor: 'text-[#f1f4fc]',
    Icon: Compass,
  },
  rocket: {
    bg: 'from-[#f07b67] to-[#c44536]',
    iconColor: 'text-[#fff5f2]',
    Icon: Rocket,
  },
  gamepad: {
    bg: 'from-[#8b6ee0] to-[#573bad]',
    iconColor: 'text-[#f5f2ff]',
    Icon: Gamepad2,
  },
  music: {
    bg: 'from-[#e56b9c] to-[#ab3568]',
    iconColor: 'text-[#fff2f8]',
    Icon: Music,
  },
  camera: {
    bg: 'from-[#4db6d6] to-[#237496]',
    iconColor: 'text-[#eefaff]',
    Icon: Camera,
  },
  code: {
    bg: 'from-[#36988e] to-[#1b5e5a]',
    iconColor: 'text-[#ebfbf8]',
    Icon: Code2,
  },
  shopping: {
    bg: 'from-[#e3a243] to-[#b57118]',
    iconColor: 'text-[#fff9ec]',
    Icon: ShoppingBag,
  },
  shield: {
    bg: 'from-[#4d79b3] to-[#284b7a]',
    iconColor: 'text-[#eef5ff]',
    Icon: ShieldCheck,
  },
  sparkles: {
    bg: 'from-[#a66fd8] to-[#5c48b5]',
    iconColor: 'text-[#faf2ff]',
    Icon: Sparkles,
  },
  globe: {
    bg: 'from-[#4fa3db] to-[#2469a3]',
    iconColor: 'text-[#eef7ff]',
    Icon: Globe,
  },
  custom: {
    bg: 'from-[#7896a8] to-[#49677a]',
    iconColor: 'text-[#f0f6fa]',
    Icon: Layers,
  },
};

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-11 h-11 rounded-xl',
  md: 'w-14 h-14 rounded-2xl',
  lg: 'w-20 h-20 sm:w-24 sm:h-24 rounded-[22px]',
};

const ICON_SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-5 h-5',
  md: 'w-7 h-7',
  lg: 'w-10 h-10',
};

export function AppArtwork({
  name,
  iconPreset,
  customIconUrl,
  size = 'md',
  className = '',
}: AppArtworkProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [iconPreset, customIconUrl]);

  const resolvedSrc =
    iconPreset === 'custom' && customIconUrl?.trim()
      ? customIconUrl.trim()
      : PRESET_IMAGE_MAP[iconPreset];

  const fallback = PRESET_FALLBACK_STYLE[iconPreset] ?? PRESET_FALLBACK_STYLE.custom;
  const FallbackIcon = fallback.Icon;

  if (resolvedSrc && !imgFailed) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} overflow-hidden shrink-0 shadow-[0_8px_16px_-6px_rgba(19,35,51,0.4),inset_0_1px_1px_rgba(255,255,255,0.5)] ${className}`}
      >
        <img
          src={resolvedSrc}
          alt={`Ikon aplikasi ${name}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} bg-gradient-to-br ${fallback.bg} flex items-center justify-center shrink-0 shadow-[0_8px_16px_-6px_rgba(19,35,51,0.38),inset_0_1.5px_1px_rgba(255,255,255,0.42)] ${className}`}
      aria-hidden="true"
    >
      <FallbackIcon className={`${ICON_SIZE_CLASSES[size]} ${fallback.iconColor}`} />
    </div>
  );
}
