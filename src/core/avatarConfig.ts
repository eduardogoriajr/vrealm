/**
 * @fileoverview Modular avatar catalog and filtering utilities for VRealm.
 * Uses simple, playful non-person preset names and rich hairstyle, outfit,
 * skin tone, hair color, and accessory combinations.
 */

import type { AvatarAppearance } from './types.ts';

/** Category buckets available in the Avatar Customizer. */
export type AvatarPartCategory = 'Clothes' | 'Faces' | 'Accessories';

/** Descriptor for a selectable avatar garment, head/face, or accessory. */
export interface AvatarCatalogItem {
  id: string;
  category: AvatarPartCategory;
  name: string;
  tagline: string;
  badgeColor: string;
}

/** Curated skin tone swatches for inclusive personalization. */
export const AVATAR_SKIN_TONES = [
  { id: 'ivory', label: 'Porcelain', hex: '#FFE7D6' },
  { id: 'warm', label: 'Warm Peach', hex: '#F7C9AA' },
  { id: 'honey', label: 'Golden Honey', hex: '#DBA070' },
  { id: 'umber', label: 'Rich Umber', hex: '#A36645' },
  { id: 'espresso', label: 'Deep Espresso', hex: '#633B28' },
] as const;

/** Curated hair dye / shade swatches for cute human hairstyles. */
export const AVATAR_HAIR_COLORS = [
  { id: 'cocoa', label: 'Warm Cocoa', hex: '#4A2C20' },
  { id: 'midnight', label: 'Ink Black', hex: '#1E2436' },
  { id: 'honey-blonde', label: 'Honey Blonde', hex: '#D99B4E' },
  { id: 'berry', label: 'Berry Rose', hex: '#C84B6B' },
  { id: 'matcha', label: 'Sage Mint', hex: '#2D8B78' },
  { id: 'lavender', label: 'Soft Lilac', hex: '#7E6BC4' },
] as const;

/** Curated brand-harmonious accent colors for outfits and badges. */
export const AVATAR_ACCENT_COLORS = [
  { id: 'sky', label: 'Sky Blue', hex: '#4DB8FF' },
  { id: 'indigo', label: 'Cobalt Indigo', hex: '#4B5FA6' },
  { id: 'emerald', label: 'Mint Pine', hex: '#10B981' },
  { id: 'amber', label: 'Sunny Amber', hex: '#F59E0B' },
  { id: 'coral', label: 'Coral Pink', hex: '#F43F5E' },
] as const;

