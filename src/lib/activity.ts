import { useEffect } from 'react';
import { supabase } from './supabase';

const lagosDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' });
let visitor = '';
let unavailable = false;

export function recordActivity(activity: 'visit' | 'fabric' | 'whatsapp') {
  if (!supabase || unavailable || navigator.doNotTrack === '1' || !crypto.randomUUID) return;
  const day = lagosDate.format(new Date()) + ':';
  if (!visitor.startsWith(day)) {
    visitor = day + crypto.randomUUID();
    try {
      const previous = localStorage.getItem('pheesah-visit');
      if (previous?.startsWith(day)) visitor = previous;
      else localStorage.setItem('pheesah-visit', visitor);
    } catch { /* Keep the daily ID in memory when storage is disabled. */ }
  }
  void supabase.rpc('record_store_event', { browser_id: visitor.slice(day.length), activity })
    .then(({ error }) => { if (error?.code === 'PGRST202') unavailable = true; });
}

export function useStoreActivity() {
  useEffect(() => {
    if (!supabase) return;
    const ping = () => { if (!document.hidden) recordActivity('visit'); };
    const first = setTimeout(ping, 0);
    const interval = setInterval(ping, 120000);
    document.addEventListener('visibilitychange', ping);
    return () => {
      clearTimeout(first);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', ping);
    };
  }, []);
}
