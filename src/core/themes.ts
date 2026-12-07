/**
 * @fileoverview Five cohesive visual themes for VRealm supporting bright study
 * paper palettes and deep obsidian/arctic dark modes.
 */

import type { ThemeId } from './types.ts';

export interface ThemeDefinition {
  id: ThemeId;
  label: string;
  subtitle: string;
  isDark: boolean;
  previewBg: string;
  previewSidebar: string;
  previewAccent: string;
  metaThemeColor: string;
}

export const VREALM_THEMES: ThemeDefinition[] = [
  {
    id: 'studio-day',
    label: 'Studio Day',
    subtitle: 'Cloud sky & deep indigo light',
    isDark: false,
    previewBg: '#F4F7FC',
    previewSidebar: '#1B254B',
    previewAccent: '#38BDF8',
    metaThemeColor: '#1B254B',
  },
  {
    id: 'campus-sage',
    label: 'Campus Sage',
    subtitle: 'Warm paper & pine green',
    isDark: false,
    previewBg: '#F6F7F2',
    previewSidebar: '#1E3A34',
    previewAccent: '#10B981',
    metaThemeColor: '#1E3A34',
  },
  {
    id: 'midnight-slate',
    label: 'Midnight Slate',
    subtitle: 'Deep obsidian & sky blue',
    isDark: true,
    previewBg: '#090F1E',
    previewSidebar: '#10172F',
    previewAccent: '#38BDF8',
    metaThemeColor: '#090F1E',
  },
  {
    id: 'amber-dusk',
    label: 'Amber Dusk',
    subtitle: 'Charcoal espresso & gold',
    isDark: true,
    previewBg: '#14110F',
    previewSidebar: '#231C18',
    previewAccent: '#F59E0B',
    metaThemeColor: '#14110F',
  },
  {
    id: 'aurora-nord',
    label: 'Aurora Nord',
    subtitle: 'Arctic navy & mint glow',
    isDark: true,
    previewBg: '#0B1520',
    previewSidebar: '#112233',
    previewAccent: '#2DD4BF',
    metaThemeColor: '#0B1520',
  },
];

export function getThemeDefinition(id: string | undefined | null): ThemeDefinition {
  return VREALM_THEMES.find((t) => t.id === id) ?? VREALM_THEMES[0];
}
