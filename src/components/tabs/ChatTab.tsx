import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { callAiAnalyst, AiNotConfiguredError } from '../../lib/ai';
import { Send, Loader2, Trash2, MessageSquareText, Lightbulb } from 'lucide-react';
import { AiErrorBanner, type AiError } from '../DatasetWorkspace';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export default function ChatTab({ datasetId, profile }: { datasetId: string; profile: () => string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AiError | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('chat_messages')
        .select('role, content')
        .eq('dataset_id', datasetId)
        .order('created_at', { ascending: true });
      if (!cancelled && data) setMessages(data as unknown as Message[]);
    })();
    return () => { cancelled = true; };
  }, [datasetId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, busy]);

  const send = async (text?: string) => {
    const question = (text ?? input).trim();
    if (!question || busy) return;
    setInput('');
    setError(null);
    setBusy(true);
    const userMsg: Message = { role: 'user', content: question };
    setMessages((m) => [...m, userMsg]);
    try {
      const answer = await callAiAnalyst(profile(), question);
      setMessages((m) => [...m, { role: 'assistant', content: answer }]);
      await supabase.from('chat_messages').insert([
        { dataset_id: datasetId, role: 'user', content: question },
        { dataset_id: datasetId, role: 'assistant', content: answer },
      ]);
    } catch (err) {
      if (err instanceof AiNotConfiguredError) setError({ kind: 'not-configured', message: err.message });
      else setError({ kind: 'error', message: err instanceof Error ? err.message : 'The AI request failed. Please try again.' });
      setMessages((m) => m.filter((msg) => msg !== userMsg));
      setInput(question);
    } finally {
      setBusy(false);
    }
  };

  const clearChat = async () => {
    setMessages([]);
    await supabase.from('chat_messages').delete().eq('dataset_id', datasetId);
  };

  const suggestions = ['Explain this dataset in simple language', 'What are the most important insights?', 'Identify unusual patterns', 'Suggest improvements based on this data'];

  return (
    <div className="flex flex-col rounded-2xl border border-slate-100 bg-white dark:border-navy-800 dark:bg-navy-900" style={{ height: '70vh', minHeight: 480 }}>
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3 dark:border-navy-800">
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-4 w-4 text-navy-500" />
          <span className="text-sm font-semibold text-slate-900 dark:text-white">AI Data Analyst</span>
        </div>
        {messages.length > 0 && (
          <button onClick={() => void clearChat()} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-400 transition hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/50">
            <Trash2 className="h-3.5 w-3.5" /> Clear conversation
          </button>
        )}
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {error && <AiErrorBanner error={error} />}
        {messages.length === 0 && !error && (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-500 to-accent-600 text-white shadow-lg shadow-navy-500/25">
              <Lightbulb className="h-7 w-7" />
            </div>
            <div>
              <p className="font-semibold text-slate-900 dark:text-white">Ask anything about your data</p>
              <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">Answers are grounded in your actual dataset statistics — averages, rankings, correlations and more.</p>
            </div>
            <div className="flex max-w-lg flex-wrap justify-center gap-2">
              {suggestions.map((s) => (
                <button key={s} onClick={() => void send(s)} className="rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-navy-400 hover:text-navy-700 dark:border-navy-700 dark:text-slate-300 dark:hover:border-accent-500">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] animate-fade-in whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'rounded-br-md bg-gradient-to-r from-navy-600 to-accent-600 text-white'
                  : 'rounded-bl-md bg-slate-50 text-slate-700 dark:bg-navy-800 dark:text-slate-200'
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 rounded-2xl rounded-bl-md bg-slate-50 px-4 py-3 dark:bg-navy-800">
              <span className="h-2 w-2 animate-bounce rounded-full bg-navy-400 [animation-delay:0ms]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-accent-400 [animation-delay:150ms]" />
              <span className="h-2 w-2 animate-bounce rounded-full bg-navy-400 [animation-delay:300ms]" />
              <span className="ml-1 text-xs text-slate-400">Analyzing your data…</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="flex items-center gap-2 border-t border-slate-100 p-3 dark:border-navy-800">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={busy ? 'Waiting for the current answer…' : 'Ask a question about this dataset…'}
          disabled={busy}
          className="input flex-1"
        />
        <button type="submit" disabled={busy || !input.trim()} className="btn-primary !px-4" aria-label="Send">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
}
