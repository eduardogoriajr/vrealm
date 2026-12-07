/**
 * @fileoverview Accessible Social Sharing Sheet supporting native Web Share API,
 * clipboard link copy, and quick social compose intents without external trackers.
 */

import React, { useState } from 'react';
import { Check, Copy, Mail, MessageSquareShare, Share2, X } from 'lucide-react';
import type { SocialSharePayload } from '../core/notifications.ts';

interface ShareModalProps {
  payload: SocialSharePayload | null;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({ payload, onClose }) => {
  const [copied, setCopied] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  if (!payload) return null;

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url: payload.url,
      });
      setStatusNote('Shared via device sheet.');
    } catch {
      // User dismissed native share sheet
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${payload.text}: ${payload.url}`);
      setCopied(true);
      setStatusNote('Invite copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatusNote('Select and copy the link above.');
    }
  };

  const mailtoUrl = `mailto:?subject=${encodeURIComponent(payload.title)}&body=${encodeURIComponent(
    `${payload.text}\n\n${payload.url}`
  )}`;

  const xShareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    `${payload.text} ${payload.url}`
  )}`;

  const linkedinUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
    payload.url
  )}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4 sm:hidden" />
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-600 dark:text-sky-400">
              Social Share
            </p>
            <h2 id="share-modal-title" className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              {payload.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mb-4 leading-relaxed">
          {payload.text}
        </p>

        <div className="flex items-center gap-2 p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 mb-4">
          <input
            type="text"
            readOnly
            value={payload.url}
            aria-label="Share URL"
            className="flex-1 bg-transparent text-sm font-mono text-slate-700 dark:text-slate-200 px-2 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-sky-500 text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {canNativeShare && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="min-h-[48px] px-3 rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              System Share
            </button>
          )}
          <a
            href={mailtoUrl}
            className="min-h-[48px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-2"
          >
            <Mail className="w-4 h-4" />
            Email Invite
          </a>
          <a
            href={xShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[48px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-2"
          >
            <MessageSquareShare className="w-4 h-4" />
            Post on X
          </a>
          <a
            href={linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[48px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-2"
          >
            <Share2 className="w-4 h-4" />
            LinkedIn
          </a>
        </div>

        {statusNote && (
          <p className="mt-3 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            {statusNote}
          </p>
        )}
      </div>
    </div>
  );
};
