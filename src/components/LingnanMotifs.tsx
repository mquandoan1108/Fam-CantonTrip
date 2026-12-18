import React from 'react';

export const SealMarkIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="2" y="2" width="28" height="28" rx="6" fill="#C8102E" />
    <path
      d="M9 11H23M16 7V25M11.5 15.5H20.5V22.5H11.5V15.5Z"
      stroke="#FAF8F5"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const LanternIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <SealMarkIcon className={className} />
);

export const LingnanCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  showCorners?: boolean;
}> = ({ children, className = '' }) => (
  <div className={`lingnan-frame ${className}`}>{children}</div>
);
