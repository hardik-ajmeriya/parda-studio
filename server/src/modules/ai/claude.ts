import Anthropic from '@anthropic-ai/sdk';

// One shared client. When ANTHROPIC_API_KEY is missing the app still works with simple fallbacks.
const key = process.env.ANTHROPIC_API_KEY;
export const aiEnabled = Boolean(key);
export const AI_MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5';
const client = key ? new Anthropic({ apiKey: key }) : null;

export type ImageBlock = { type: 'image'; source: { type: 'base64'; media_type: 'image/jpeg' | 'image/png' | 'image/webp'; data: string } };
type Content = string | (ImageBlock | { type: 'text'; text: string })[];

export async function askClaude(system: string, messages: { role: 'user' | 'assistant'; content: Content }[], maxTokens = 600): Promise<string> {
  if (!client) throw new Error('AI is not configured');
  const res = await client.messages.create({ model: AI_MODEL, max_tokens: maxTokens, system, messages });
  return res.content.map((c) => (c.type === 'text' ? c.text : '')).join('').trim();
}

/** Pulls the first {...} block out of a model reply and parses it. */
export function parseJsonReply<T>(text: string): T | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(text.slice(start, end + 1)) as T; } catch { return null; }
}
