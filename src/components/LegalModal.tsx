/**
 * @fileoverview Tabbed Terms, Privacy, and Prototype Notice dialog explaining
 * UI/UX prototyping intent, SQLite/local storage persistence, and voice privacy.
 */

import React, { useState } from 'react';
import { FileText, Info, ShieldCheck, X } from 'lucide-react';

interface LegalModalProps {
  open: boolean;
  initialTab?: 'terms' | 'privacy' | 'disclaimer';
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  open,
  initialTab = 'disclaimer',
  onClose,
}) => {
  const [tab, setTab] = useState<'terms' | 'privacy' | 'disclaimer'>(initialTab);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div className="w-full sm:max-w-xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-5 max-h-[88vh] flex flex-col">
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden shrink-0" />

        <div className="flex items-start justify-between gap-3 shrink-0">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-600 dark:text-sky-400">
              Application Documentation
            </p>
            <h2
              id="legal-modal-title"
              className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white"
            >
              Terms, Privacy &amp; Notice
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal disclaimer modal"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => setTab('disclaimer')}
            className={`min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'disclaimer'
                ? 'bg-[#232C55] dark:bg-sky-500 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Info className="w-4 h-4" />
            Notice
          </button>
          <button
            type="button"
            onClick={() => setTab('terms')}
            className={`min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'terms'
                ? 'bg-[#232C55] dark:bg-sky-500 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <FileText className="w-4 h-4" />
            Terms
          </button>
          <button
            type="button"
            onClick={() => setTab('privacy')}
            className={`min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'privacy'
                ? 'bg-[#232C55] dark:bg-sky-500 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            Privacy
          </button>
        </div>

        <div className="overflow-y-auto pr-1 space-y-4 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
          {tab === 'disclaimer' && (
            <>
              <div className="rounded-2xl bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 p-4">
                <p className="font-display font-bold text-slate-900 dark:text-white mb-1 text-base">
                  Educational UI/UX Prototype
                </p>
                <p className="text-sm leading-relaxed">
                  VRealm is an interactive UI/UX design and engineering project exploring
                  mobile-first spatial workspaces, responsive ergonomics, and offline Progressive
                  Web App persistence, developed with Gemini Hydrogen (2026).
                </p>
              </div>
              <ul className="space-y-2.5 text-sm sm:text-[15px] list-disc pl-5">
                <li>
                  <strong>Sample Room Data:</strong> Public Lounge and Guest Space rooms use
                  fictional placeholder labels and contain no real personal or school records.
                </li>
                <li>
                  <strong>As-Is Prototype:</strong> Provided as-is for UI/UX testing without
                  commercial warranties. Avoid storing sensitive real-world credentials.
                </li>
                <li>
                  <strong>Zero Paid Cloud Keys:</strong> Runs standalone on Node/SQLite or static
                  hosts like Vercel without requiring Google API keys or external paid services.
                </li>
              </ul>
            </>
          )}

          {tab === 'terms' && (
            <ul className="space-y-2.5 text-sm sm:text-[15px] list-disc pl-5">
              <li>
                <strong>Permitted Testing:</strong> Explore virtual rooms, customize floorplans,
                personalize avatars, and test audio controls freely for UI/UX evaluation.
              </li>
              <li>
                <strong>Guest Session Reset:</strong> Temporary Guest sessions and any rooms or
                messages created inside Guest mode are deleted automatically when you log out.
              </li>
              <li>
                <strong>Registered Accounts:</strong> Accounts created via Sign Up persist in the
                SQLite database (when running with Node) or browser storage (in static deployments).
              </li>
            </ul>
          )}

          {tab === 'privacy' && (
            <ul className="space-y-2.5 text-sm sm:text-[15px] list-disc pl-5">
              <li>
                <strong>Account &amp; Offline Storage:</strong> Registered passwords are salted and
                hashed on disk in SQLite (or via WebCrypto in static mode). Theme choices and offline
                queues stay local on your device.
              </li>
              <li>
                <strong>Microphone &amp; Voice Rooms:</strong> Microphone access is only requested
                after pressing Join Voice. Audio streams route directly via WebRTC and are never
                recorded to disk.
              </li>
              <li>
                <strong>Notification Filtering:</strong> Browser push alerts are opt-in and respect
                your muted or blocked handle rules in Privacy Settings.
              </li>
            </ul>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[48px] rounded-xl vr-accent-gradient text-white font-display font-bold text-base cursor-pointer shrink-0"
        >
          Close
        </button>
      </div>
    </div>
  );
};
