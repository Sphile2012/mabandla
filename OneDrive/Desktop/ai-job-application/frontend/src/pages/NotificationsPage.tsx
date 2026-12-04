import { useEffect, useState } from 'react';
import { ExternalLink, Bell } from 'lucide-react';
import api from '../lib/api';

interface MatchAlert {
  id: string;
  jobListingId: string;
  matchScore: number;
  matchingSkills: string[];
  matchReasons: string[];
  isRead: boolean;
  createdAt: string;
  job: {
    title: string;
    companyName: string;
    location: string;
    sourceName: string;
    sourceUrl: string;
  } | null;
}

function apiError(error: any): string {
  return error?.response?.data?.error || error?.message || 'Could not load match alerts.';
}

export default function NotificationsPage() {
  const [items, setItems] = useState<MatchAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [browserPermission, setBrowserPermission] = useState<NotificationPermission | 'unsupported'>(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
  );

  async function loadAlerts() {
    const response = await api.get('/api/notifications/matches');
    setItems(response.data.data || []);
  }

  useEffect(() => {
    loadAlerts()
      .catch(loadError => setError(apiError(loadError)))
      .finally(() => setLoading(false));
  }, []);

  async function markRead(id: string) {
    try {
      await api.patch(`/api/notifications/matches/${id}/read`);
      setItems(current => current.map(item => item.id === id ? { ...item, isRead: true } : item));
    } catch (readError) {
      setError(apiError(readError));
    }
  }

  async function markAllRead() {
    try {
      await api.post('/api/notifications/matches/read-all');
      setItems(current => current.map(item => ({ ...item, isRead: true })));
    } catch (readError) {
      setError(apiError(readError));
    }
  }

  async function enableBrowserAlerts() {
    if (typeof Notification === 'undefined') {
      setBrowserPermission('unsupported');
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      setBrowserPermission(permission);
      if (permission === 'granted') {
        new Notification('Talentra alerts enabled', {
          body: 'You will be notified when a new verified job matches your profile.',
          tag: 'talentra-alerts-enabled'
        });
      }
    } catch {
      setError('Browser notifications could not be enabled.');
    }
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>Match alerts</h1>
          <p className="muted">We notify you in the app when an open, manually verified job matches confirmed details in your profile or documents.</p>
        </div>
        <div className="row">
          {browserPermission !== 'unsupported' && browserPermission !== 'granted' && (
            <button className="secondary" onClick={() => void enableBrowserAlerts()}>
              Enable browser alerts
            </button>
          )}
          {browserPermission === 'granted' && <span className="badge success">Browser alerts enabled</span>}
          <button className="secondary" onClick={() => void markAllRead()} disabled={!items.some(item => !item.isRead)}>Mark all read</button>
        </div>
      </div>

      <div className="info"><Bell size={16} style={{ verticalAlign: 'text-bottom' }} /> Alerts refresh while you are signed in and when you return to the app. No email or off-app notification is sent.</div>
      {error && <div className="danger" role="alert">{error}</div>}
      {loading && <div className="card muted">Checking for new matches…</div>}
      <div className="list">
        {items.map(item => (
          <div key={item.id} className="card stack" style={{ opacity: item.isRead ? 0.78 : 1 }}>
            <div className="row-between">
              <div>
                <h2>{item.job?.title || 'Previously matched job'}</h2>
                <div className="muted">{item.job
                  ? `${item.job.companyName} · ${item.job.location} · verified source: ${item.job.sourceName}`
                  : 'This job is no longer in the active verified catalogue.'}</div>
              </div>
              <span className={`badge ${item.isRead ? '' : 'primary'}`}>{item.matchScore}% match</span>
            </div>
            {item.matchReasons.length > 0 && <p className="muted">{item.matchReasons.join(' · ')}</p>}
            <div className="row-between">
              <small>{new Date(item.createdAt).toLocaleString()}</small>
              <div className="row">
                {item.job && <a className="btn ghost" href={item.job.sourceUrl} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Check listing</a>}
                {!item.isRead && <button className="ghost" onClick={() => void markRead(item.id)}>Mark read</button>}
              </div>
            </div>
          </div>
        ))}
        {!loading && !error && items.length === 0 && (
          <div className="card stack">
            <h2>No match alerts yet</h2>
            <p className="muted">When a verified vacancy reaches a 65% match against your confirmed information, it will appear here. Alerts are never generated from unreviewed CV extraction or unverified listings.</p>
          </div>
        )}
      </div>
    </div>
  );
}
