/**
 * @fileoverview Vector-based modular avatar renderer for VRealm.
 * Draws cute expressive faces, rich hairstyles, hair colors, studio outfits,
 * and accessories crisply across all screen densities.
 */

import React, { useId } from 'react';
import type { AvatarAppearance } from '../core/types.ts';

interface AvatarSvgProps {
  appearance: AvatarAppearance;
  size?: number;
  className?: string;
  label?: string;
}

export const AvatarSvg: React.FC<AvatarSvgProps> = ({
  appearance,
  size = 72,
  className = '',
  label,
}) => {
  const uid = useId().replace(/:/g, '');
  const {
    faceId,
    clothesId,
    accessoryId,
    accentColor,
    skinTone,
    hairColor = '#4A2C20',
  } = appearance;

  const isMascot =
    faceId === 'cloud-mascot' ||
    faceId === 'vrealm-cat' ||
    faceId === 'bunny-mascot' ||
    faceId === 'bear-mascot' ||
    faceId === 'frog-mascot' ||
    faceId === 'shiba-mascot';

  const renderClothes = () => {
    switch (clothesId) {
      case 'campus-tee':
        return (
          <g>
            <path d="M22 104 C22 79 38 73 60 73 C82 73 98 79 98 104 L98 118 L22 118 Z" fill="#F59E0B" />
            <path d="M44 73 L60 88 L76 73" fill="#FFFFFF" />
            <rect x="68" y="86" width="12" height="5" rx="2.5" fill="#232C55" />
          </g>
        );
      case 'blazer-crest':
      case 'school-uniform':
        return (
          <g>
            <path d="M22 104 C22 79 38 73 60 73 C82 73 98 79 98 104 L98 118 L22 118 Z" fill="#1E3A8A" />
            <path d="M46 73 L60 95 L74 73 Z" fill="#FFFFFF" />
            <path d="M55 76 L65 76 L63 94 L60 98 L57 94 Z" fill="#F43F5E" />
          </g>
        );
      case 'studio-suit':
      case 'formal-attire':
        return (
          <g>
            <path d="M22 104 C22 79 38 73 60 73 C82 73 98 79 98 104 L98 118 L22 118 Z" fill="#1E293B" />
            <path d="M47 73 L60 96 L73 73 Z" fill="#F8FAFC" />
            <path d="M57 76 L63 76 L62 95 L58 95 Z" fill={accentColor} />
          </g>
        );
      case 'varsity-jacket':
      case 'studio-jacket':
        return (
          <g>
            <path d="M22 104 C22 79 38 73 60 73 C82 73 98 79 98 104 L98 118 L22 118 Z" fill="#5B21B6" />
            <rect x="49" y="75" width="22" height="43" rx="3" fill="#F8FAFC" />
            <line x1="60" y1="75" x2="60" y2="118" stroke="#CBD5E1" strokeWidth="2" />
          </g>
        );
      case 'cozy-cardigan':
        return (
          <g>
            <path d="M22 104 C22 79 38 73 60 73 C82 73 98 79 98 104 L98 118 L22 118 Z" fill="#0F766E" />
            <path d="M44 74 L60 98 L76 74 Z" fill="#FEF3C7" />
            <circle cx="54" cy="98" r="2" fill="#FFFFFF" />
            <circle cx="66" cy="98" r="2" fill="#FFFFFF" />
          </g>
        );
      case 'sailor-collar':
        return (
          <g>
            <path d="M22 104 C22 79 38 73 60 73 C82 73 98 79 98 104 L98 118 L22 118 Z" fill="#F8FAFC" />
            <path d="M36 74 L60 96 L84 74 L76 71 L60 88 L44 71 Z" fill="#1D4ED8" />
            <path d="M40 74 L60 93 L80 74" fill="none" stroke="#FFFFFF" strokeWidth="1.8" />
            <path d="M54 88 L60 92 L66 88 L64 98 L60 95 L56 98 Z" fill="#F43F5E" />
            <circle cx="60" cy="90" r="3" fill="#FB7185" />
          </g>
        );
      case 'pastel-overalls':
        return (
          <g>
            <path d="M22 104 C22 79 38 73 60 73 C82 73 98 79 98 104 L98 118 L22 118 Z" fill="#FDE68A" />
            <rect x="38" y="84" width="44" height="34" rx="5" fill="#6366F1" />
            <rect x="40" y="73" width="7" height="18" rx="2" fill="#4F46E5" />
            <rect x="73" y="73" width="7" height="18" rx="2" fill="#4F46E5" />
            <circle cx="43.5" cy="87" r="2.2" fill="#FBBF24" />
            <circle cx="76.5" cy="87" r="2.2" fill="#FBBF24" />
            <rect x="51" y="94" width="18" height="12" rx="3" fill="#4F46E5" />
          </g>
        );
      case 'star-sweater':
        return (
          <g>
            <path d="M22 104 C22 79 38 73 60 73 C82 73 98 79 98 104 L98 118 L22 118 Z" fill="#FB7185" />
            <path d="M45 73 Q60 83 75 73" fill="none" stroke="#FFF1F2" strokeWidth="4" strokeLinecap="round" />
            <path
              d="M60 88 L62.4 93 L68 93.7 L63.9 97.6 L64.9 103 L60 100.3 L55.1 103 L56.1 97.6 L52 93.7 L57.6 93 Z"
              fill="#FEF08A"
            />
          </g>
        );
      case 'tech-hoodie':
      case 'it-hoodie':
      default:
        return (
          <g>
            <path d="M22 104 C22 79 38 73 60 73 C82 73 98 79 98 104 L98 118 L22 118 Z" fill={accentColor} />
            <path d="M44 73 Q60 86 76 73" fill="none" stroke="#1E293B" strokeWidth="3" strokeOpacity="0.22" />
            <line x1="53" y1="79" x2="53" y2="95" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="67" y1="79" x2="67" y2="95" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        );
    }
  };

  const renderFace = () => {
    if (isMascot) {
      const shellFill =
        faceId === 'frog-mascot'
          ? '#D1FAE5'
          : faceId === 'bear-mascot'
            ? '#FEF3C7'
            : faceId === 'shiba-mascot'
              ? '#FFEDD5'
              : '#FFFFFF';

      const eyeColor =
        faceId === 'bunny-mascot'
          ? '#F472B6'
          : faceId === 'bear-mascot'
            ? '#FBBF24'
            : faceId === 'frog-mascot'
              ? '#34D399'
              : faceId === 'shiba-mascot'
                ? '#FB923C'
                : '#4DB8FF';

      const innerEarColor =
        faceId === 'bunny-mascot'
          ? '#FDA4AF'
          : faceId === 'bear-mascot'
            ? '#F59E0B'
            : faceId === 'shiba-mascot'
              ? '#F97316'
              : accentColor;

      return (
        <g>
          {/* Mascot Ears by Variant */}
          {faceId === 'bunny-mascot' ? (
            <g>
              <ellipse cx="43" cy="19" rx="7.5" ry="15" transform="rotate(-12 43 19)" fill={shellFill} stroke="#232C55" strokeWidth="2.5" />
              <ellipse cx="77" cy="19" rx="7.5" ry="15" transform="rotate(12 77 19)" fill={shellFill} stroke="#232C55" strokeWidth="2.5" />
              <ellipse cx="43" cy="20" rx="3.8" ry="9.5" transform="rotate(-12 43 20)" fill={innerEarColor} fillOpacity="0.78" />
              <ellipse cx="77" cy="20" rx="3.8" ry="9.5" transform="rotate(12 77 20)" fill={innerEarColor} fillOpacity="0.78" />
            </g>
          ) : faceId === 'bear-mascot' ? (
            <g>
              <circle cx="37" cy="26" r="10.5" fill={shellFill} stroke="#232C55" strokeWidth="2.5" />
              <circle cx="83" cy="26" r="10.5" fill={shellFill} stroke="#232C55" strokeWidth="2.5" />
              <circle cx="37" cy="26" r="5.5" fill={innerEarColor} fillOpacity="0.65" />
              <circle cx="83" cy="26" r="5.5" fill={innerEarColor} fillOpacity="0.65" />
            </g>
          ) : faceId === 'frog-mascot' ? (
            <g>
              <circle cx="42" cy="25" r="9.5" fill={shellFill} stroke="#232C55" strokeWidth="2.5" />
              <circle cx="78" cy="25" r="9.5" fill={shellFill} stroke="#232C55" strokeWidth="2.5" />
              <circle cx="42" cy="24" r="4.5" fill="#18213D" />
              <circle cx="78" cy="24" r="4.5" fill="#18213D" />
              <circle cx="43.5" cy="22.5" r="1.5" fill="#FFFFFF" />
              <circle cx="79.5" cy="22.5" r="1.5" fill="#FFFFFF" />
            </g>
          ) : (
            <g>
              <path d="M31 35 L37 13 L53 26 Z" fill={shellFill} stroke="#232C55" strokeWidth="2.5" strokeLinejoin="round" />
              <path d="M89 35 L83 13 L67 26 Z" fill={shellFill} stroke="#232C55" strokeWidth="2.5" strokeLinejoin="round" />
              <path d="M35 31 L39.5 19 L49 27 Z" fill={innerEarColor} fillOpacity="0.82" />
              <path d="M85 31 L80.5 19 L71 27 Z" fill={innerEarColor} fillOpacity="0.82" />
            </g>
          )}

          {/* Rounded Studio Mascot Head */}
          <ellipse cx="60" cy="49" rx="28.5" ry="26.5" fill={shellFill} stroke="#232C55" strokeWidth="2.5" />

          {/* Glossy Dark Visor */}
          <rect x="36.5" y="36.5" width="47" height="22" rx="11" fill="#18213D" />
          <path d="M42 40 Q60 37.5 78 40" stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="2" strokeLinecap="round" fill="none" />

          {/* Luminous Visor Eyes */}
          <ellipse cx="49" cy="47.5" rx="4.6" ry="5.4" fill={eyeColor} />
          <ellipse cx="71" cy="47.5" rx="4.6" ry="5.4" fill={eyeColor} />
          <circle cx="50.6" cy="45.2" r="2" fill="#FFFFFF" />
          <circle cx="72.6" cy="45.2" r="2" fill="#FFFFFF" />
          <circle cx="47.6" cy="50.2" r="1" fill="#FFFFFF" opacity="0.85" />
          <circle cx="69.6" cy="50.2" r="1" fill="#FFFFFF" opacity="0.85" />

          {/* Rosy Cheek Blush */}
          <ellipse cx="40.5" cy="60" rx="4.5" ry="2.2" fill="#FB7185" fillOpacity="0.48" />
          <ellipse cx="79.5" cy="60" rx="4.5" ry="2.2" fill="#FB7185" fillOpacity="0.48" />

          {/* Cute Mascot Smile */}
          {faceId === 'bear-mascot' || faceId === 'frog-mascot' ? (
            <path d="M53.5 62.5 Q60 68 66.5 62.5" stroke="#232C55" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          ) : (
            <path d="M53.5 63 Q56.8 67 60 63.5 Q63.2 67 66.5 63" stroke="#232C55" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          )}
        </g>
      );
    }

    return (
      <g>
        {/* Neck */}
        <rect x="53.5" y="68" width="13" height="10" rx="5" fill={skinTone} />

        {/* Back Hair Styles */}
        {faceId === 'sunny-crop' && (
          <path d="M27 50 C27 20 93 20 93 50 L95 72 C84 76 76 74 74 68 L46 68 C44 74 36 76 25 72 Z" fill={hairColor} />
        )}
        {(faceId === 'berry-waves' || faceId === 'red-girl') && (
          <path d="M24 50 C23 17 97 17 96 50 Q99 69 90 78 Q78 74 74 68 L46 68 Q42 74 30 78 Q21 69 24 50 Z" fill={hairColor} />
        )}
        {faceId === 'mochi-fringe' && (
          <path d="M29 48 C29 19 91 19 91 48 L92 67 L28 67 Z" fill={hairColor} />
        )}
        {faceId === 'clover-pigtails' && (
          <g>
            <path d="M28 38 C16 40 13 59 19 76 C26 78 32 70 33 58 Z" fill={hairColor} />
            <path d="M92 38 C104 40 107 59 101 76 C94 78 88 70 87 58 Z" fill={hairColor} />
            <circle cx="29.5" cy="39" r="3.6" fill={accentColor} />
            <circle cx="90.5" cy="39" r="3.6" fill={accentColor} />
          </g>
        )}

        {/* Cute Ears */}
        <circle cx="33" cy="52" r="4.8" fill={skinTone} />
        <circle cx="87" cy="52" r="4.8" fill={skinTone} />

        {/* Chibi Anime Rounded Head */}
        <path
          d="M34 49 C34 26 86 26 86 49 C86 67 74 75 60 75 C46 75 34 67 34 49 Z"
          fill={skinTone}
          stroke="#1E293B"
          strokeWidth="1.4"
          strokeOpacity="0.14"
        />

        {/* Cute Hair Front & Bangs */}
        {faceId === 'sprout-curl' ? (
          <g>
            <path d="M33 44 C33 19 87 19 87 44 C78 33 67 32 60 36 C52 31 41 33 33 44 Z" fill={hairColor} />
            <path d="M59 23 Q64 13 71 19 Q66 24 61 24 Z" fill={hairColor} />
            <circle cx="44" cy="30" r="6" fill={hairColor} />
            <circle cx="76" cy="30" r="6" fill={hairColor} />
          </g>
        ) : faceId === 'breezy-fade' || faceId === 'dev-classic' ? (
          <path d="M33 43 C34 19 86 19 87 43 C75 31 53 28 33 43 Z" fill={hairColor} />
        ) : faceId === 'mochi-fringe' ? (
          <path d="M33 41 C34 18 86 18 87 41 Q74 37 60 40 Q46 37 33 41 Z" fill={hairColor} />
        ) : faceId === 'clover-pigtails' ? (
          <path d="M33 44 C34 18 86 18 87 44 L78 35 L71 42 L60 32 L49 42 L42 35 Z" fill={hairColor} />
        ) : (
          <path d="M33 43 C35 19 85 19 87 43 C77 32 64 31 60 37 C56 31 43 32 33 43 Z" fill={hairColor} />
        )}

        {/* Hair Highlight Shine */}
        <path d="M44 27 Q60 23.5 76 27" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="2.5" strokeLinecap="round" fill="none" />

        {/* Gentle Brows */}
        <path d="M43 42.5 Q48.5 40 53.5 42.5" stroke={hairColor} strokeWidth="1.7" strokeLinecap="round" fill="none" opacity="0.78" />
        <path d="M66.5 42.5 Q71.5 40 77 42.5" stroke={hairColor} strokeWidth="1.7" strokeLinecap="round" fill="none" opacity="0.78" />

        {/* Cute Expressive Black-Dot Eyes */}
        <ellipse cx="48.5" cy="51.2" rx="3.5" ry="4.4" fill="#182038" />
        <ellipse cx="71.5" cy="51.2" rx="3.5" ry="4.4" fill="#182038" />
        {/* Tiny Soft Catchlight Dot for Warmth */}
        <circle cx="49.7" cy="49.4" r="1.15" fill="#FFFFFF" opacity="0.85" />
        <circle cx="72.7" cy="49.4" r="1.15" fill="#FFFFFF" opacity="0.85" />

        {/* Rosy Cheek Blush */}
        <ellipse cx="40.5" cy="58.5" rx="4.6" ry="2.5" fill="#FB7185" fillOpacity="0.45" />
        <ellipse cx="79.5" cy="58.5" rx="4.6" ry="2.5" fill="#FB7185" fillOpacity="0.45" />

        {/* Cute Friendly Smile */}
        <path d="M54.5 62 Q60 66.8 65.5 62" stroke="#7A3428" strokeWidth="2.1" strokeLinecap="round" fill="none" />
      </g>
    );
  };

  const renderAccessory = () => {
    switch (accessoryId) {
      case 'headset':
        return (
          <g>
            <path
              d="M31 50 C31 23 89 23 89 50"
              fill="none"
              stroke="#334155"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <rect x="25.5" y="42" width="8.5" height="17" rx="4" fill={accentColor} />
            <rect x="86" y="42" width="8.5" height="17" rx="4" fill={accentColor} />
            <path d="M30 57 Q35 66 47 65" fill="none" stroke="#334155" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        );
      case 'glasses':
        return isMascot ? null : (
          <g stroke="#334155" strokeWidth="1.9" fill="none">
            <circle cx="48.5" cy="51" r="8" fill="#FFFFFF" fillOpacity="0.16" />
            <circle cx="71.5" cy="51" r="8" fill="#FFFFFF" fillOpacity="0.16" />
            <line x1="56.5" y1="51" x2="63.5" y2="51" />
          </g>
        );
      case 'star-clip':
        return (
          <path
            d="M78 30 L79.8 33.8 L84 34.4 L81 37.3 L81.7 41.4 L78 39.5 L74.3 41.4 L75 37.3 L72 34.4 L76.2 33.8 Z"
            fill="#FBBF24"
            stroke="#FFFFFF"
            strokeWidth="1.2"
          />
        );
      case 'cat-beanie':
        return (
          <g>
            <path d="M36 29 L41 14 L51 24 Z" fill={accentColor} />
            <path d="M84 29 L79 14 L69 24 Z" fill={accentColor} />
            <path d="M33 36 C36 20 84 20 87 36 Z" fill={accentColor} />
            <rect x="32" y="33" width="56" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.35" />
          </g>
        );
      case 'halo-visor':
        return (
          <ellipse
            cx="60"
            cy="13.5"
            rx="18"
            ry="4.2"
            fill="none"
            stroke="#34D399"
            strokeWidth="3"
          />
        );
      case 'ribbon-bow':
        return (
          <g transform="translate(76, 26) rotate(14)">
            <path d="M0 0 L-10 -5 L-10 5 Z" fill="#F43F5E" stroke="#FFFFFF" strokeWidth="1" />
            <path d="M0 0 L10 -5 L10 5 Z" fill="#F43F5E" stroke="#FFFFFF" strokeWidth="1" />
            <circle cx="0" cy="0" r="3" fill="#FDA4AF" stroke="#FFFFFF" strokeWidth="0.9" />
          </g>
        );
      case 'beret-hat':
        return (
          <g>
            <path d="M32 34 C33 17 85 15 90 30 C82 36 42 37 32 34 Z" fill="#7C3AED" stroke="#4C1D95" strokeWidth="1.6" />
            <path d="M58 17 L61 12" stroke="#4C1D95" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M33 34 C46 37 74 36 88 30" fill="none" stroke="#DDD6FE" strokeWidth="1.6" />
          </g>
        );
      case 'cheek-bandaid':
        return (
          <g transform="translate(75, 57) rotate(-18)">
            <rect x="-7" y="-3.2" width="14" height="6.4" rx="2.8" fill="#FFE4E6" stroke="#FB7185" strokeWidth="1" />
            <circle cx="-2.5" cy="0" r="0.8" fill="#F43F5E" />
            <circle cx="0" cy="0" r="0.8" fill="#F43F5E" />
            <circle cx="2.5" cy="0" r="0.8" fill="#F43F5E" />
          </g>
        );
      default:
        return null;
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={className}
      role="img"
      aria-label={label || 'VRealm avatar'}
    >
      <circle cx="60" cy="60" r="56" fill="#E2E8F0" fillOpacity="0.35" />
      <clipPath id={`clip-${uid}`}>
        <circle cx="60" cy="60" r="54" />
      </clipPath>
      <g clipPath={`url(#clip-${uid})`}>
        {renderClothes()}
        {renderFace()}
        {renderAccessory()}
      </g>
    </svg>
  );
};
