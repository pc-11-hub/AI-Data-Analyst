import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { Button, ErrorBanner, SuccessBanner, InputField } from './authParts';

type Mode = 'login' | 'signup' | 'forgot';

export default function AuthScreen() {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (mode !== 'forgot' && password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw new Error(err.message === 'Invalid login credentials' ? 'Incorrect email or password. Please try again.' : err.message);
      } else if (mode === 'signup') {
        if (fullName.trim().length < 2) {
          setError('Please enter your full name.');
          setBusy(false);
          return;
        }
        const { error: err } = await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName.trim() } } });
        if (err) throw new Error(err.message.includes('already registered') ? 'An account with this email already exists. Try signing in.' : err.message);
        setNotice('Account created! You are now signed in — welcome to DataGenius AI.');
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email);
        if (err) throw new Error(err.message);
        setNotice('If an account exists for this email, a password reset link has been sent. Check your inbox.');
        setMode('login');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
    setNotice(null);
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-navy-950">
      <div className="relative hidden flex-1 overflow-hidden bg-gradient-to-br from-navy-800 via-navy-900 to-navy-950 lg:flex">
        <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-accent-600/30 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-80 w-80 translate-x-1/3 translate-y-1/3 rounded-full bg-navy-500/30 blur-3xl" />
        <div className="relative z-10 flex flex-col justify-between p-12">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-navy-400 to-accent-500 text-white shadow-lg">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5"><path d="M3 3v18h18" /><path d="M7 16l4-6 4 3 5-8" /></svg>
            </div>
            <span className="text-lg font-bold text-white">DataGenius AI</span>
          </div>
          <div className="max-w-md">
            <h2 className="text-4xl font-bold leading-tight text-white">
              Turn raw spreadsheets into <span className="bg-gradient-to-r from-accent-300 to-navy-300 bg-clip-text text-transparent">brilliant decisions.</span>
            </h2>
            <p className="mt-4 text-base leading-relaxed text-navy-100/80">
              Upload CSV or Excel files, get instant statistical analysis, AI-powered insights, interactive charts, and professional PDF reports — all powered by real data.
            </p>
            <div className="mt-8 space-y-3">
              {['Automatic statistics & data quality scoring', 'AI analyst that answers questions about YOUR data', 'One-click professional PDF reports'].map((f) => (
                <div key={f} className="flex items-center gap-3 text-sm text-navy-100">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-500/30 text-accent-200">✓</span>
                  {f}
                </div>
              ))}
            </div>
          </div>
          <p className="text-xs text-navy-300/60">Your data stays private — every dataset is scoped to your account only.</p>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-md animate-slide-up">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-navy-500 to-accent-600 text-white">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5"><path d="M3 3v18h18" /><path d="M7 16l4-6 4 3 5-8" /></svg>
            </div>
            <span className="text-lg font-bold text-slate-900 dark:text-white">DataGenius AI</span>
          </div>

          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {mode === 'login' && 'Welcome back'}
            {mode === 'signup' && 'Create your account'}
            {mode === 'forgot' && 'Reset your password'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            {mode === 'login' && 'Sign in to continue to your analytics dashboard.'}
            {mode === 'signup' && 'Start analyzing your data with AI in minutes.'}
            {mode === 'forgot' && "We'll email you a link to reset your password."}
          </p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
            {notice && <SuccessBanner message={notice} />}

            {mode === 'signup' && (
              <InputField id="name" label="Full name" type="text" placeholder="Ada Lovelace" value={fullName} onChange={setFullName} autoComplete="name" />
            )}
            <InputField id="email" label="Email address" type="email" placeholder="you@company.com" value={email} onChange={setEmail} autoComplete="email" />
            {mode !== 'forgot' && (
              <InputField id="password" label="Password" type="password" placeholder="At least 6 characters" value={password} onChange={setPassword} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
            )}

            <Button type="submit" busy={busy} label={mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'} />

            <div className="flex items-center justify-between pt-1 text-sm">
              {mode === 'login' ? (
                <>
                  <button type="button" onClick={() => switchMode('forgot')} className="font-medium text-navy-600 hover:text-navy-700 dark:text-accent-300">Forgot password?</button>
                  <button type="button" onClick={() => switchMode('signup')} className="font-medium text-navy-600 hover:text-navy-700 dark:text-accent-300">Create an account</button>
                </>
              ) : (
                <button type="button" onClick={() => switchMode('login')} className="mx-auto font-medium text-navy-600 hover:text-navy-700 dark:text-accent-300">
                  {mode === 'signup' ? 'Already have an account? Sign in' : 'Back to sign in'}
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
