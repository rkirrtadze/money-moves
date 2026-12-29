import { SPENDING, type CategoryId } from './parser/categories.ts';

// Google-ს ეგზავნება მხოლოდ ჩაწერილი ხმა და უცნობი სახელი, დღიური — არა.
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';
// ქართულ რიცხვებზე გამოცდილი რიგი. gemini-3.5-flash-lite განზრახ არ არის: ხმაურში თანხებს ურევდა („ასი“ → „ათი“).
const MODELS = ['gemini-3.1-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'];
const TIMEOUT = 8_000;

export type GeminiErrorCode = 'bad-key' | 'limit' | 'network' | 'failed';
export class GeminiError extends Error {
  code: GeminiErrorCode;
  constructor(code: GeminiErrorCode) {
    super(code);
    this.code = code;
  }
}

async function request(url: string, key: string, body?: unknown): Promise<any> {
  const abort = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; abort.abort(); }, TIMEOUT);
  try {
    const res = await fetch(url, {
      method: body ? 'POST' : 'GET',
      headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: abort.signal,
    });
    if (res.ok) return await res.json();
    const text = await res.text();
    if (res.status === 401 || res.status === 403 || text.includes('API_KEY')) throw new GeminiError('bad-key');
    throw new GeminiError(res.status === 429 ? 'limit' : 'failed');
  } catch (e) {
    throw e instanceof GeminiError ? e : new GeminiError(timedOut ? 'failed' : 'network');
  } finally {
    clearTimeout(timer);
  }
}

async function generate<T>(key: string, parts: unknown[], schema: unknown): Promise<T> {
  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: schema,
      thinkingConfig: { thinkingLevel: 'low' },
    },
  };
  let last: unknown;
  let spent = '';
  for (const model of MODELS) {
    if (model === spent) continue;
    try {
      const json = await request(`${BASE}${model}:generateContent`, key, body);
      const out = (json.candidates?.[0]?.content?.parts ?? [])
        .filter((p: any) => !p.thought)
        .map((p: any) => p.text ?? '')
        .join('');
      return JSON.parse(out) as T;
    } catch (e) {
      last = e;
      // თავიდან ვცდით მხოლოდ მაშინ, როცა პრობლემა მოდელშია ან მის ლიმიტში
      if (e instanceof GeminiError && (e.code === 'bad-key' || e.code === 'network')) throw e;
      if (e instanceof GeminiError && e.code === 'limit') spent = model;
    }
  }
  throw last instanceof GeminiError ? last : new GeminiError('failed');
}

export async function checkKey(key: string): Promise<void> {
  await request(`${BASE}${MODELS[0]}`, key);
}

export async function transcribe(key: string, base64: string, mimeType: string): Promise<string> {
  const { text } = await generate<{ text: string }>(
    key,
    [
      {
        text:
          'Transcribe this Georgian (ka-GE) speech verbatim, in Georgian script. It is a note for a personal expense diary: ' +
          'purchases with amounts in lari and tetri, sometimes in dollars or euros. Write every number exactly as spoken, in Georgian words, never as digits, ' +
          'and keep every part of a compound number (for example the hundreds). Do not translate, correct, summarise or add anything. ' +
          'If there is no intelligible speech, return an empty string.',
      },
      { inline_data: { mime_type: mimeType, data: base64 } },
    ],
    { type: 'OBJECT', properties: { text: { type: 'STRING' } }, required: ['text'] },
  );
  return (text ?? '').trim();
}

export async function askCategory(key: string, name: string): Promise<CategoryId> {
  const options = SPENDING;
  const ids = options.map((c) => c.id);
  const { category } = await generate<{ category: CategoryId }>(
    key,
    [
      {
        text:
          'Pick the category for one item in a Georgian personal expense diary. Use "other" if none clearly fits.\n' +
          `Categories: ${options.map((c) => `${c.id} = ${c.label}`).join('; ')}\n` +
          `Item: ${JSON.stringify(name)}`,
      },
    ],
    { type: 'OBJECT', properties: { category: { type: 'STRING', enum: ids } }, required: ['category'] },
  );
  return ids.includes(category) ? category : 'other';
}
