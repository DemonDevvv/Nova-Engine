import React from 'react';

export const BrandMark: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className="shrink-0"
  >
    <rect x="2" y="2" width="20" height="20" rx="5" fill="#7c3aed" />
    <path
      d="M7 17V7L17 17V7"
      stroke="#ffffff"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="17" cy="7" r="1.4" fill="#ddd6fe" />
  </svg>
);
