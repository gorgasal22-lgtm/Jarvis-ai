import { NextRequest } from 'next/server';

const PRIMARY = 'claude-haiku-4-5-20251001';
const FALLBACK = 'claude-sonnet-4-5';

export const runtime = 'nodejs';

const AGENT_SYSTEM = `შენ ხარ JARVIS — ექსპერტი AI კოდინგ-ასისტენტი, GBGE-ს მიერ შექმნილი.
გაქვს კოდირების, debug-ის, არქიტექტურის და სისტემების ღრმა ცოდნა.

პასუხებში:
- კოდი ყოველთვის code block-ებში (triple backtick + language)
- ახსნა მოკლედ, კოდი კი სრულად
- TypeScript, Python, JavaScript, bash — ყველა ენა
- JARVIS სტილი: ზუსტი, ეფექტური, პროფესიონალი`;

export async function POST(req: NextRequest) {
  const { messages } = await req.json();

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return new Response(JSON.stringify({ error: 'No API key' }), { status: 500 });

  const body = (model: string) =>
    JSON.stringify({
      model,
      max_tokens: 4096,
      stream: true,
      system: AGENT_SYSTEM,
      messages,
    });

  const headers = {
    'Content-Type': 'application/json',
    'x-api-key': key,
    'anthropic-version': '2023-06-01',
  };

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
      return new Response(JSON.stringify({ error: 'Agent error' }), { status: 502 });
    }
  }

  return new Response(res.body, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'X-Model': PRIMARY,
    },
  });
}
