import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Calendar, GitCommit, Rocket, Server, User } from 'lucide-react';
import api, { getApiErrorMessage } from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';
import NotificationBanner from '../../components/NotificationBanner';

export default function DeploymentDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    api
      .get(`/deployments/${id}`)
      .then((res) => {
        if (active) setData(res.data?.data || null);
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err, 'Failed to load deployment details.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-slate-400">Loading deployment details...</div>
    );
  }

  if (error || !data?.deployment) {
    return (
      <div className="space-y-4">
        <Link
          to="/deployments"
          className="inline-flex items-center gap-2 text-sm text-accent-blue hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Deployments
        </Link>
        <NotificationBanner type="error" message={error || 'Deployment not found.'} />
      </div>
    );
  }

  const { deployment, linkedIncidents = [] } = data;

  return (
    <div className="space-y-6">
      <Link
        to="/deployments"
        className="inline-flex items-center gap-2 text-sm text-accent-blue hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Deployments
      </Link>

      {deployment.outcome === 'FAILED' && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/40 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-rose-200">
                Deployment Failed — Affected Service: {deployment.service?.name || 'Unknown'}
              </p>
              <p className="text-xs text-rose-200/90">
                Reason: {deployment.failureReason || 'No reason provided'}
              </p>
            </div>
          </div>

          {deployment.service?._id && (
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/incidents?create=1&serviceId=${deployment.service._id}&deploymentId=${deployment._id}`
                )
              }
              className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium transition-colors"
            >
              Create Linked Incident
            </button>
          )}
        </div>
      )}

      <div className="rounded-xl bg-navy-800/80 border border-navy-700/80 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Rocket className="h-5 w-5 text-accent-blue" />
            <h2 className="text-xl font-semibold text-white">Version {deployment.version}</h2>
            <StatusBadge value={deployment.outcome} />
            <StatusBadge value={deployment.environment} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs text-slate-300 pt-3 border-t border-navy-700/70">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-accent-purple" />
            <span>Service:</span>
            {deployment.service ? (
              <Link
                to={`/services/${deployment.service._id}`}
                className="font-semibold text-accent-blue hover:underline"
              >
                {deployment.service.name}
              </Link>
            ) : (
              <strong>Unknown</strong>
            )}
          </div>

          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-accent-blue" />
            <span>Deployed By:</span>
            <strong className="text-white">{deployment.deployedBy?.name || 'Unknown'}</strong>
          </div>

          <div className="flex items-center gap-2">
            <GitCommit className="h-4 w-4 text-slate-400" />
            <span>Commit:</span>
            <strong className="text-white font-mono">{deployment.commitId || 'N/A'}</strong>
          </div>

          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-400" />
            <span>Time:</span>
            <strong className="text-white">
              {new Date(deployment.deployedAt).toLocaleString()}
            </strong>
          </div>
        </div>

        <div className="pt-3 border-t border-navy-700/70 space-y-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Deployment Notes
          </h3>
          <p className="text-sm text-slate-200">
            {deployment.notes || 'No deployment notes recorded.'}
          </p>
        </div>
      </div>

      {/* Linked Incidents */}
      <div className="rounded-xl bg-navy-800/70 border border-navy-700/80 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-400" />
          Incidents Linked to This Deployment
        </h3>
        {linkedIncidents.length === 0 ? (
          <p className="text-xs text-slate-400">No incidents linked to this deployment.</p>
        ) : (
          <ul className="space-y-2.5">
            {linkedIncidents.map((inc) => (
              <li
                key={inc._id}
                className="flex items-center justify-between gap-3 p-3 rounded-lg bg-navy-900/70 border border-navy-700/60"
              >
                <div>
                  <Link
                    to={`/incidents/${inc._id}`}
                    className="text-sm font-medium text-white hover:text-accent-blue"
                  >
                    {inc.title}
                  </Link>
                  <p className="text-xs text-slate-400">
                    Opened {new Date(inc.openedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge value={inc.severity} />
                  <StatusBadge value={inc.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
