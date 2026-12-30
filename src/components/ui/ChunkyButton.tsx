import React from 'react';
import { type AudioTrackKey } from '@/src/config/assets';
import { audioManager } from '@/src/services/audio';
import { type HapticStyle, platform } from '@/src/services/platform';

export type ChunkyButtonVariant = 'parsley' | 'cream' | 'gold' | 'paprika';

interface ChunkyButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ChunkyButtonVariant;
  size?: 'lg' | 'md' | 'sm';
  soundKey?: Exclude<AudioTrackKey, 'menuMusic'>;
  hapticStyle?: HapticStyle;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

const VARIANT_CLASSES: Record<ChunkyButtonVariant, string> = {
  parsley:
    'bg-[#2F7D4A] text-[#FFF1D0] border-[#1F2A44] chunky-btn-shadow-parsley hover:bg-[#368E54]',
  cream:
    'bg-[#FFF1D0] text-[#1F2A44] border-[#1F2A44] chunky-btn-shadow-cream hover:bg-[#FFF7E2]',
  gold:
    'bg-[#E9B44C] text-[#1F2A44] border-[#1F2A44] chunky-btn-shadow-gold hover:bg-[#F0C060]',
  paprika:
    'bg-[#D9482B] text-[#FFF1D0] border-[#1F2A44] chunky-btn-shadow-paprika hover:bg-[#E45437]',
};

const SIZE_CLASSES: Record<'lg' | 'md' | 'sm', string> = {
  lg: 'min-h-[58px] px-7 py-2.5 text-[28px] leading-none border-[3px] rounded-2xl',
  md: 'min-h-[48px] px-5 py-2 text-[19px] leading-none border-[3px] rounded-xl',
  sm: 'min-h-[48px] min-w-[48px] px-4 py-2 text-[16px] leading-none border-[2.5px] rounded-xl',
};

export function ChunkyButton({
  variant = 'cream',
  size = 'md',
  soundKey = 'click',
  hapticStyle = 'light',
  icon,
  className = '',
  onClick,
  children,
  type = 'button',
  ...rest
}: ChunkyButtonProps) {
  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    audioManager.unlock();
    audioManager.playSfx(soundKey);
    platform.haptic(hapticStyle);
    onClick?.(event);
  };

  return (
    <button
      type={type}
      onClick={handleClick}
      className={[
        'relative inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap shrink-0',
        'font-display tracking-wide transition-transform duration-100 ease-out',
        'active:translate-y-[4px] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#E9B44C]/80',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      ].join(' ')}
      {...rest}
    >
      {icon && <span className="inline-flex shrink-0 items-center justify-center">{icon}</span>}
      <span>{children}</span>
    </button>
  );
}
