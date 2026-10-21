import { Link, useParams } from 'react-router';
import { STATUS, SOURCE, ago, initials, type LeadList as Data, type LeadStatus } from './types';

const FILTERS: [LeadStatus | '', string][] = [['', 'All'], ['new', 'New'], ['called', 'Called'], ['visit_booked', 'Booked'], ['quote_sent', 'Quoted']];

export function LeadList({ data, status, setStatus, q, setQ, onAdd }: {
  data: Data | null; status: LeadStatus | ''; setStatus: (s: LeadStatus | '') => void; q: string; setQ: (s: string) => void; onAdd: () => void;
}) {
  const { id } = useParams();
  return (
    <div className="lead-col">
      <div className="kpis">
        <div><b>{data?.stats.newToday ?? '–'}</b><span>New today</span></div>
        <div><b>{data?.stats.visitsToday ?? '–'}</b><span>Visits today</span></div>
        <div><b>{data?.stats.quotesWaiting ?? '–'}</b><span>Quotes waiting</span></div>
      </div>
      <div className="lead-tools">
        <input type="search" placeholder="Search name, phone, area" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search leads" />
        <button type="button" className="pill pill-small" onClick={onAdd}>+ Walk-in</button>
      </div>
      <div className="seg seg-sm" role="radiogroup" aria-label="Filter by status">
        {FILTERS.map(([v, l]) => (
          <button key={v || 'all'} type="button" role="radio" aria-checked={status === v} onClick={() => setStatus(v)}>
            {l}{v && data ? <em> {data.counts[v]}</em> : null}
          </button>
        ))}
      </div>
      <ul className="lead-items">
        {!data && <li className="muted pad">Loading…</li>}
        {data?.items.length === 0 && <li className="muted pad">No leads here yet. New website quotes appear on their own.</li>}
        {data?.items.map((l) => (
          <li key={l._id}>
            <Link to={`/admin/leads/${l._id}`} className={`lead-item${id === l._id ? ' on' : ''}`} aria-current={id === l._id ? 'true' : undefined}>
              <span className="avatar" aria-hidden="true">{initials(l.customer.name)}</span>
              <span className="li-body">
                <span className="li-top"><b>{l.customer.name}</b><span>{ago(l.createdAt)}</span></span>
                <span className="li-need">{l.need ?? '—'}{l.quoteId ? ` · ${l.quoteId.number}` : ''}</span>
                <span className="li-meta"><i className={`dot ${SOURCE[l.source].tone}`} />{SOURCE[l.source].label}{l.customer.area ? ` · ${l.customer.area}` : ''}
                  <b className={`st ${STATUS[l.status].tone}`}>{STATUS[l.status].label}</b></span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {data && data.total > data.items.length && <p className="fine pad">Showing {data.items.length} of {data.total}</p>}
    </div>
  );
}
