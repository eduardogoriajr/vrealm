/**
 * @fileoverview Interactive Avatar Customizer allowing live customization of
 * Faces, Clothes, Accessories, Skin Tones, Hair Colors, and Accent Palettes.
 */

import React, { useMemo, useState } from 'react';
import { Check, RotateCcw, Search, Sparkles } from 'lucide-react';
import {
  AVATAR_ACCENT_COLORS,
  AVATAR_HAIR_COLORS,
  AVATAR_SKIN_TONES,
  DEFAULT_AVATAR,
  filterAvatarCatalog,
  getAvatarPartLabel,
  type AvatarPartCategory,
} from '../core/avatarConfig.ts';
import type { AvatarAppearance } from '../core/types.ts';
import { AvatarSvg } from './AvatarSvg.tsx';

interface AvatarCustomizerProps {
  currentAvatar: AvatarAppearance;
  isOnline: boolean;
  onSaveAvatar: (next: AvatarAppearance) => Promise<void>;
}

const TABS: AvatarPartCategory[] = ['Faces', 'Clothes', 'Accessories'];

export const AvatarCustomizer: React.FC<AvatarCustomizerProps> = ({
  currentAvatar,
  isOnline,
  onSaveAvatar,
}) => {
  const [draft, setDraft] = useState<AvatarAppearance>(currentAvatar);
  const [activeTab, setActiveTab] = useState<AvatarPartCategory>('Faces');
  const [searchQuery, setSearchQuery] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const items = useMemo(
    () => filterAvatarCatalog(activeTab, searchQuery),
    [activeTab, searchQuery]
  );

  const selectPart = (id: string) => {
    setSavedNotice(false);
    setDraft((prev) => {
      if (activeTab === 'Clothes') return { ...prev, clothesId: id };
      if (activeTab === 'Faces') return { ...prev, faceId: id };
      return { ...prev, accessoryId: id };
    });
  };

  const isSelected = (id: string) => {
    if (activeTab === 'Clothes') return draft.clothesId === id;
    if (activeTab === 'Faces') return draft.faceId === id;
    return draft.accessoryId === id;
  };

  const handleSave = async () => {
    await onSaveAvatar(draft);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2600);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs sm:text-[13px] font-semibold uppercase tracking-[0.18em] text-sky-600 dark:text-sky-400">
            Identity Studio
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Customize Avatar
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setDraft(DEFAULT_AVATAR);
              setSavedNotice(false);
            }}
            className="min-h-[46px] px-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-sm font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="min-h-[46px] px-5 rounded-xl vr-accent-gradient text-white font-display font-bold text-sm sm:text-base flex items-center gap-2 shadow-lg hover:brightness-105 cursor-pointer"
          >
            {savedNotice ? <Check className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
            {savedNotice
              ? isOnline
                ? 'Look Saved!'
                : 'Queued Offline!'
              : 'Save Avatar Look'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Live Preview Stage */}
        <section className="lg:col-span-5 rounded-3xl vr-hero-gradient text-white p-6 sm:p-8 flex flex-col items-center justify-between shadow-xl">
          <div className="w-full flex items-center justify-between text-xs sm:text-sm text-sky-200">
            <span className="uppercase tracking-widest font-semibold">Live Preview</span>
            <span className="font-mono">Custom Style</span>
          </div>

          <div className="my-5 w-44 h-44 rounded-full bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center shadow-2xl">
            <AvatarSvg appearance={draft} size={156} label="Avatar live preview" />
          </div>

          <div className="w-full space-y-4">
            <div className="text-center text-sm text-slate-200">
              {getAvatarPartLabel(draft.faceId)} · {getAvatarPartLabel(draft.clothesId)} ·{' '}
              {getAvatarPartLabel(draft.accessoryId)}
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-200 mb-1.5">
                Skin Tone
              </p>
              <div className="flex items-center justify-between gap-2">
                {AVATAR_SKIN_TONES.map((tone) => (
                  <button
                    key={tone.id}
                    type="button"
                    aria-label={`Select skin tone ${tone.label}`}
                    onClick={() => setDraft((prev) => ({ ...prev, skinTone: tone.hex }))}
                    style={{ backgroundColor: tone.hex }}
                    className={`min-h-[44px] flex-1 rounded-xl border-2 transition-transform cursor-pointer ${
                      draft.skinTone === tone.hex
                        ? 'border-white scale-105 shadow-md'
                        : 'border-white/25'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-200 mb-1.5">
                Hair Color
              </p>
              <div className="flex items-center justify-between gap-2">
                {AVATAR_HAIR_COLORS.map((hair) => (
                  <button
                    key={hair.id}
                    type="button"
                    aria-label={`Select hair color ${hair.label}`}
                    onClick={() => setDraft((prev) => ({ ...prev, hairColor: hair.hex }))}
                    style={{ backgroundColor: hair.hex }}
                    className={`min-h-[44px] flex-1 rounded-xl border-2 transition-transform cursor-pointer ${
                      draft.hairColor === hair.hex
                        ? 'border-white scale-105 shadow-md'
                        : 'border-white/25'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-200 mb-1.5">
                Outfit Accent
              </p>
              <div className="flex items-center justify-between gap-2">
                {AVATAR_ACCENT_COLORS.map((color) => (
                  <button
                    key={color.id}
                    type="button"
                    aria-label={`Select accent color ${color.label}`}
                    onClick={() => setDraft((prev) => ({ ...prev, accentColor: color.hex }))}
                    style={{ backgroundColor: color.hex }}
                    className={`min-h-[44px] flex-1 rounded-xl border-2 transition-transform cursor-pointer ${
                      draft.accentColor === color.hex
                        ? 'border-white scale-105 shadow-md'
                        : 'border-white/25'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Catalog & Search Picker */}
        <section className="lg:col-span-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800 flex-1">
              {TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`min-h-[44px] rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                    activeTab === tab
                      ? 'bg-[#232C55] dark:bg-sky-500 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="relative sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${activeTab.toLowerCase()}...`}
                className="w-full min-h-[48px] pl-10 pr-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm sm:text-base text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {items.map((item) => {
              const selected = isSelected(item.id);
              const previewAppearance: AvatarAppearance = {
                ...draft,
                clothesId: item.category === 'Clothes' ? item.id : draft.clothesId,
                faceId: item.category === 'Faces' ? item.id : draft.faceId,
                accessoryId: item.category === 'Accessories' ? item.id : draft.accessoryId,
              };

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectPart(item.id)}
                  className={`p-4 rounded-2xl border-2 text-left flex items-center gap-4 cursor-pointer ${
                    selected
                      ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/40'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="w-16 h-16 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                    <AvatarSvg appearance={previewAppearance} size={56} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                      {item.name}
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                      {item.tagline}
                    </p>
                  </div>
                  {selected && (
                    <div className="w-7 h-7 rounded-full bg-sky-500 text-white flex items-center justify-center shrink-0">
                      <Check className="w-4 h-4" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
