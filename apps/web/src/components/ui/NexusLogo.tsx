import React from 'react';

export function NexusLogo({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect
        x="4"
        y="4"
        width="14"
        height="14"
        rx="4"
        stroke="var(--accent)"
        strokeWidth="2.2"
      />
      <rect
        x="14"
        y="14"
        width="14"
        height="14"
        rx="4"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeOpacity="0.88"
      />
      <circle cx="18" cy="14" r="2.2" fill="var(--accent)" />
    </svg>
  );
}
