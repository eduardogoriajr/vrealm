/**
 * @fileoverview Single unified 5-theme selector popover replacing duplicate
 * dark-mode buttons across the workspace.
 */

import React, { useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { getThemeDefinition, VREALM_THEMES } from '../core/themes.ts';
import type { ThemeId } from '../core/types.ts';

interface ThemePickerProps {
  themeId: ThemeId;
  onSelectTheme: (id: ThemeId) => void;
}

export const ThemePicker: React.FC<ThemePickerProps> = ({ themeId, onSelectTheme }) => {
  const [open, setOpen] = useState(false);
  const current = getThemeDefinition(themeId);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Open theme selector"
        aria-expanded={open}
        className="min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-bold flex items-center gap-2 cursor-pointer"
      >
        <Palette className="w-4 h-4 text-sky-500" />
        <span className="hidden sm:inline">{current.label}</span>
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            role="menu"
            aria-label="Workspace themes"
            className="absolute right-0 mt-2 w-68 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-2 z-50 space-y-1"
          >
            <p className="px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Themes (5)
            </p>
            {VREALM_THEMES.map((theme) => {
              const active = theme.id === themeId;
              return (
                <button
                  key={theme.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => {
                    onSelectTheme(theme.id);
                    setOpen(false);
                  }}
                  className={`w-full min-h-[48px] px-2.5 py-2 rounded-xl flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-lg border border-slate-300 dark:border-slate-600 flex overflow-hidden shrink-0">
                      <span className="w-1/2 h-full" style={{ backgroundColor: theme.previewSidebar }} />
                      <span className="w-1/2 h-full" style={{ backgroundColor: theme.previewAccent }} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{theme.label}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {theme.subtitle}
                      </p>
                    </div>
                  </div>
                  {active && <Check className="w-4 h-4 text-sky-500 shrink-0" />}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
