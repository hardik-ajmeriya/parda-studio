import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { api } from '../../../lib/api';
import { LeadList } from './LeadList';
import { LeadPane } from './LeadPane';
import { AddLead } from './AddLead';
import type { LeadList as Data, LeadStatus } from './types';
import '../../../styles/studio.css';

export function Leads() {
  const { id } = useParams();
  const [data, setData] = useState<Data | null>(null);
  const [status, setStatus] = useState<LeadStatus | ''>('');
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    const qs = new URLSearchParams({ status, q, limit: '50' });
    return api<Data>(`/admin/leads?${qs}`).then((d) => { setData(d); setError(null); }).catch((e) => setError(e.message));
  }, [status, q]);
  useEffect(() => { const t = setTimeout(load, q ? 250 : 0); return () => clearTimeout(t); }, [load, q]);

  return (
    <div className={`leads${id ? ' has-pane' : ''}`}>
      <header className="adm-top"><div><h1>Leads</h1><span className="muted">Everyone who asked for a quote, chatted or called</span></div></header>
      <div className="leads-body">
        <LeadList data={data} status={status} setStatus={setStatus} q={q} setQ={setQ} onAdd={() => setAdding(true)} />
        {id ? <LeadPane id={id} onChanged={load} /> : <div className="lead-pane empty"><p className="muted">{error ?? 'Pick a lead to see the details, the AI summary and a ready reply.'}</p></div>}
      </div>
      {adding && <AddLead onClose={() => setAdding(false)} onAdded={() => { setAdding(false); void load(); }} />}
    </div>
  );
}
