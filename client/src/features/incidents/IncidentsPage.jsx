import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertOctagon, AlertTriangle, Plus, Search, X } from 'lucide-react';
import api, { getApiErrorMessage } from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';
import NotificationBanner from '../../components/NotificationBanner';

export default function IncidentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [incidents, setIncidents] = useState([]);
  const [services, setServices] = useState([]);
  const [deployments, setDeployments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [notification, setNotification] = useState({ type: '', message: '' });

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    service: '',
    deployment: '',
    severity: 'HIGH',
  });
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchLookups = useCallback(async () => {
    try {
      const [svcRes, depRes] = await Promise.all([
        api.get('/services', { params: { limit: 100 } }),
        api.get('/deployments', { params: { limit: 100 } }),
      ]);
      const loadedServices = svcRes.data?.data || [];
      const loadedDeployments = depRes.data?.data || [];
      setServices(loadedServices);
      setDeployments(loadedDeployments);
      return { loadedServices, loadedDeployments };
    } catch {
      return { loadedServices: [], loadedDeployments: [] };
    }
  }, []);

  const fetchIncidents = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (severityFilter) params.severity = severityFilter;
      if (statusFilter) params.status = statusFilter;

      const res = await api.get('/incidents', { params });
      setIncidents(res.data?.data || []);
    } catch (err) {
      setNotification({
        type: 'error',
        message: getApiErrorMessage(err, 'Failed to load incidents.'),
      });
    } finally {
      setLoading(false);
    }
  }, [search, severityFilter, statusFilter]);

  useEffect(() => {
    fetchIncidents();
  }, [fetchIncidents]);

  useEffect(() => {
    fetchLookups().then(({ loadedServices }) => {
      if (searchParams.get('create') === '1') {
        const preService = searchParams.get('serviceId') || loadedServices[0]?._id || '';
        const preDeployment = searchParams.get('deploymentId') || '';
        setForm({
          title: preDeployment ? 'Deployment failure investigation' : '',
          description: '',
          service: preService,
          deployment: preDeployment,
          severity: 'HIGH',
        });
        setFormError('');
        setModalOpen(true);
        setSearchParams({}, { replace: true });
      }
    });
  }, [fetchLookups, searchParams, setSearchParams]);

  const openCreateModal = () => {
    setForm({
      title: '',
      description: '',
      service: services[0]?._id || '',
      deployment: '',
      severity: 'MEDIUM',
    });
    setFormError('');
    setModalOpen(true);
  };

  const serviceDeployments = deployments.filter(
    (dep) => (dep.service?._id || dep.service) === form.service
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);

    try {
      const payload = {
        title: form.title,
        description: form.description,
        service: form.service,
        severity: form.severity,
        ...(form.deployment ? { deployment: form.deployment } : {}),
      };
      await api.post('/incidents', payload);
      setModalOpen(false);
      setNotification({
        type: 'success',
        message: `Incident "${form.title}" opened and logged to timeline.`,
      });
      fetchIncidents();
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Unable to create incident.'));
    } finally {
      setSubmitting(false);
    }
  };

  const activeAttentionIncidents = incidents.filter((inc) => inc.status !== 'RESOLVED');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-400" />
            Incidents
          </h2>
          <p className="text-sm text-slate-400">
            Track service outages, assign responders, and document investigation timelines
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          disabled={services.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-accent-purple to-accent-blue text-sm font-medium text-white hover:opacity-95 transition-opacity disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          Report Incident
        </button>
      </div>

      <NotificationBanner
        type={notification.type || 'error'}
        message={notification.message}
        onClose={() => setNotification({ type: '', message: '' })}
      />

      {/* Prominent Open / Investigating Incidents Strip */}
      {activeAttentionIncidents.length > 0 && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/35 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-amber-200 flex items-center gap-2">
              <AlertOctagon className="h-4 w-4 text-rose-400" />
              Active Open &amp; Investigating Incidents ({activeAttentionIncidents.length})
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeAttentionIncidents.slice(0, 6).map((inc) => (
              <Link
                key={inc._id}
                to={`/incidents/${inc._id}`}
                className="block rounded-lg bg-navy-900/90 border border-navy-700 hover:border-amber-400/50 p-3.5 transition-colors"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <StatusBadge value={inc.severity} />
                  <StatusBadge value={inc.status} />
                </div>
                <p className="text-sm font-medium text-white truncate">{inc.title}</p>
                <p className="text-xs text-slate-400 mt-1">
                  {inc.service?.name || 'Service'} •{' '}
                  {inc.assignee ? `Assigned to ${inc.assignee.name}` : 'Unassigned'}
                </p>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search incident title or description..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-navy-800 border border-navy-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-accent-purple"
          />
        </div>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-navy-800 border border-navy-700 text-sm text-slate-200 focus:outline-none focus:border-accent-purple"
        >
          <option value="">All Severities</option>
          <option value="CRITICAL">CRITICAL</option>
          <option value="HIGH">HIGH</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="LOW">LOW</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-navy-800 border border-navy-700 text-sm text-slate-200 focus:outline-none focus:border-accent-purple"
        >
          <option value="">All Statuses</option>
          <option value="OPEN">OPEN</option>
          <option value="INVESTIGATING">INVESTIGATING</option>
          <option value="RESOLVED">RESOLVED</option>
        </select>
      </div>

      {/* Incidents Table */}
      <div className="rounded-xl bg-navy-800/80 border border-navy-700/80 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-400">Loading incidents...</div>
        ) : incidents.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <AlertTriangle className="h-8 w-8 text-slate-500 mx-auto" />
            <p className="text-sm font-medium text-slate-300">No incidents found</p>
            <p className="text-xs text-slate-400">
              All systems look clear, or try adjusting your severity/status filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-950/60 text-xs uppercase text-slate-400 border-b border-navy-700">
                <tr>
                  <th className="px-5 py-3.5">Incident</th>
                  <th className="px-5 py-3.5">Service</th>
                  <th className="px-5 py-3.5">Severity</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Assignee</th>
                  <th className="px-5 py-3.5">Opened</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-700/60">
                {incidents.map((inc) => (
                  <tr key={inc._id} className="hover:bg-navy-700/30 transition-colors">
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/incidents/${inc._id}`}
                        className="font-medium text-white hover:text-accent-blue transition-colors"
                      >
                        {inc.title}
                      </Link>
                      {inc.deployment && (
                        <p className="text-xs text-slate-400 mt-0.5">
                          Linked deployment: {inc.deployment.version}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-slate-200">
                      {inc.service ? (
                        <Link
                          to={`/services/${inc.service._id}`}
                          className="hover:text-accent-blue"
                        >
                          {inc.service.name}
                        </Link>
                      ) : (
                        'Unknown'
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={inc.severity} />
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={inc.status} />
                    </td>
                    <td className="px-5 py-3.5 text-slate-300">
                      {inc.assignee?.name || <span className="text-slate-500">Unassigned</span>}
                    </td>
                    <td className="px-5 py-3.5 text-slate-400 text-xs">
                      {new Date(inc.openedAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Incident Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-xl bg-navy-800 border border-navy-600 shadow-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">Report Incident</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <NotificationBanner
              type="error"
              message={formError}
              onClose={() => setFormError('')}
            />

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">Title</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g. Payment gateway 503 outage"
                  className="w-full px-3 py-2 rounded-lg bg-navy-900 border border-navy-600 text-sm text-white focus:outline-none focus:border-accent-purple"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    Affected Service
                  </label>
                  <select
                    required
                    value={form.service}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, service: e.target.value, deployment: '' }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-navy-900 border border-navy-600 text-sm text-white focus:outline-none focus:border-accent-purple"
                  >
                    {services.map((svc) => (
                      <option key={svc._id} value={svc._id}>
                        {svc.name} ({svc.environment})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">Severity</label>
                  <select
                    value={form.severity}
                    onChange={(e) => setForm((prev) => ({ ...prev, severity: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-navy-900 border border-navy-600 text-sm text-white focus:outline-none focus:border-accent-purple"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="CRITICAL">CRITICAL</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">
                  Related Deployment (optional)
                </label>
                <select
                  value={form.deployment}
                  onChange={(e) => setForm((prev) => ({ ...prev, deployment: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg bg-navy-900 border border-navy-600 text-sm text-white focus:outline-none focus:border-accent-purple"
                >
                  <option value="">None</option>
                  {serviceDeployments.map((dep) => (
                    <option key={dep._id} value={dep._id}>
                      {dep.version} — {dep.outcome} (
                      {new Date(dep.deployedAt).toLocaleDateString()})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">Description</label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Describe symptoms, impact, and observed errors..."
                  className="w-full px-3 py-2 rounded-lg bg-navy-900 border border-navy-600 text-sm text-white focus:outline-none focus:border-accent-purple"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg text-sm bg-navy-700 hover:bg-navy-600 text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg text-sm font-medium bg-gradient-to-r from-accent-purple to-accent-blue text-white disabled:opacity-60"
                >
                  {submitting ? 'Opening...' : 'Create Incident'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
