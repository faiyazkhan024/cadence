export interface CadenceLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CadenceLogoProps['size']>, string> = {
  sm: 'h-7 w-7',
  md: 'h-8 w-8',
  lg: 'h-10 w-10',
};

export function CadenceLogo({ size = 'md', className = '' }: CadenceLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={`${SIZE_CLASSES[size]} shrink-0 ${className}`}
    >
      <rect width="32" height="32" rx="8" fill="#4F46E5" />
      <rect x="7" y="19" width="9" height="3.5" rx="1.75" fill="#FFFFFF" />
      <rect x="17.5" y="19" width="7.5" height="3.5" rx="1.75" fill="#818CF8" />
      <rect x="10" y="13.75" width="11" height="3.5" rx="1.75" fill="#FFFFFF" />
      <rect x="14" y="8.5" width="11" height="3.5" rx="1.75" fill="#FFFFFF" />
    </svg>
  );
}
