import { useState } from 'react';
import { Sun, Moon, ShieldCheck, KeyRound, UserRound, Database, CheckCircle2, Loader2 } from 'lucide-react';
import { useApp, displayName } from '../lib/appContext';
import { supabase } from '../lib/supabase';
import { PageHeader, ErrorBanner, SuccessBanner } from './ui';

export default function SettingsPage() {
  const { user, theme, toggleTheme, datasets } = useApp();
  const [newName, setNewName] = useState(() => {
    const meta = user?.user_metadata as { full_name?: string } | null;
    return meta?.full_name ?? '';
  });
  const [nameBusy, setNameBusy] = useState(false);
  const [nameSaved, setNameSaved] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwSaved, setPwSaved] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  const saveName = async () => {
    if (newName.trim().length < 2) {
      setNameError('Please enter a name with at least 2 characters.');
      return;
    }
    setNameBusy(true);
    setNameError(null);
    setNameSaved(false);
    const { error } = await supabase.auth.updateUser({ data: { full_name: newName.trim() } });
    if (error) setNameError(error.message);
    else setNameSaved(true);
    setNameBusy(false);
  };

  const savePassword = async () => {
    if (newPassword.length < 6) {
      setPwError('Password must be at least 6 characters long.');
      return;
    }
    setPwBusy(true);
    setPwError(null);
    setPwSaved(false);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) setPwError(error.message === 'Auth session missing!' ? 'Your session expired. Please sign in again and retry.' : error.message);
    else {
      setPwSaved(true);
      setNewPassword('');
    }
    setPwBusy(false);
  };

  return (
    <div className="animate-fade-in space-y-6">
      <PageHeader title="Settings" subtitle="Manage your profile, appearance, security and privacy." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card">
          <h3 className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white"><UserRound className="h-4 w-4 text-navy-500" /> Profile</h3>
          <div className="mt-4 space-y-4">
            <div>
              <label className="label">Display name</label>
              <input value={newName} onChange={(e) => { setNewName(e.target.value); setNameSaved(false); }} className="input" placeholder="Your name" />
            </div>
            <div>
              <label className="label">Email</label>
              <input value={user?.email ?? ''} disabled className="input opacity-60" />
              <p className="mt-1 text-xs text-slate-400">Email cannot be changed here.</p>
            </div>
            {nameError && <ErrorBanner message={nameError} />}
            {nameSaved && <SuccessBanner message="Profile updated." />}
            <button onClick={() => void saveName()} disabled={nameBusy} className="btn-primary">
              {nameBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Save profile
            </button>
          </div>
        </div>

        <div className="card">
          <h3 className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white"><KeyRound className="h-4 w-4 text-navy-500" /> Password</h3>
          <div className="mt-4 space-y-4">
            <div>
              <label className="label">New password</label>
              <input type="password" value={newPassword} onChange={(e) => { setNewPassword(e.target.value); setPwSaved(false); }} className="input" placeholder="At least 6 characters" />
            </div>
            {pwError && <ErrorBanner message={pwError} />}
            {pwSaved && <SuccessBanner message="Password updated successfully." />}
            <button onClick={() => void savePassword()} disabled={pwBusy} className="btn-primary">
              {pwBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />} Update password
            </button>
          </div>
        </div>

        <div className="card">
          <h3 className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white"><Sun className="h-4 w-4 text-navy-500" /> Appearance</h3>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Choose how DataGenius AI looks on this device.</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              onClick={() => theme === 'dark' && toggleTheme()}
              className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition ${theme === 'light' ? 'border-navy-500 bg-navy-50/60 dark:bg-navy-800' : 'border-slate-200 hover:border-navy-300 dark:border-navy-700'}`}
            >
              <Sun className="h-6 w-6 text-amber-500" />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Light</span>
            </button>
            <button
              onClick={() => theme === 'light' && toggleTheme()}
              className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 transition ${theme === 'dark' ? 'border-accent-500 bg-accent-50/60 dark:bg-navy-800' : 'border-slate-200 hover:border-navy-300 dark:border-navy-700'}`}
            >
              <Moon className="h-6 w-6 text-navy-500" />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Dark</span>
            </button>
          </div>
        </div>

        <div className="card">
          <h3 className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white"><ShieldCheck className="h-4 w-4 text-emerald-500" /> Data & privacy</h3>
          <ul className="mt-4 space-y-3 text-sm text-slate-600 dark:text-slate-300">
            <li className="flex items-start gap-2"><Database className="mt-0.5 h-4 w-4 shrink-0 text-navy-500" /> You currently store {datasets.length} dataset{datasets.length === 1 ? '' : 's'} in your private workspace. Only your account can read them.</li>
            <li className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> Every dataset is protected with row-level security: other users are blocked at the database level, not just in the interface.</li>
            <li className="flex items-start gap-2"><KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" /> AI requests are routed through a secure server function, so AI provider keys are never exposed in your browser.</li>
            <li className="flex items-start gap-2"><Database className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" /> Deleting a dataset from History permanently removes its data, chats, insights and reports.</li>
          </ul>
        </div>
      </div>

      <div className="card border-red-100 dark:border-red-900/40">
        <h3 className="font-semibold text-red-600 dark:text-red-400">Account</h3>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Signed in as <strong className="text-slate-700 dark:text-slate-200">{displayName(user) === 'there' ? user?.email : displayName(user)}</strong> ({user?.email}).
        </p>
        <button onClick={() => void supabase.auth.signOut()} className="mt-4 inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/40">
          Sign out of this device
        </button>
      </div>
    </div>
  );
}
