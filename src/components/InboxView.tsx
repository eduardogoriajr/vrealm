/**
 * @fileoverview VRealm Inbox view featuring searchable message threads, room
 * quick-links, message dismissal/deletion, replies, and offline-capable composition.
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCheck,
  Inbox as InboxIcon,
  MailPlus,
  Reply,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type { InboxMessage } from '../core/types.ts';

interface InboxViewProps {
  messages: InboxMessage[];
  isOnline: boolean;
  onSendMessage: (payload: {
    toHandle: string;
    subject: string;
    body: string;
    roomId?: string;
  }) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onMarkRead: (messageId: string) => Promise<void>;
  onEnterRoom: (roomId: string) => void;
}

export const InboxView: React.FC<InboxViewProps> = ({
  messages,
  isOnline,
  onSendMessage,
  onDeleteMessage,
  onMarkRead,
  onEnterRoom,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [composeOpen, setComposeOpen] = useState(false);
  const [toHandle, setToHandle] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter(
      (m) =>
        m.from.toLowerCase().includes(q) ||
        m.fromHandle.toLowerCase().includes(q) ||
        m.subject.toLowerCase().includes(q) ||
        m.body.toLowerCase().includes(q)
    );
  }, [messages, searchQuery]);

  const handleOpenReply = (msg: InboxMessage) => {
    onMarkRead(msg.id);
    setToHandle(msg.fromHandle);
    setSubject(msg.subject.startsWith('Re:') ? msg.subject : `Re: ${msg.subject}`);
    setBody('');
    setComposeOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    await onSendMessage({
      toHandle: toHandle.trim() || '@team',
      subject: subject.trim() || 'Workspace Note',
      body: body.trim(),
    });
    setToHandle('');
    setSubject('');
    setBody('');
    setComposeOpen(false);
  };

  const formatTime = (ts: number) =>
    new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs sm:text-[13px] font-semibold uppercase tracking-[0.18em] text-sky-600 dark:text-sky-400">
            Workspace Messages
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Inbox
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            setToHandle('');
            setSubject('');
            setBody('');
            setComposeOpen(true);
          }}
          className="min-h-[48px] px-5 rounded-2xl bg-gradient-to-r from-[#4DB8FF] to-[#4E67C2] text-white font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg shadow-sky-500/20 hover:brightness-105 cursor-pointer"
        >
          <MailPlus className="w-5 h-5" />
          Compose Message
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search messages by sender, @handle, or subject..."
          className="w-full min-h-[48px] pl-10 pr-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm sm:text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
        />
      </div>

      {filteredMessages.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center">
          <InboxIcon className="w-11 h-11 text-slate-400 mx-auto mb-3" />
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Inbox is clear
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-1.5">
            New meeting alerts and teammate notes will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredMessages.map((msg) => (
            <article
              key={msg.id}
              onClick={() => onMarkRead(msg.id)}
              className={`rounded-2xl p-5 border transition-colors ${
                msg.read
                  ? 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800'
                  : 'bg-sky-50/70 dark:bg-sky-950/30 border-sky-300 dark:border-sky-800'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {msg.from}
                    </span>{' '}
                    · {msg.fromHandle} · Received {formatTime(msg.receivedAt)}
                    {msg.pendingSync ? ' · Queued offline' : ''}
                  </p>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-1">
                    {msg.subject}
                  </h2>
                  <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                    {msg.body}
                  </p>
                </div>

                <div
                  className="flex flex-wrap items-center gap-2 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  {msg.roomId && (
                    <button
                      type="button"
                      onClick={() => onEnterRoom(msg.roomId!)}
                      className="min-h-[44px] px-4 rounded-xl bg-[#232C55] dark:bg-sky-500 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      Join Room
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleOpenReply(msg)}
                    className="min-h-[44px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Reply className="w-4 h-4" />
                    Reply
                  </button>
                  {!msg.read && (
                    <button
                      type="button"
                      aria-label="Mark as read"
                      onClick={() => onMarkRead(msg.id)}
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-sky-600 dark:text-sky-400 flex items-center justify-center cursor-pointer"
                    >
                      <CheckCheck className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Dismiss message ${msg.subject}`}
                    onClick={() => onDeleteMessage(msg.id)}
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {composeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="compose-modal-title"
        >
          <form
            onSubmit={handleSubmit}
            className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
          >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />
            <div className="flex items-center justify-between">
              <div>
                <h2 id="compose-modal-title" className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Send Message
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {isOnline ? 'Delivers immediately' : 'Offline: queued to sync on reconnect'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                aria-label="Close message composer"
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Recipient Handle
              </label>
              <input
                type="text"
                required
                value={toHandle}
                onChange={(e) => setToHandle(e.target.value)}
                placeholder="@study.peer"
                className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Subject
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Study Room 101 Sync"
                className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Message
              </label>
              <textarea
                rows={4}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your note..."
                className="w-full p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base text-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[50px] rounded-xl bg-gradient-to-r from-[#4DB8FF] to-[#4E67C2] text-white font-display font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {isOnline ? 'Send Message' : 'Queue Offline Message'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
