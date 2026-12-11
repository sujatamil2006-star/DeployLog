import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Percent,
  RefreshCw,
  Rocket,
  Server,
  XCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api, { getApiErrorMessage } from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';
import NotificationBanner from '../../components/NotificationBanner';

const OUTCOME_COLORS = {
  SUCCESS: '#10b981',
  FAILED: '#f43f5e',
  ROLLED_BACK: '#f59e0b',
};

const SEVERITY_COLORS = {
  LOW: '#64748b',
  MEDIUM: '#38bdf8',
  HIGH: '#f59e0b',
  CRITICAL: '#f43f5e',
};

const STATUS_COLORS = {
  OPEN: '#f43f5e',
  INVESTIGATING: '#f59e0b',
  RESOLVED: '#10b981',
};

const TOOLTIP_STYLE = {
  backgroundColor: '#0a0f1e',
  borderColor: '#263256',
  borderRadius: '0.5rem',
  color: '#f1f5f9',
  fontSize: '12px',
};

function EmptyChart({ message }) {
  return (
    <div className="h-64 flex flex-col items-center justify-center text-center px-4">
      <Activity className="h-7 w-7 text-slate-600 mb-2" />
      <p className="text-xs text-slate-400">{message}</p>
    </div>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [deploymentAnalytics, setDeploymentAnalytics] = useState(null);
  const [incidentAnalytics, setIncidentAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshIntervalSec, setRefreshIntervalSec] = useState(0);

  const loadDashboard = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const [statsRes, depRes, incRes] = await Promise.all([
        api.get('/dashboard/stats'),
        api.get('/dashboard/deployments'),
        api.get('/dashboard/incidents'),
      ]);
      setStats(statsRes.data?.data || null);
      setDeploymentAnalytics(depRes.data?.data || null);
      setIncidentAnalytics(incRes.data?.data || null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load dashboard analytics.'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!refreshIntervalSec) return undefined;
    const timer = setInterval(() => {
      loadDashboard({ silent: true });
    }, refreshIntervalSec * 1000);
    return () => clearInterval(timer);
  }, [refreshIntervalSec, loadDashboard]);

  if (loading) {
    return (
      <div className="p-10 text-center text-sm text-slate-400">
        Loading real-time deployment and incident analytics...
      </div>
    );
  }

  const kpiCards = stats
    ? [
        {
          label: 'Total Services',
          value: stats.totalServices,
          sub: 'Active registered services',
          icon: Server,
          accent: 'text-accent-blue',
        },
        {
          label: 'Total Deployments',
          value: stats.totalDeployments,
          sub: `${stats.rolledBackDeployments} rolled back (${stats.rollbackRate}%)`,
          icon: Rocket,
          accent: 'text-accent-purple',
        },
        {
          label: 'Successful Deployments',
          value: stats.successfulDeployments,
          sub: 'Completed without rollback',
          icon: CheckCircle2,
          accent: 'text-emerald-400',
        },
        {
          label: 'Failed Deployments',
          value: stats.failedDeployments,
          sub: 'Triggered health alerts',
          icon: XCircle,
          accent: 'text-rose-400',
        },
        {
          label: 'Open Incidents',
          value: stats.openIncidents,
          sub: `${stats.openStatusCount} open • ${stats.investigatingCount} investigating`,
          icon: AlertTriangle,
          accent: 'text-amber-400',
        },
        {
          label: 'Critical Incidents',
          value: stats.criticalIncidents,
          sub: `${stats.criticalTotalCount} total critical logged`,
          icon: AlertOctagon,
          accent: 'text-rose-400',
        },
        {
          label: 'Deployment Failure Rate',
          value: `${stats.failureRate}%`,
          sub: '(Failed / Total) × 100',
          icon: Percent,
          accent: 'text-rose-300',
        },
        {
          label: 'Mean Time To Resolve (MTTR)',
          value: stats.mttr?.formatted || 'N/A',
          sub: `${stats.resolvedIncidents} resolved incident(s)`,
          icon: Clock,
          accent: 'text-sky-400',
        },
      ]
    : [];

  const dailyData = deploymentAnalytics?.deploymentsPerDay || [];
  const outcomeData = (deploymentAnalytics?.outcomeDistribution || []).filter((d) => d.value > 0);
  const severityData = incidentAnalytics?.severityDistribution || [];
  const statusData = (incidentAnalytics?.statusDistribution || []).filter((d) => d.value > 0);

  const hasDeployments = (stats?.totalDeployments || 0) > 0;
  const hasIncidents =
    (stats?.openIncidents || 0) + (stats?.resolvedIncidents || 0) > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white">Operations Dashboard</h2>
          <p className="text-sm text-slate-400">
            Real-time service reliability, deployment outcomes, and incident response metrics
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            aria-label="Auto-refresh interval"
            value={refreshIntervalSec}
            onChange={(e) => setRefreshIntervalSec(Number(e.target.value))}
            className="px-3 py-2 rounded-lg bg-navy-800 border border-navy-600 text-xs font-medium text-slate-200 focus:outline-none focus:border-accent-purple"
          >
            <option value={0}>Auto-Refresh: Off</option>
            <option value={30}>Auto-Refresh: 30s</option>
            <option value={60}>Auto-Refresh: 60s</option>
          </select>

          <button
            type="button"
            onClick={() => loadDashboard()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-navy-800 hover:bg-navy-700 border border-navy-600 text-xs font-medium text-slate-200 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshIntervalSec ? 'text-emerald-400' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <NotificationBanner type="error" message={error} onClose={() => setError('')} />

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map(({ label, value, sub, icon: Icon, accent }) => (
          <div
            key={label}
            className="rounded-xl bg-navy-800/80 border border-navy-700/80 p-5 flex items-start justify-between gap-3"
          >
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium text-slate-400">{label}</p>
              <p className="text-2xl font-bold text-white tracking-tight">{value}</p>
              <p className="text-[11px] text-slate-400 truncate">{sub}</p>
            </div>
            <div className="h-10 w-10 rounded-lg bg-navy-900 border border-navy-700 flex items-center justify-center shrink-0">
              <Icon className={`h-5 w-5 ${accent}`} />
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row 1: Deployments per Day + Success vs Failed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-navy-800/80 border border-navy-700/80 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Deployments Per Day</h3>
          {dailyData.length === 0 ? (
            <EmptyChart message="No deployment history recorded yet." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyData}>
                  <defs>
                    <linearGradient id="totalDeployGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.5} />
                      <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1a2340" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Area
                    type="monotone"
                    dataKey="total"
                    name="Total Deployments"
                    stroke="#7c3aed"
                    fillOpacity={1}
                    fill="url(#totalDeployGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl bg-navy-800/80 border border-navy-700/80 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">
            Successful vs. Failed Deployments
          </h3>
          {dailyData.length === 0 ? (
            <EmptyChart message="Record deployments to compare daily successes and failures." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1a2340" />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="success" name="Success" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="failed" name="Failed" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Charts Row 2: Outcome, Severity, and Status Distributions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-xl bg-navy-800/80 border border-navy-700/80 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Deployment Outcomes</h3>
          {!hasDeployments ? (
            <EmptyChart message="No deployments to display outcome distribution." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={outcomeData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {outcomeData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={OUTCOME_COLORS[entry.name] || '#3b82f6'}
                      />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl bg-navy-800/80 border border-navy-700/80 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Incident Severity Distribution</h3>
          {!hasIncidents ? (
            <EmptyChart message="No incidents logged yet." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={severityData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1a2340" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="value" name="Incidents" radius={[4, 4, 0, 0]}>
                    {severityData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={SEVERITY_COLORS[entry.name] || '#3b82f6'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl bg-navy-800/80 border border-navy-700/80 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Incident Status Distribution</h3>
          {!hasIncidents ? (
            <EmptyChart message="No incidents logged yet." />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {statusData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={STATUS_COLORS[entry.name] || '#3b82f6'}
                      />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Latest Deployments */}
        <div className="rounded-xl bg-navy-800/80 border border-navy-700/80 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Latest Deployments</h3>
            <Link to="/deployments" className="text-xs text-accent-blue hover:underline">
              View all
            </Link>
          </div>
          {(deploymentAnalytics?.latestDeployments || []).length === 0 ? (
            <p className="text-xs text-slate-400">No deployments recorded yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {deploymentAnalytics.latestDeployments.map((dep) => (
                <li
                  key={dep._id}
                  className="p-3 rounded-lg bg-navy-900/70 border border-navy-700/60 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/deployments/${dep._id}`}
                      className="text-sm font-medium text-white hover:text-accent-blue truncate block"
                    >
                      {dep.service?.name || 'Service'} ({dep.version})
                    </Link>
                    <p className="text-[11px] text-slate-400">
                      {dep.deployedBy?.name || 'Unknown'} •{' '}
                      {new Date(dep.deployedAt).toLocaleString()}
                    </p>
                  </div>
                  <StatusBadge value={dep.outcome} />
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Latest Incidents */}
        <div className="rounded-xl bg-navy-800/80 border border-navy-700/80 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Latest Incidents</h3>
            <Link to="/incidents" className="text-xs text-accent-blue hover:underline">
              View all
            </Link>
          </div>
          {(incidentAnalytics?.latestIncidents || []).length === 0 ? (
            <p className="text-xs text-slate-400">No incidents opened yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {incidentAnalytics.latestIncidents.map((inc) => (
                <li
                  key={inc._id}
                  className="p-3 rounded-lg bg-navy-900/70 border border-navy-700/60 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/incidents/${inc._id}`}
                      className="text-sm font-medium text-white hover:text-accent-blue truncate block"
                    >
                      {inc.title}
                    </Link>
                    <p className="text-[11px] text-slate-400">
                      {inc.service?.name || 'Service'} •{' '}
                      {new Date(inc.openedAt).toLocaleString()}
                    </p>
                  </div>
                  <StatusBadge value={inc.status} />
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recent Investigation Events */}
        <div className="rounded-xl bg-navy-800/80 border border-navy-700/80 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white">Recent Investigation Events</h3>
          {(incidentAnalytics?.recentEvents || []).length === 0 ? (
            <p className="text-xs text-slate-400">No investigation activity recorded yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {incidentAnalytics.recentEvents.map((evt) => (
                <li
                  key={evt._id}
                  className="p-3 rounded-lg bg-navy-900/70 border border-navy-700/60 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-medium text-accent-blue">
                      {evt.eventType.replace(/_/g, ' ')}
                    </span>
                    <span className="text-slate-400">
                      {new Date(evt.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 line-clamp-2">{evt.note}</p>
                  <p className="text-[11px] text-slate-400">
                    By {evt.user?.name || 'System'}
                    {evt.incident?._id && (
                      <>
                        {' '}
                        on{' '}
                        <Link
                          to={`/incidents/${evt.incident._id}`}
                          className="text-slate-200 hover:text-accent-blue underline"
                        >
                          {evt.incident.title}
                        </Link>
                      </>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
