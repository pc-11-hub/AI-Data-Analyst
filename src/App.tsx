import { useState, useEffect } from 'react';
import { useApp } from './lib/appContext';
import Sidebar, { type Page } from './components/Sidebar';
import AuthScreen from './components/AuthScreen';
import Dashboard from './components/Dashboard';
import UploadPage from './components/UploadPage';
import DatasetWorkspace from './components/DatasetWorkspace';
import HistoryPage from './components/HistoryPage';
import SettingsPage from './components/SettingsPage';
import { Spinner } from './components/ui';

export default function App() {
  const { session, loading } = useApp();
  const [page, setPage] = useState<Page>({ name: 'dashboard' });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-navy-950">
        <Spinner label="Loading DataGenius AI…" />
      </div>
    );
  }

  if (!session) return <AuthScreen />;

  const navigate = (p: Page) => setPage(p);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-navy-950">
      <Sidebar page={page} navigate={navigate} />
      <main className="px-4 py-8 pl-[max(1rem,calc(0rem+1rem))] sm:px-8 lg:pl-72">
        <div className="mx-auto max-w-6xl pt-12 lg:pt-0">
          {page.name === 'dashboard' && <Dashboard navigate={navigate} />}
          {page.name === 'upload' && <UploadPage navigate={navigate} />}
          {page.name === 'dataset' && <DatasetWorkspace datasetId={page.id} initialTab={page.tab ?? 'analysis'} navigate={navigate} />}
          {page.name === 'history' && <HistoryPage navigate={navigate} />}
          {page.name === 'settings' && <SettingsPage />}
        </div>
      </main>
    </div>
  );
}
