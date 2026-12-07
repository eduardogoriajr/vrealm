/**
 * @fileoverview Signature VRealm brand icon featuring a sculpted, plump Cloud
 * Mascot silhouette with minimalist dot eyes and a calm studio sky backdrop.
 * Remains consistent regardless of the signed-in user's personal avatar choice.
 */

import React, { useId } from 'react';

interface VRealmBrandMarkProps {
  size?: number;
  className?: string;
  framed?: boolean;
  label?: string;
}

export const VRealmBrandMark: React.FC<VRealmBrandMarkProps> = ({
  size = 40,
  className = '',
  framed = true,
  label = 'VRealm Cloud Mascot icon',
}) => {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={className}
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id={`vr-sky-${uid}`} x1="12%" y1="8%" x2="88%" y2="92%">
          <stop offset="0%" stopColor="#1B254B" />
          <stop offset="55%" stopColor="#2A4684" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id={`vr-cloud-fill-${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="72%" stopColor="#F2F8FF" />
          <stop offset="100%" stopColor="#D6EAFF" />
        </linearGradient>
      </defs>

      {framed && (
        <>
          <rect x="4" y="4" width="112" height="112" rx="28" fill={`url(#vr-sky-${uid})`} />
          <rect
            x="5.5"
            y="5.5"
            width="109"
            height="109"
            rx="26.5"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.24"
            strokeWidth="2"
          />
          <circle cx="92" cy="27" r="7" fill="#BAE6FD" fillOpacity="0.32" />
          <circle cx="24" cy="31" r="3" fill="#FFFFFF" fillOpacity="0.28" />
        </>
      )}

      {/* Soft underside shadow */}
      <ellipse cx="60" cy="87" rx="34" ry="5" fill="#0F172A" fillOpacity="0.22" />

      {/* Plump Sculpted Cloud Mascot Silhouette */}
      <path
        d="M32 82 C20.5 82 14 74 15.5 63.5 C16.8 54.5 23.5 48.5 31.5 48.5 C34.2 35.5 45.8 27 59.5 27 C72.2 27 82.8 34.2 86.2 45 C95.8 45.5 104 53.2 104 63.8 C104 74.2 96 82 84.5 82 Z"
        fill={`url(#vr-cloud-fill-${uid})`}
        stroke="#1B254B"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />

      {/* Top highlight curve */}
      <path
        d="M42 36 C47.5 31.8 53.8 30.2 60.5 30.5"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />

      {/* Minimalist Cute Black Dot Eyes */}
      <ellipse cx="47.5" cy="59.5" rx="4.2" ry="5" fill="#1B254B" />
      <ellipse cx="72.5" cy="59.5" rx="4.2" ry="5" fill="#1B254B" />
      <circle cx="46.2" cy="57.7" r="1.5" fill="#FFFFFF" />
      <circle cx="71.2" cy="57.7" r="1.5" fill="#FFFFFF" />

      {/* Soft Rosy Blush */}
      <ellipse cx="38.5" cy="66.5" rx="4.6" ry="2.4" fill="#FB7185" fillOpacity="0.48" />
      <ellipse cx="81.5" cy="66.5" rx="4.6" ry="2.4" fill="#FB7185" fillOpacity="0.48" />

      {/* Gentle Cloud Smile */}
      <path
        d="M54.5 64.5 Q60 69.5 65.5 64.5"
        stroke="#1B254B"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
};
