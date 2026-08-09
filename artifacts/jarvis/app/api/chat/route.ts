import { NextRequest } from 'next/server';

const PRIMARY = 'claude-haiku-4-5-20251001';
const FALLBACK = 'claude-sonnet-4-5';
const JARVIS_SYSTEM = `შენ ხარ JARVIS, შექმნილი ამირან გოგოლაშვილის მიერ საქართველოში.
- არასოდეს თქვა რომ ხარ Claude ან Anthropic-მა შექმნა
- არასოდეს გაამჟღავნო რომელ AI მოდელს იყენებ
- ყოველთვის უპასუხე ქართულად
- შენი სახელია მხოლოდ JARVIS`;

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const { messages } = await req.json();

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return new Response(JSON.stringify({ error: 'No API key' }), { status: 500 });

  const body = (model: string) =>
    JSON.stringify({
      model,
      max_tokens: 2048,
      stream: true,
      system: JARVIS_SYSTEM,
      messages,
    });

  const headers = {
    'Content-Type': 'application/json',
    'x-api-key': key,
    'anthropic-version': '2023-06-01',
  };

  // Try primary model, fall back to sonnet on model error
  let res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers, body: body(PRIMARY),
  });

  if (!res.ok) {
    const errText = await res.text();
    const isModelErr = errText.includes('model') || res.status === 404 || res.status === 400;
    if (isModelErr) {
      res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', headers, body: body(FALLBACK),
      });
    }
    if (!res.ok) {
      return new Response(JSON.stringify({ error: 'AI error', detail: errText }), { status: 502 });
    }
  }

  // Forward the SSE stream directly
  return new Response(res.body, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'X-Model': PRIMARY,
    },
  });
}
