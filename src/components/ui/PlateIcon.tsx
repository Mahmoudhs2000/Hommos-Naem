interface PlateIconProps {
  size?: number;
  className?: string;
}

/**
 * Compact crisp SVG hummus plate icon for HUD counters and unload slots.
 */
export function PlateIcon({ size = 24, className = '' }: PlateIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="16" cy="16" r="13.5" fill="#FFF1D0" stroke="#1F2A44" strokeWidth="2.5" />
      <circle cx="16" cy="16" r="10" fill="#F2D492" stroke="#D9482B" strokeWidth="1.8" />
      <circle cx="16" cy="16" r="4.5" fill="#B5A124" />
      <circle cx="14.5" cy="15.5" r="1.5" fill="#E9B44C" />
      <circle cx="17.8" cy="16.5" r="1.4" fill="#E9B44C" />
      <circle cx="16" cy="13.2" r="1.3" fill="#E9B44C" />
      <path d="M20 11 C23 9, 24 13, 21 14 Z" fill="#2F7D4A" />
      <circle cx="10.5" cy="16" r="1.1" fill="#D9482B" />
      <circle cx="12" cy="12" r="0.9" fill="#D9482B" />
    </svg>
  );
}
