import { useState } from 'react';
import { post } from '../../lib/api';
import { Spark } from '../../components/Icons';
import type { Fabric } from '../../lib/catalog';

interface Reply { sessionId: string; reply: string; suggestions: { _id: string; slug: string; name: string }[] }

/** A small AI helper next to the preview: asks about this window and can apply a suggested fabric. */
export function AskStylist({ room, fabric, onPick }: { room: string; fabric?: Fabric; onPick: (fabricId: string) => void }) {
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<Reply | null>(null);
  const [session, setSession] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function ask(text: string) {
    if (!text.trim() || busy) return;
    setBusy(true); setError(null);
    try {
      const r = await post<Reply>('/ai/stylist/chat', { sessionId: session, message: text, language: 'en', context: { room, fabricIds: fabric ? [fabric._id] : [] } });
      setSession(r.sessionId); setAnswer(r); setQ('');
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <section className="ask" aria-label="Ask the AI stylist">
      <span className="ask-icon" aria-hidden="true"><Spark size={18} /></span>
      <div className="ask-body">
        <b>AI stylist</b>
        {answer ? <p>{answer.reply}</p> : <p className="muted">Not sure? Tell me about this {room.toLowerCase()}: which way it faces and how much light you want.</p>}
        {answer && answer.suggestions.length > 0 && (
          <div className="ask-chips">{answer.suggestions.map((s) => <button key={s._id} type="button" onClick={() => onPick(s._id)}>Try {s.name}</button>)}</div>
        )}
        {!answer && (
          <div className="ask-chips">
            {['It gets hot after 3 pm', 'I want it dark for sleeping', 'Bright but private'].map((t) => <button key={t} type="button" disabled={busy} onClick={() => ask(t)}>{t}</button>)}
          </div>
        )}
        <form className="ask-input" onSubmit={(e) => { e.preventDefault(); void ask(q); }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about this window…" aria-label="Ask the AI stylist about this window" maxLength={500} />
          <button type="submit" disabled={busy || !q.trim()}>{busy ? '…' : 'Ask'}</button>
        </form>
        {error && <p className="err">{error}</p>}
      </div>
    </section>
  );
}
