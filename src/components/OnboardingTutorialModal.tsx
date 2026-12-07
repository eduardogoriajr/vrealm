/**
 * @fileoverview Interactive 4-step Onboarding Tutorial shown automatically on a
 * user's first entry and replayable anytime via the Guide control.
 */

import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Compass,
  Palette,
  Radio,
  WifiOff,
  X,
} from 'lucide-react';
import { DEFAULT_AVATAR } from '../core/avatarConfig.ts';
import { AvatarSvg } from './AvatarSvg.tsx';

interface OnboardingTutorialModalProps {
  open: boolean;
  onFinish: () => void;
}

const STEPS = [
  {
    step: '01',
    title: 'Walk & Customize Spatial Rooms',
    description:
      'Pick a Classroom, Round Office Hub, Blank Studio, or join a friend by Room Code. Tap tiles, use WASD/Arrows, toggle Fullscreen mode, or reshape desks with Edit Layout.',
    tip: 'Tip: New accounts start clean with the open Public Lounge and can create or join rooms by code.',
    icon: Building2,
    accent: 'from-sky-500 to-indigo-600',
  },
  {
    step: '02',
    title: 'Voice Lounge & Room Chat',
    description:
      'Open the Voice Lounge inside any room to switch between Open Mic, Push-to-Talk (Spacebar), or Spatial Proximity (within 2 tiles), alongside synced room chat.',
    tip: 'Tip: Mute, Speakers, and Listen-Only controls work even without a hardware microphone.',
    icon: Radio,
    accent: 'from-emerald-500 to-teal-600',
  },
  {
    step: '03',
    title: 'Cloud Mascot, Avatars & 5 Themes',
    description:
      'Choose the Cloud Mascot or dot-eye character presets, pick outfits like Sailor Collar or Studio Overalls, and switch across 5 Light and Dark workspace themes.',
    tip: 'Tip: Open the theme palette menu in the top header anytime.',
    icon: Palette,
    accent: 'from-violet-500 to-fuchsia-600',
  },
  {
    step: '04',
    title: 'Persistent Accounts & Offline Sync',
    description:
      'Signed-in accounts persist in SQLite (or local browser storage when hosted statically) across refreshes, while Guest Space clears automatically upon logging out.',
    tip: 'Tip: Click your profile card in the navigation sidebar anytime to view preferences or notices.',
    icon: WifiOff,
    accent: 'from-amber-500 to-orange-600',
  },
] as const;

export const OnboardingTutorialModal: React.FC<OnboardingTutorialModalProps> = ({
  open,
  onFinish,
}) => {
  const [index, setIndex] = useState(0);

  if (!open) return null;

  const current = STEPS[index];
  const Icon = current.icon;
  const isLast = index === STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-tour-title"
    >
      <div className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800">
        <div className={`bg-gradient-to-br ${current.accent} text-white p-6 relative`}>
          <button
            type="button"
            onClick={onFinish}
            aria-label="Skip workspace tutorial"
            className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-4 pr-10">
            <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              {index === 0 ? (
                <AvatarSvg appearance={DEFAULT_AVATAR} size={56} label="Cloud Mascot guide" />
              ) : (
                <Icon className="w-8 h-8 text-white" />
              )}
            </div>
            <div>
              <p className="text-xs font-mono font-bold uppercase tracking-[0.18em] text-white/90">
                Quick Guide · {current.step} / 0{STEPS.length}
              </p>
              <h2 id="onboarding-tour-title" className="font-display text-xl sm:text-2xl font-bold mt-0.5">
                {current.title}
              </h2>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-base text-slate-700 dark:text-slate-200 leading-relaxed">
            {current.description}
          </p>

          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 p-4 flex items-start gap-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <Compass className="w-4 h-4 text-sky-500 shrink-0 mt-1" />
            <span>{current.tip}</span>
          </div>

          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-1.5">
              {STEPS.map((s, i) => (
                <button
                  key={s.step}
                  type="button"
                  aria-label={`Go to step ${i + 1}`}
                  onClick={() => setIndex(i)}
                  className={`h-2.5 rounded-full transition-all cursor-pointer ${
                    i === index ? 'w-8 bg-sky-500' : 'w-2.5 bg-slate-300 dark:bg-slate-700'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              {index > 0 ? (
                <button
                  type="button"
                  onClick={() => setIndex((prev) => Math.max(0, prev - 1))}
                  className="min-h-[46px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onFinish}
                  className="min-h-[46px] px-3.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Skip tour
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (isLast) {
                    onFinish();
                  } else {
                    setIndex((prev) => prev + 1);
                  }
                }}
                className="min-h-[46px] px-5 rounded-xl vr-accent-gradient text-white font-display text-sm font-bold flex items-center gap-1.5 shadow-md hover:brightness-105 cursor-pointer"
              >
                {isLast ? 'Finish' : 'Next'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
