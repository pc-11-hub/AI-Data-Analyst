export class AiNotConfiguredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiNotConfiguredError';
  }
}

export async function callAiAnalyst(profile: string, question: string): Promise<string> {
  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-analyst`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ profile, question, mode: 'chat' }),
  });
  return handleAiResponse(res);
}

export async function callAiInsights(profile: string): Promise<string> {
  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-analyst`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ profile, mode: 'insights' }),
  });
  return handleAiResponse(res);
}

async function handleAiResponse(res: Response): Promise<string> {
  let body: { answer?: string; error?: string } = {};
  try {
    body = await res.json();
  } catch {
    throw new Error(`The AI service returned an unreadable response (${res.status}).`);
  }
  if (!res.ok) {
    const message = body.error ?? `The AI request failed (${res.status}).`;
    if (res.status === 503) throw new AiNotConfiguredError(message);
    throw new Error(message);
  }
  if (!body.answer || typeof body.answer !== 'string') {
    throw new Error('The AI returned an empty response. Please try again.');
  }
  return body.answer;
}