/** Full searchable avatar part catalog with simple, playful, non-person names. */
export const AVATAR_CATALOG: AvatarCatalogItem[] = [
  // Faces / Heads
  {
    id: 'cloud-mascot',
    category: 'Faces',
    name: 'Cloud Mascot',
    tagline: 'Studio cat visor with glowing eyes',
    badgeColor: '#6E7FBF',
  },
  {
    id: 'bunny-mascot',
    category: 'Faces',
    name: 'Mochi Bunny',
    tagline: 'Floppy ear visor with rosy eyes',
    badgeColor: '#F472B6',
  },
  {
    id: 'bear-mascot',
    category: 'Faces',
    name: 'Honey Bear',
    tagline: 'Round cub visor with warm amber eyes',
    badgeColor: '#F59E0B',
  },
  {
    id: 'frog-mascot',
    category: 'Faces',
    name: 'Sprout Frog',
    tagline: 'Mint studio pod with bright green eyes',
    badgeColor: '#10B981',
  },
  {
    id: 'shiba-mascot',
    category: 'Faces',
    name: 'Pochi Shiba',
    tagline: 'Sunny pup visor with cheerful eyes',
    badgeColor: '#FB923C',
  },
  {
    id: 'sunny-crop',
    category: 'Faces',
    name: 'Sunny Crop',
    tagline: 'Fluffy bob with rosy cheeks',
    badgeColor: '#F59E0B',
  },
  {
    id: 'berry-waves',
    category: 'Faces',
    name: 'Berry Waves',
    tagline: 'Cozy layered curls & gentle smile',
    badgeColor: '#EC4899',
  },
  {
    id: 'breezy-fade',
    category: 'Faces',
    name: 'Breezy Fade',
    tagline: 'Neat swept fringe & bright eyes',
    badgeColor: '#38BDF8',
  },
  {
    id: 'mochi-fringe',
    category: 'Faces',
    name: 'Mochi Fringe',
    tagline: 'Soft rounded bangs & cheerful grin',
    badgeColor: '#10B981',
  },
  {
    id: 'sprout-curl',
    category: 'Faces',
    name: 'Sprout Curl',
    tagline: 'Bouncy curls with tiny cowlick',
    badgeColor: '#14B8A6',
  },
  {
    id: 'clover-pigtails',
    category: 'Faces',
    name: 'Clover Pigtails',
    tagline: 'Bouncy twin tails & bright anime sparkle',
    badgeColor: '#EC4899',
  },

  // Clothes
  {
    id: 'campus-tee',
    category: 'Clothes',
    name: 'Campus Tee',
    tagline: 'Varsity collar polo & pocket pin',
    badgeColor: '#F59E0B',
  },
  {
    id: 'blazer-crest',
    category: 'Clothes',
    name: 'Blazer Crest',
    tagline: 'Crisp academy jacket & ribbon tie',
    badgeColor: '#3B82F6',
  },
  {
    id: 'studio-suit',
    category: 'Clothes',
    name: 'Studio Suit',
    tagline: 'Tailored presentation blazer',
    badgeColor: '#334155',
  },
  {
    id: 'tech-hoodie',
    category: 'Clothes',
    name: 'Tech Hoodie',
    tagline: 'Relaxed pullover with drawstrings',
    badgeColor: '#4DB8FF',
  },
  {
    id: 'varsity-jacket',
    category: 'Clothes',
    name: 'Varsity Jacket',
    tagline: 'Two-tone bomber over white tee',
    badgeColor: '#8B5CF6',
  },
  {
    id: 'cozy-cardigan',
    category: 'Clothes',
    name: 'Cozy Cardigan',
    tagline: 'Soft knit sweater with collar',
    badgeColor: '#10B981',
  },
  {
    id: 'sailor-collar',
    category: 'Clothes',
    name: 'Sailor Collar',
    tagline: 'Classic anime uniform & neck ribbon',
    badgeColor: '#0EA5E9',
  },
  {
    id: 'pastel-overalls',
    category: 'Clothes',
    name: 'Studio Overalls',
    tagline: 'Artist denim straps over pastel tee',
    badgeColor: '#6366F1',
  },
  {
    id: 'star-sweater',
    category: 'Clothes',
    name: 'Star Sweater',
    tagline: 'Oversized comfy knit with star crest',
    badgeColor: '#F43F5E',
  },

  // Accessories
  {
    id: 'none',
    category: 'Accessories',
    name: 'Clean Look',
    tagline: 'No extra headgear',
    badgeColor: '#64748B',
  },
  {
    id: 'headset',
    category: 'Accessories',
    name: 'Audio Headset',
    tagline: 'Voice room boom microphone',
    badgeColor: '#0EA5E9',
  },
  {
    id: 'glasses',
    category: 'Accessories',
    name: 'Round Glasses',
    tagline: 'Cute thin-wire study frames',
    badgeColor: '#6366F1',
  },
  {
    id: 'star-clip',
    category: 'Accessories',
    name: 'Star Clip',
    tagline: 'Sparkling pastel hair pin',
    badgeColor: '#F59E0B',
  },
  {
    id: 'cat-beanie',
    category: 'Accessories',
    name: 'Cat Beanie',
    tagline: 'Soft knitted ear beanie',
    badgeColor: '#F43F5E',
  },
  {
    id: 'halo-visor',
    category: 'Accessories',
    name: 'Focus Halo',
    tagline: 'Deep-study status ring',
    badgeColor: '#10B981',
  },
  {
    id: 'ribbon-bow',
    category: 'Accessories',
    name: 'Pastel Ribbon',
    tagline: 'Cheerful twin-loop satin bow',
    badgeColor: '#EC4899',
  },
  {
    id: 'beret-hat',
    category: 'Accessories',
    name: 'Artist Beret',
    tagline: 'Cozy tilted studio wool cap',
    badgeColor: '#8B5CF6',
  },
  {
    id: 'cheek-bandaid',
    category: 'Accessories',
    name: 'Sparkle Bandage',
    tagline: 'Playful chibi cheek sticker & charm',
    badgeColor: '#FB7185',
  },
];

