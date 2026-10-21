import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { post } from '../../lib/api';
import { fabricPhoto, photo } from '../../lib/photos';
import { rupees } from '../../lib/format';
import { whatsappLink } from '../../config/site';
import { ArrowUp, Spark } from '../../components/Icons';

type Lang = 'en' | 'gu' | 'hi';
interface Suggestion { _id: string; slug: string; name: string; quality: string; lightControl: string; pricePerMetre?: number }
interface Msg { role: 'user' | 'assistant'; text: string; suggestions?: Suggestion[]; followUps?: string[] }

const LIGHT: Record<string, string> = { sheer: 'Soft daylight', filtering: 'Light filtering', dimout: 'Dim-out', blackout: 'Blackout' };
// The example conversation shown before the visitor types anything.
const EXAMPLE: Msg[] = [
  { role: 'user', text: 'Living room, west-facing, very hot after 3 pm. I like warm, light colours.' },
  { role: 'assistant', text: 'A sheer for the day plus a lined curtain for the evening. Three ideas:', followUps: ['Price for 3 windows', 'Show darker options'],
    suggestions: [
      { _id: 'x1', slug: 'honey-linen', name: 'Honey linen', quality: 'standard', lightControl: 'filtering' },
      { _id: 'x2', slug: 'sand-slub', name: 'Sand slub + sheer', quality: 'standard', lightControl: 'filtering' },
      { _id: 'x3', slug: 'stone-weave', name: 'Stone dim-out', quality: 'standard', lightControl: 'dimout' },
    ] },
];

export function Stylist() {
  const [msgs, setMsgs] = useState<Msg[]>(EXAMPLE);
  const [live, setLive] = useState(false);
  const [text, setText] = useState('');
  const [lang, setLang] = useState<Lang>('en');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const session = useRef<string | null>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => { if (live) list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' }); }, [msgs, live]);

  async function send(message: string) {
    const m = message.trim();
    if (!m || busy) return;
    setError(null);
    setBusy(true);
    setText('');
    const base = live ? msgs : [];
    setMsgs([...base, { role: 'user', text: m }]);
    setLive(true);
    try {
      const r = await post<{ sessionId: string; reply: string; suggestions: Suggestion[]; followUps: string[] }>(
        '/ai/stylist/chat', { sessionId: session.current, message: m, language: lang });
      session.current = r.sessionId;
      setMsgs([...base, { role: 'user', text: m }, { role: 'assistant', text: r.reply, suggestions: r.suggestions, followUps: r.followUps }]);
    } catch (e) {
      setError((e as Error).message || 'The stylist is not available right now.');
    } finally { setBusy(false); }
  }
  const onSubmit = (e: FormEvent) => { e.preventDefault(); void send(text); };

  return (
    <section id="stylist" className="sec sec-dark" aria-labelledby="stylist-title">
      <div className="wrap stylist-grid">
        <div className="stylist-copy">
          <span className="eyebrow-num"><span>05</span> · AI Stylist</span>
          <h2 id="stylist-title">Tell it about your room. Get three ideas.</h2>
          <p className="lead-dark">It asks about your light, colours and budget, then suggests real fabrics from the shop with a live price. In English, <span lang="gu" className="gu">ગુજરાતી</span> or <span lang="hi" className="hi">हिन्दी</span>.</p>
          <div className="row">
            <Link to="/studio" className="pill pill-lg">Open the studio</Link>
            <a href={whatsappLink()} className="link-dark">Prefer a person? WhatsApp us</a>
          </div>
          <p className="fine fine-dark">AI can make mistakes. Our team confirms fabric, size and price at your visit.</p>
        </div>

        <div className="chat" aria-label="AI stylist chat">
          <div className="chat-head">
            <span className="chat-icon" aria-hidden="true"><Spark /></span><b>AI stylist</b>
            <div className="lang" role="group" aria-label="Reply language">
              {([['en', 'EN'], ['gu', 'ગુ'], ['hi', 'हि']] as [Lang, string][]).map(([v, l]) => (
                <button key={v} type="button" lang={v} aria-pressed={lang === v} onClick={() => setLang(v)}>{l}</button>
              ))}
            </div>
          </div>
          <div className="chat-list" ref={list} aria-live="polite">
            {!live && <span className="chat-example">Example</span>}
            {msgs.map((m, i) => m.role === 'user'
              ? <div key={i} className="bubble">{m.text}</div>
              : (
                <div key={i} className="answer">
                  <p>{m.text}</p>
                  {!!m.suggestions?.length && (
                    <div className="idea-grid">
                      {m.suggestions.map((s) => (
                        <Link key={s._id} to={`/studio?fabric=${s.slug}`} className="idea">
                          <img src={s._id.startsWith('x') ? photo(['room-gold-living', 'room-sofa-tassel', 'room-grey-chair'][Number(s._id[1]) - 1]) : fabricPhoto(s)} alt="" loading="lazy" />
                          <span><b>{s.name}</b><span>{LIGHT[s.lightControl] ?? s.quality}{s.pricePerMetre ? ` · ${rupees(s.pricePerMetre)}/m` : ''}</span></span>
                        </Link>
                      ))}
                    </div>
                  )}
                  {!!m.followUps?.length && i === msgs.length - 1 && (
                    <div className="chips">{m.followUps.map((f) => <button key={f} type="button" onClick={() => send(f)} disabled={busy}>{f}</button>)}</div>
                  )}
                </div>
              ))}
            {busy && <div className="answer typing" aria-label="The stylist is typing"><span /><span /><span /></div>}
            {error && <p className="chat-error" role="alert">{error}</p>}
          </div>
          <form className="chat-input" onSubmit={onSubmit}>
            <input aria-label="Message the AI stylist" placeholder={lang === 'gu' ? 'પડદા વિશે કંઈપણ પૂછો…' : lang === 'hi' ? 'पर्दों के बारे में कुछ भी पूछें…' : 'Ask anything about curtains…'}
              value={text} onChange={(e) => setText(e.target.value)} maxLength={500} />
            <button type="submit" aria-label="Send" disabled={busy || !text.trim()}><ArrowUp /></button>
          </form>
        </div>
      </div>
    </section>
  );
}
