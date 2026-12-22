import React from 'react';
import { Loader2 } from 'lucide-react';

export function InputField({ id, label, type, placeholder, value, onChange, autoComplete }: {
  id: string; label: string; type: string; placeholder: string; value: string; onChange: (v: string) => void; autoComplete?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} type={type} placeholder={placeholder} value={value} autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)} className="input" />
    </div>
  );
}

export function Button({ type, busy, label }: { type: 'submit' | 'button'; busy: boolean; label: string }) {
  return (
    <button type={type} disabled={busy} className="btn-primary w-full">
      {busy && <Loader2 className="h-4 w-4 animate-spin" />}
      {busy ? 'Please wait…' : label}
    </button>
  );
}

export { ErrorBanner, SuccessBanner } from './ui';
