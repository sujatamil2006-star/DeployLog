import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  MessageSquarePlus,
  Rocket,
  Server,
  User,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../../lib/api';
import { useAuth } from '../../hooks/useAuth';
import StatusBadge from '../../components/StatusBadge';
import NotificationBanner from '../../components/NotificationBanner';
import ConfirmDialog from '../../components/ConfirmDialog';

const EVENT_COLORS = {
  CREATED: 'bg-accent-purple/20 text-purple-200 border-accent-purple/40',
  NOTE: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  STATUS_CHANGE: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  ASSIGNMENT: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/35',
  SEVERITY_CHANGE: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  RESOLVED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
};

export default function IncidentDetailsPage() {
  const { id } = useParams();
  const { user, isAdmin } = useAuth();

  const [incident, setIncident] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState({ type: '', message: '' });

  const [note, setNote] = useState('');
  const [postingNote, setPostingNote] = useState(false);

  const [editSeverity, setEditSeverity] = useState('');
  const [editStatus, setEditStatus] = useState('');
  const [editAssignee, setEditAssignee] = useState('');
  const [updating, setUpdating] = useState(false);

  const [resolveDialogOpen, setResolveDialogOpen] = useState(false);
  const [resolutionSummary, setResolutionSummary] = useState('');
  const [resolving, setResolving] = useState(false);

  const fetchIncident = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/incidents/${id}`);
      const payload = res.data?.data;
      setIncident(payload?.incident || null);
      setTimeline(payload?.timeline || []);
      if (payload?.incident) {
        setEditSeverity(payload.incident.severity);
        setEditStatus(payload.incident.status);
        setEditAssignee(payload.incident.assignee?._id || '');
      }
    } catch (err) {
      setNotification({
        type: 'error',
        message: getApiErrorMessage(err, 'Failed to load incident details.'),
      });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchIncident();
  }, [fetchIncident]);

  useEffect(() => {
    if (isAdmin) {
      api
        .get('/users', { params: { limit: 100 } })
        .then((res) => setUsers(res.data?.data || []))
        .catch(() => {});
    }
  }, [isAdmin]);

  const canModifyIncident =
    isAdmin ||
    incident?.reporter?._id === user?.id ||
    incident?.assignee?._id === user?.id;

  const handleExportPostMortem = () => {
    if (!incident) return;

    const opened = new Date(incident.openedAt);
    const resolved = incident.resolvedAt ? new Date(incident.resolvedAt) : null;
    let durationText = 'Ongoing (Unresolved)';
    if (resolved) {
      const mins = Math.max(0, Math.round((resolved - opened) / 60000));
      durationText = `${Math.floor(mins / 60)}h ${mins % 60}m`;
    }

    const lines = [
      `# Incident Post-Mortem: ${incident.title}`,
      '',
      `- **Incident ID:** ${incident._id}`,
      `- **Service:** ${incident.service?.name || 'Unknown'} (${incident.service?.environment || 'N/A'})`,
      `- **Related Deployment:** ${incident.deployment?.version || 'None'}`,
      `- **Severity:** ${incident.severity}`,
      `- **Status:** ${incident.status}`,
      `- **Reporter:** ${incident.reporter?.name || 'Unknown'}`,
      `- **Assignee:** ${incident.assignee?.name || 'Unassigned'}`,
      `- **Opened At:** ${opened.toISOString()}`,
      `- **Resolved At:** ${resolved ? resolved.toISOString() : 'N/A'}`,
      `- **Time to Resolve:** ${durationText}`,
      '',
      '## Summary',
      incident.description || 'No description provided.',
      '',
      '## Resolution Summary',
      incident.resolutionSummary || 'Not yet recorded.',
      '',
      '## Chronological Investigation Timeline',
      ...timeline.map(
        (evt) =>
          `- **${new Date(evt.timestamp).toISOString()}** | \`${evt.eventType}\` | **${evt.user?.name || 'System'}**: ${evt.note}`
      ),
      '',
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `incident-postmortem-${incident._id}.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleUpdateIncident = async (e) => {
    e.preventDefault();
    setUpdating(true);
    setNotification({ type: '', message: '' });

    try {
      const payload = {
        severity: editSeverity,
        status: editStatus,
        ...(isAdmin ? { assignee: editAssignee || null } : {}),
      };
      await api.put(`/incidents/${id}`, payload);
      setNotification({
        type: 'success',
        message: 'Incident updated and recorded in timeline.',
      });
      await fetchIncident();
    } catch (err) {
      setNotification({
        type: 'error',
        message: getApiErrorMessage(err, 'Failed to update incident.'),
      });
    } finally {
      setUpdating(false);
    }
  };

  const handleResolve = async () => {
    setResolving(true);
    try {
      await api.put(`/incidents/${id}/resolve`, { resolutionSummary });
      setResolveDialogOpen(false);
      setResolutionSummary('');
      setNotification({
        type: 'success',
        message: 'Incident resolved and logged in timeline.',
      });
      await fetchIncident();
    } catch (err) {
      setResolveDialogOpen(false);
      setNotification({
        type: 'error',
        message: getApiErrorMessage(err, 'Failed to resolve incident.'),
      });
    } finally {
      setResolving(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!note.trim()) return;
    setPostingNote(true);
    setNotification({ type: '', message: '' });

    try {
      await api.post(`/incidents/${id}/timeline`, { note });
      setNote('');
      await fetchIncident();
    } catch (err) {
      setNotification({
        type: 'error',
        message: getApiErrorMessage(err, 'Failed to add investigation note.'),
      });
    } finally {
      setPostingNote(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-slate-400">Loading incident details...</div>
    );
  }

  if (!incident) {
    return (
      <div className="space-y-4">
        <Link
          to="/incidents"
          className="inline-flex items-center gap-2 text-sm text-accent-blue hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Incidents
        </Link>
        <NotificationBanner
          type="error"
          message={notification.message || 'Incident not found.'}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        to="/incidents"
        className="inline-flex items-center gap-2 text-sm text-accent-blue hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Incidents
      </Link>

      <NotificationBanner
        type={notification.type || 'error'}
        message={notification.message}
        onClose={() => setNotification({ type: '', message: '' })}
      />

      {/* Incident Overview */}
      <div className="rounded-xl bg-navy-800/80 border border-navy-700/80 p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <AlertTriangle className="h-5 w-5 text-amber-400" />
              <h2 className="text-xl font-semibold text-white">{incident.title}</h2>
              <StatusBadge value={incident.severity} />
              <StatusBadge value={incident.status} />
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">{incident.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportPostMortem}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-navy-700 hover:bg-navy-600 border border-navy-600 text-slate-100 text-xs font-medium transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Export Post-Mortem (.md)
            </button>

            {canModifyIncident && incident.status !== 'RESOLVED' && (
              <button
                type="button"
                onClick={() => setResolveDialogOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition-colors"
              >
                <CheckCircle2 className="h-4 w-4" />
                Resolve Incident
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-navy-700/70 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-accent-purple" />
            <span>Service:</span>
            {incident.service ? (
              <Link
                to={`/services/${incident.service._id}`}
                className="font-semibold text-accent-blue hover:underline"
              >
                {incident.service.name}
              </Link>
            ) : (
              <strong>Unknown</strong>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Rocket className="h-4 w-4 text-accent-blue" />
            <span>Deployment:</span>
            {incident.deployment ? (
              <Link
                to={`/deployments/${incident.deployment._id}`}
                className="font-semibold text-accent-blue hover:underline"
              >
                {incident.deployment.version}
              </Link>
            ) : (
              <span>None linked</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-slate-400" />
            <span>Reporter:</span>
            <strong className="text-white">{incident.reporter?.name || 'Unknown'}</strong>
          </div>

          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-emerald-400" />
            <span>Assignee:</span>
            <strong className="text-white">{incident.assignee?.name || 'Unassigned'}</strong>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 text-xs text-slate-400">
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            Opened: <strong className="text-slate-200">{new Date(incident.openedAt).toLocaleString()}</strong>
          </span>
          {incident.resolvedAt && (
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Resolved:{' '}
              <strong className="text-emerald-300">
                {new Date(incident.resolvedAt).toLocaleString()}
              </strong>
            </span>
          )}
        </div>

        {/* Update Controls */}
        {canModifyIncident && (
          <form
            onSubmit={handleUpdateIncident}
            className="pt-4 border-t border-navy-700/70 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div className="space-y-1">
              <label className="block text-xs text-slate-400">Severity</label>
              <select
                value={editSeverity}
                onChange={(e) => setEditSeverity(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-navy-900 border border-navy-600 text-sm text-white focus:outline-none focus:border-accent-purple"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-slate-400">Status</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-navy-900 border border-navy-600 text-sm text-white focus:outline-none focus:border-accent-purple"
              >
                <option value="OPEN">OPEN</option>
                <option value="INVESTIGATING">INVESTIGATING</option>
                <option value="RESOLVED">RESOLVED</option>
              </select>
            </div>

            {isAdmin && (
              <div className="space-y-1">
                <label className="block text-xs text-slate-400">Assign Responder</label>
                <select
                  value={editAssignee}
                  onChange={(e) => setEditAssignee(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-navy-900 border border-navy-600 text-sm text-white focus:outline-none focus:border-accent-purple"
                >
                  <option value="">Unassigned</option>
                  {users.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name} ({member.role})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={updating}
              className="px-4 py-2 rounded-lg bg-accent-purple hover:bg-purple-500 text-white text-sm font-medium transition-colors disabled:opacity-60"
            >
              {updating ? 'Saving...' : 'Update Incident'}
            </button>
          </form>
        )}
      </div>

      {/* Investigation Timeline */}
      <div className="rounded-xl bg-navy-800/80 border border-navy-700/80 p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">Investigation Timeline</h3>
          <span className="text-xs text-slate-400">{timeline.length} events recorded</span>
        </div>

        <form onSubmit={handleAddNote} className="space-y-3">
          <textarea
            rows={2}
            required
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add an investigation note, root-cause finding, or mitigation update..."
            className="w-full px-3 py-2.5 rounded-lg bg-navy-900 border border-navy-600 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-accent-purple"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={postingNote}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-accent-purple to-accent-blue text-sm font-medium text-white disabled:opacity-60"
            >
              <MessageSquarePlus className="h-4 w-4" />
              {postingNote ? 'Posting...' : 'Add Timeline Note'}
            </button>
          </div>
        </form>

        <div className="space-y-3 pt-2 border-t border-navy-700/70">
          {timeline.length === 0 ? (
            <p className="text-xs text-slate-400">No investigation events logged yet.</p>
          ) : (
            timeline.map((evt) => (
              <div
                key={evt._id}
                className="rounded-lg bg-navy-900/80 border border-navy-700/70 p-4 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                        EVENT_COLORS[evt.eventType] || 'bg-navy-700 text-slate-300 border-navy-600'
                      }`}
                    >
                      {evt.eventType.replace(/_/g, ' ')}
                    </span>
                    <span className="text-xs font-medium text-white">
                      {evt.user?.name || 'System'}
                    </span>
                    {evt.user?.role && (
                      <span className="text-[11px] text-slate-400">({evt.user.role})</span>
                    )}
                  </div>
                  <span className="text-xs text-slate-400">
                    {new Date(evt.timestamp).toLocaleString()}
                  </span>
                </div>
                <p className="text-sm text-slate-200 whitespace-pre-wrap">{evt.note}</p>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Resolve Confirmation Modal */}
      {resolveDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-xl bg-navy-800 border border-navy-600 shadow-2xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-white">Resolve Incident</h3>
            <p className="text-xs text-slate-300">
              Optionally provide a short resolution summary. This will be preserved in the
              chronological investigation timeline.
            </p>
            <textarea
              rows={3}
              value={resolutionSummary}
              onChange={(e) => setResolutionSummary(e.target.value)}
              placeholder="e.g. Rolled back to v2.0.0 and verified error rates returned to normal."
              className="w-full px-3 py-2 rounded-lg bg-navy-900 border border-navy-600 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setResolveDialogOpen(false)}
                className="px-4 py-2 rounded-lg text-sm bg-navy-700 hover:bg-navy-600 text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resolving}
                onClick={handleResolve}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-60"
              >
                {resolving ? 'Resolving...' : 'Confirm Resolution'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
