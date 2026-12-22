import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { ColumnInfo, DatasetRecord } from './analyzer';

export interface DatasetRow {
  id: string;
  name: string;
  filename: string;
  row_count: number;
  column_count: number;
  columns: ColumnInfo[];
  data: DatasetRecord[];
  created_at: string;
}

export interface AnalysisRow {
  id: string;
  dataset_id: string;
  summary: unknown;
  created_at: string;
}

interface AppContextValue {
  session: Session | null;
  user: User | null;
  loading: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  signOut: () => Promise<void>;
  datasets: DatasetRow[];
  datasetsLoading: boolean;
  refreshDatasets: () => Promise<void>;
  getDataset: (id: string) => DatasetRow | undefined;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('dg-theme');
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [datasets, setDatasets] = useState<DatasetRow[]>([]);
  const [datasetsLoading, setDatasetsLoading] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('dg-theme', theme);
  }, [theme]);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const refreshDatasets = useCallback(async () => {
    if (!session?.user) {
      setDatasets([]);
      return;
    }
    setDatasetsLoading(true);
    const { data, error } = await supabase
      .from('datasets')
      .select('id, name, filename, row_count, column_count, columns, data, created_at')
      .order('created_at', { ascending: false });
    if (!error && data) {
      setDatasets(data as unknown as DatasetRow[]);
    } else if (error) {
      console.error('Failed to load datasets:', error.message);
    }
    setDatasetsLoading(false);
  }, [session?.user]);

  useEffect(() => {
    if (session?.user) void refreshDatasets();
    else setDatasets([]);
  }, [session?.user, refreshDatasets]);

  const getDataset = useCallback((id: string) => datasets.find((d) => d.id === id), [datasets]);

  const toggleTheme = () => setTheme((t) => (t === 'light' ? 'dark' : 'light'));

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const value: AppContextValue = {
    session,
    user: session?.user ?? null,
    loading,
    theme,
    toggleTheme,
    signOut,
    datasets,
    datasetsLoading,
    refreshDatasets,
    getDataset,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

export function displayName(user: User | null): string {
  if (!user) return 'there';
  const meta = user.user_metadata as { full_name?: string; name?: string } | null;
  if (meta?.full_name) return meta.full_name.split(' ')[0];
  if (meta?.name) return meta.name.split(' ')[0];
  if (user.email) return user.email.split('@')[0];
  return 'there';
}
