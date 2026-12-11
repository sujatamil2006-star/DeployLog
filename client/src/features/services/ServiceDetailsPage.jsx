import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Clock,
  Rocket,
  Server,
  Users,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';
import NotificationBanner from '../../components/NotificationBanner';

export default function ServiceDetailsPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    api
      .get(`/services/${id}`)
      .then((res) => {
        if (active) {
          setData(res.data?.data || null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(getApiErrorMessage(err, 'Failed to load service details.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-400">Loading service details...</div>;
  }

  if (error || !data?.service) {
    return (
      <div className="space-y-4">
        <Link
          to="/services"
          className="inline-flex items-center gap-2 text-sm text-accent-blue hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Services
        </Link>
        <NotificationBanner type="error" message={error || 'Service not found.'} />
      </div>
    );
  }

  const { service, recentDeployments = [], activeIncidents = [], metrics = null } = data;

  const scorecardItems = metrics
    ? [
        {
          label: 'Deployment Success Rate',
          value: metrics.successRate !== null ? `${metrics.successRate}%` : 'N/A',
          sub: `${metrics.successfulDeployments} success • ${metrics.failedDeployments} failed`,
          icon: Activity,
          accent: 'text-emerald-400',
        },
        {
          label: 'Total Deployments',
          value: metrics.totalDeployments,
          sub: `${metrics.rolledBackDeployments} rolled back`,
          icon: Rocket,
          accent: 'text-accent-blue',
        },
        {
          label: 'Service Incidents',
          value: `${metrics.openIncidentsCount} open`,
          sub: `${metrics.totalIncidents} total (${metrics.resolvedIncidentsCount} resolved)`,
          icon: AlertTriangle,
          accent: 'text-amber-400',
        },
        {
          label: 'Service MTTR',
          value: metrics.mttr?.formatted || 'N/A',
          sub: 'Mean Time To Resolve',
          icon: Clock,
          accent: 'text-accent-purple',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <Link
        to="/services"
        className="inline-flex items-center gap-2 text-sm text-accent-blue hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Services
      </Link>

      {/* Header Card */}
      <div className="rounded-xl bg-navy-800/80 border border-navy-700/80 p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <Server className="h-5 w-5 text-accent-purple" />
              <h2 className="text-xl font-semibold text-white">{service.name}</h2>
              <StatusBadge value={service.environment} />
              <StatusBadge value={service.healthStatus} />
              {!service.isActive && <StatusBadge value="inactive" label="Deactivated" />}
            </div>
            <p className="text-sm text-slate-300">
              {service.description || 'No description provided for this service.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-navy-700/70 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-accent-blue" />
            <span>Owner Team:</span>
            <strong className="text-white">{service.ownerTeam}</strong>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-accent-purple" />
            <span>Created:</span>
            <strong className="text-white">{new Date(service.createdAt).toLocaleString()}</strong>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-400" />
            <span>Updated:</span>
            <strong className="text-white">{new Date(service.updatedAt).toLocaleString()}</strong>
          </div>
        </div>
      </div>

      {/* Reliability Scorecard */}
      {scorecardItems.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {scorecardItems.map(({ label, value, sub, icon: Icon, accent }) => (
            <div
              key={label}
              className="rounded-xl bg-navy-800/70 border border-navy-700/80 p-4 flex items-start justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <p className="text-xs text-slate-400">{label}</p>
                <p className="text-xl font-bold text-white">{value}</p>
                <p className="text-[11px] text-slate-400 truncate">{sub}</p>
              </div>
              <div className="h-9 w-9 rounded-lg bg-navy-900 border border-navy-700 flex items-center justify-center shrink-0">
                <Icon className={`h-4 w-4 ${accent}`} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Linked Deployments and Incidents */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-navy-800/70 border border-navy-700/80 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Rocket className="h-4 w-4 text-accent-blue" />
            Recent Deployments
          </h3>
          {recentDeployments.length === 0 ? (
            <p className="text-xs text-slate-400">No deployments recorded for this service yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {recentDeployments.map((dep) => (
                <li
                  key={dep._id}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg bg-navy-900/70 border border-navy-700/60"
                >
                  <div>
                    <Link
                      to={`/deployments/${dep._id}`}
                      className="text-sm font-medium text-white hover:text-accent-blue"
                    >
                      {dep.version}
                    </Link>
                    <p className="text-xs text-slate-400">
                      {new Date(dep.deployedAt).toLocaleString()}
                    </p>
                  </div>
                  <StatusBadge value={dep.outcome} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl bg-navy-800/70 border border-navy-700/80 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            Active Incidents
          </h3>
          {activeIncidents.length === 0 ? (
            <p className="text-xs text-slate-400">No open or investigating incidents.</p>
          ) : (
            <ul className="space-y-2.5">
              {activeIncidents.map((inc) => (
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
    </div>
  );
}
