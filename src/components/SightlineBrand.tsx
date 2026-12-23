import React from 'react';

interface SightlineBrandProps {
  size?: 'sm' | 'lg';
  className?: string;
  onClick?: () => void;
}

/**
 * SightLine brand mark: Aligned Notch geometry (flush top shoulders, centered front post,
 * equal light gaps on both sides) rendered cleanly in #34393E.
 * When `onClick` is provided, acts as a clean interactive button (resets & reopens directions).
 */
export const SightlineBrand: React.FC<SightlineBrandProps> = ({
  size = 'sm',
  className = '',
  onClick,
}) => {
  const isLarge = size === 'lg';

  const inner = (
    <>
      <svg
        viewBox="0 0 24 20"
        className={
          isLarge
            ? 'w-9 h-[30px] sm:w-10 sm:h-[33px] shrink-0'
            : 'sightline-brand-icon w-[22px] h-[18px] sm:w-[26px] sm:h-[22px] lg:w-[32px] lg:h-[26px] shrink-0'
        }
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M1.5 4.5H7.2V14.5H16.8V4.5H22.5V18.5H1.5Z" />
        <rect x="10.2" y="4.5" width="3.6" height="8.2" rx="0.5" />
      </svg>
      <span
        className={
          isLarge
            ? 'text-[26px] sm:text-[30px] font-bold tracking-tight leading-none'
            : 'sightline-brand-text text-[16px] sm:text-[19px] lg:text-[23px] font-bold tracking-tight leading-none'
        }
      >
        SightLine
      </span>
    </>
  );

  const sharedClasses = `inline-flex items-center select-none text-[#34393E] ${
    isLarge ? 'gap-3' : 'sightline-brand-sm gap-2 sm:gap-2.5'
  } ${className}`;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title="Reset and show directions"
        aria-label="SightLine — reset and show directions"
        className={`${sharedClasses} focus-ring rounded-md px-1 -mx-1 py-0.5 cursor-pointer hover:opacity-80 active:opacity-65 transition-opacity`}
      >
        {inner}
      </button>
    );
  }

  return <div className={sharedClasses}>{inner}</div>;
};