/** Default avatar configuration assigned to demo and newly created accounts. */
export const DEFAULT_AVATAR: AvatarAppearance = {
  faceId: 'cloud-mascot',
  clothesId: 'tech-hoodie',
  accessoryId: 'star-clip',
  accentColor: '#4DB8FF',
  skinTone: '#F7C9AA',
  hairColor: '#4A2C20',
};

/**
 * Filters avatar catalog items by category and free-text query.
 */
export function filterAvatarCatalog(
  category: AvatarPartCategory,
  query: string
): AvatarCatalogItem[] {
  const normalized = query.trim().toLowerCase();
  return AVATAR_CATALOG.filter((item) => {
    if (item.category !== category) return false;
    if (!normalized) return true;
    return (
      item.name.toLowerCase().includes(normalized) ||
      item.tagline.toLowerCase().includes(normalized)
    );
  });
}

/**
 * Resolves a human-readable item name for an avatar piece ID.
 */
export function getAvatarPartLabel(id: string): string {
  return AVATAR_CATALOG.find((item) => item.id === id)?.name ?? 'Custom';
}

/** Maps any legacy avatar IDs seamlessly to the refreshed catalog. */
const LEGACY_ID_MAP: Record<string, string> = {
  'vrealm-cat': 'cloud-mascot',
  'guest-crop': 'sunny-crop',
  'red-girl': 'berry-waves',
  'dev-classic': 'breezy-fade',
  'nova-visor': 'cloud-mascot',
  'starry-buns': 'cloud-mascot',
  'campus-polo': 'campus-tee',
  'school-uniform': 'blazer-crest',
  'formal-attire': 'studio-suit',
  'it-hoodie': 'tech-hoodie',
  'studio-jacket': 'varsity-jacket',
};

/**
 * Validates and normalizes untrusted partial avatar payloads against known catalog IDs.
 */
export function sanitizeAvatarAppearance(
  input: Partial<AvatarAppearance> | undefined | null,
  fallback: AvatarAppearance = DEFAULT_AVATAR
): AvatarAppearance {
  const validIds = new Set(AVATAR_CATALOG.map((c) => c.id));
  const hexPattern = /^#[0-9a-fA-F]{6}$/;

  const mappedFace = input?.faceId ? LEGACY_ID_MAP[input.faceId] || input.faceId : undefined;
  const mappedClothes = input?.clothesId
    ? LEGACY_ID_MAP[input.clothesId] || input.clothesId
    : undefined;

  return {
    faceId: mappedFace && validIds.has(mappedFace) ? mappedFace : fallback.faceId,
    clothesId: mappedClothes && validIds.has(mappedClothes) ? mappedClothes : fallback.clothesId,
    accessoryId:
      input?.accessoryId && validIds.has(input.accessoryId)
        ? input.accessoryId
        : fallback.accessoryId,
    accentColor:
      input?.accentColor && hexPattern.test(input.accentColor)
        ? input.accentColor
        : fallback.accentColor,
    skinTone:
      input?.skinTone && hexPattern.test(input.skinTone)
        ? input.skinTone
        : fallback.skinTone,
    hairColor:
      input?.hairColor && hexPattern.test(input.hairColor)
        ? input.hairColor
        : fallback.hairColor,
  };
}
