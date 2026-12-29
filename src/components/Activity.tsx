import { useEffect, useState } from 'react';
import { UsersRound, MousePointerClick, Eye, Activity as Pulse } from 'lucide-react';
import { supabase } from '../lib/supabase';

type Counts = { visitors: number; active: number; views: number; clicks: number };
export default function Activity() {
  const [counts, setCounts] = useState<Counts>();
  const [issue, setIssue] = useState('');
  useEffect(() => {
    let current = true;
    let pending = false;
    const refresh = async () => {
      if (document.hidden || pending) return;
      pending = true;
      const { data, error } = await supabase!.rpc('store_activity');
      pending = false;
      if (!current) return;
      setIssue(error?.code === 'PGRST202' ? 'Run store-tools.sql in Supabase to enable visitor counts.' :
        error || !data ? 'Activity unavailable. Retrying shortly.' : '');
      if (!error && data) setCounts(data);
    };
    void refresh();
    const timer = setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      current = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return <section className="activity board-card">
    <div className="desk-sheet-title"><h2>Store activity</h2><small>Today · Lagos</small></div>
    {issue || !counts ? <p>{issue || 'Loading activity…'}</p> : <>
      <dl>
        <div><dt><UsersRound />Visitors</dt><dd>{counts.visitors.toLocaleString()}</dd></div>
        <div><dt><Pulse />Active in last 5 min</dt><dd>{counts.active.toLocaleString()}</dd></div>
        <div><dt><Eye />Fabric views</dt><dd>{counts.views.toLocaleString()}</dd></div>
        <div><dt><MousePointerClick />WhatsApp clicks</dt><dd>{counts.clicks.toLocaleString()}</dd></div>
      </dl>
      <small>Unique browsers · Refreshes every 30 seconds</small>
    </>}
  </section>;
}
