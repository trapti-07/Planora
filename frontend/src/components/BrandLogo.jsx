import React from 'react';

export default function BrandLogo({ darkText = false, size = 'md' }) {
  const iconSize = size === 'sm' ? 28 : size === 'lg' ? 40 : 34;
  const fontSize = size === 'sm' ? '1.05rem' : size === 'lg' ? '1.45rem' : '1.22rem';

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="40" height="40" rx="10" fill="#6d28d9" />
        <path
          d="M12 28V12H21.5C25.09 12 27.5 14.12 27.5 17.5C27.5 20.88 25.09 23 21.5 23H16V28H12ZM16 19.6H21.1C22.7 19.6 23.6 18.8 23.6 17.5C23.6 16.2 22.7 15.4 21.1 15.4H16V19.6Z"
          fill="#ffffff"
        />
        <circle cx="29" cy="27" r="3.5" fill="#c4b5fd" />
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
        <span
          style={{
            fontSize,
            fontWeight: 700,
            letterSpacing: '-0.02em',
            color: darkText ? '#0f1e3d' : '#ffffff',
          }}
        >
          Planora
        </span>
        <span
          style={{
            fontSize: '0.68rem',
            fontWeight: 500,
            letterSpacing: '0.03em',
            color: darkText ? '#64748b' : '#cbd5e1',
          }}
        >
          College Event System
        </span>
      </div>
    </div>
  );
}
