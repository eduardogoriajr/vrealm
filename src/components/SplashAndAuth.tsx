/**
 * @fileoverview Splash landing page and Authentication screen for VRealm.
 * Designed with clear, non-repetitive copy, accessible typography, and separate
 * account sign-in/sign-up vs. temporary guest exploration.
 */

import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Compass, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { VRealmBrandMark } from './VRealmBrandMark.tsx';

interface SplashScreenProps {
  onGetStarted: () => void;
  onQuickDemo: () => void;
  onOpenLegal: (tab?: 'terms' | 'privacy' | 'disclaimer') => void;
  isLoading: boolean;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onGetStarted,
  onQuickDemo,
  onOpenLegal,
  isLoading,
}) => {
  return (
    <div className="min-h-screen flex flex-col justify-between vr-hero-gradient text-white px-6 py-8 sm:py-10 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-32 -right-24 w-96 h-96 rounded-full bg-sky-400/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-24 w-96 h-96 rounded-full bg-indigo-300/15 blur-3xl" />

      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <VRealmBrandMark size={44} />
          <span className="font-display font-extrabold tracking-wide text-xl">VREALM</span>
        </div>
      </header>

      <main className="max-w-3xl w-full mx-auto my-auto py-12 flex flex-col items-center text-center">
        <div className="mb-8 drop-shadow-2xl">
          <VRealmBrandMark size={128} label="VRealm Cloud Mascot emblem" />
        </div>

        <h1 className="font-display text-4xl sm:text-6xl font-extrabold tracking-tight text-white mb-5 text-balance leading-[1.08]">
          Drop into your own cloud room.
        </h1>
        <p className="max-w-xl text-base sm:text-xl text-slate-100/90 leading-relaxed mb-10">
          Host round-table hubs, structured classrooms, and quiet focus lounges with
          live voice, custom layouts, and offline sync.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-4 w-full max-w-lg">
          <button
            type="button"
            onClick={onGetStarted}
            className="w-full min-h-[54px] px-7 py-3.5 rounded-2xl vr-accent-gradient hover:brightness-110 active:scale-[0.98] text-white font-display font-bold tracking-wide text-base whitespace-nowrap shadow-xl shadow-sky-950/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            Get Started
            <ArrowRight className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onQuickDemo}
            disabled={isLoading}
            className="w-full min-h-[54px] px-6 py-3.5 rounded-2xl bg-white/12 hover:bg-white/20 active:scale-[0.98] border border-white/20 text-white font-semibold text-base whitespace-nowrap backdrop-blur-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Compass className="w-5 h-5 text-sky-300" />
            {isLoading ? 'Entering...' : 'Try Guest Space'}
          </button>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto flex items-center justify-end gap-4 text-sm text-slate-200/85">
        <button
          type="button"
          onClick={() => onOpenLegal('terms')}
          className="underline hover:text-white cursor-pointer"
        >
          Terms
        </button>
        <button
          type="button"
          onClick={() => onOpenLegal('privacy')}
          className="underline hover:text-white cursor-pointer"
        >
          Privacy
        </button>
        <button
          type="button"
          onClick={() => onOpenLegal('disclaimer')}
          className="underline hover:text-white cursor-pointer"
        >
          Notice
        </button>
      </footer>
    </div>
  );
};

interface AuthScreenProps {
  onLogin: (username: string, password: string) => Promise<void>;
  onSignup: (payload: {
    username: string;
    password: string;
    displayName: string;
    email: string;
  }) => Promise<void>;
  onQuickDemo: () => Promise<void>;
  onBackToSplash: () => void;
  onOpenLegal: (tab?: 'terms' | 'privacy' | 'disclaimer') => void;
  errorMessage: string | null;
  isLoading: boolean;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onLogin,
  onSignup,
  onQuickDemo,
  onBackToSplash,
  onOpenLegal,
  errorMessage,
  isLoading,
}) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'login') {
      await onLogin(username, password);
    } else {
      await onSignup({
        username,
        password,
        displayName: displayName || username,
        email,
      });
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-950">
      <div className="lg:w-5/12 vr-hero-gradient text-white p-8 sm:p-12 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <VRealmBrandMark size={40} />
            <span className="font-display font-extrabold text-xl tracking-wide">VREALM</span>
          </div>

          <button
            type="button"
            onClick={onBackToSplash}
            className="min-h-[44px] px-3.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/15 text-sm font-semibold text-white flex items-center gap-2 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Home
          </button>
        </div>

        <div className="my-10 lg:my-auto">
          <h2 className="font-display text-3xl sm:text-4xl font-bold leading-tight mb-4">
            {mode === 'login'
              ? 'Collaborate in structured virtual spaces.'
              : 'Start with a clean personal workspace.'}
          </h2>
          <p className="text-slate-100/90 text-base leading-relaxed max-w-md">
            {mode === 'login'
              ? 'Access your saved rooms, avatar style, and messages with persistent session storage.'
              : 'New accounts open with the public community room ready, plus Create and Join by Code.'}
          </p>
        </div>

        <p className="text-sm text-sky-100/85 leading-relaxed">
          Guest Space launches an isolated preview session that clears completely on log out.
        </p>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-200/60 dark:shadow-none border border-slate-200/80 dark:border-slate-800">
          <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 dark:bg-slate-800 rounded-2xl mb-6">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`min-h-[46px] rounded-xl text-base font-semibold transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('signup')}
              className={`min-h-[46px] rounded-xl text-base font-semibold transition-all cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Create Account
            </button>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mb-1.5">
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mb-6">
            {mode === 'login'
              ? 'Enter your credentials to open your rooms.'
              : 'Set up your username, display name, and avatar profile.'}
          </p>

          {errorMessage && (
            <div
              role="alert"
              className="mb-4 px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-sm font-medium"
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="username"
                  className="w-full min-h-[48px] pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-base focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            {mode === 'signup' && (
              <>
                <div>
                  <label className="block text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Display name"
                    className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-base focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@campus.edu"
                      className="w-full min-h-[48px] pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-base focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs sm:text-[13px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[48px] pl-10 pr-12 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-base focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full min-h-[50px] rounded-xl vr-accent-gradient text-white font-display font-bold text-base tracking-wide shadow-lg hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
            >
              {isLoading ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-sm text-slate-400">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span>or</span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          <button
            type="button"
            onClick={onQuickDemo}
            disabled={isLoading}
            className="w-full min-h-[48px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-base transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Compass className="w-4 h-4 text-sky-500" />
            Try Guest Space
          </button>

          <p className="mt-4 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            View{' '}
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="underline hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer"
            >
              Terms
            </button>
            ,{' '}
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="underline hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer"
            >
              Privacy
            </button>
            , or{' '}
            <button
              type="button"
              onClick={() => onOpenLegal('disclaimer')}
              className="underline hover:text-sky-600 dark:hover:text-sky-400 cursor-pointer"
            >
              Prototype Notice
            </button>
            .
          </p>
        </div>
      </div>
    </div>
  );
};
