import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Download, Plus, Rocket, Search, X } from 'lucide-react';
import api, { getApiErrorMessage } from '../../lib/api';
import StatusBadge from '../../components/StatusBadge';
import NotificationBanner from '../../components/NotificationBanner';

const INITIAL_FORM = {
  service: '',
  version: '',
  commitId: '',
  environment: 'production',
  outcome: 'SUCCESS',
  notes: '',
  failureReason: '',
};

const escapeCsvValue = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

export default function DeploymentsPage() {
  const navigate = useNavigate();
  const [deployments, setDeployments] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [serviceFilter, setServiceFilter] = useState('');
  const [environmentFilter, setEnvironmentFilter] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('');

  const [notification, setNotification] = useState({ type: '', message: '' });
  const [failureWarning, setFailureWarning] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchServices = useCallback(async () => {
    try {
      const res = await api.get('/services', { params: { limit: 100 } });
      setServices(res.data?.data || []);
    } catch {
      // Service list errors surface cleanly when opening modal if needed
    }
  }, []);

  const fetchDeployments = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (serviceFilter) params.service = serviceFilter;
      if (environmentFilter) params.environment = environmentFilter;
      if (outcomeFilter) params.outcome = outcomeFilter;

      const res = await api.get('/deployments', { params });
      setDeployments(res.data?.data || []);
    } catch (err) {
      setNotification({
        type: 'error',
        message: getApiErrorMessage(err, 'Failed to load deployments.'),
      });
    } finally {
      setLoading(false);
    }
  }, [search, serviceFilter, environmentFilter, outcomeFilter]);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  useEffect(() => {
    fetchDeployments();
  }, [fetchDeployments]);

  const openModal = () => {
    const firstService = services[0];
    setForm({
      ...INITIAL_FORM,
      service: firstService?._id || '',
      environment: firstService?.environment || 'production',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleServiceChange = (serviceId) => {
    const matched = services.find((svc) => svc._id === serviceId);
    setForm((prev) => ({
      ...prev,
      service: serviceId,
      environment: matched?.environment || prev.environment,
    }));
  };

  const handleExportCsv = () => {
    const rows = [
      ['Version', 'Commit ID', 'Service', 'Environment', 'Outcome', 'Deployed By', 'Timestamp'],
      ...deployments.map((dep) => [
        dep.version,
        dep.commitId,
        dep.service?.name || 'Unknown service',
        dep.environment,
        dep.outcome,
        dep.deployedBy?.name || 'Unknown',
        new Date(dep.deployedAt).toLocaleString(),
      ]),
    ];
    const csv = rows.map((row) => row.map(escapeCsvValue).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'deployments.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (form.outcome === 'FAILED' && !form.failureReason.trim()) {
      setFormError('Please provide a failure reason when recording a failed deployment.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/deployments', form);
      const payload = res.data?.data;
      const recorded = payload?.deployment;

      setModalOpen(false);
      if (payload?.failureWarning) {
        setFailureWarning({
          ...payload.failureWarning,
          deploymentId: recorded?._id,
          version: recorded?.version,
        });
        setNotification({ type: '', message: '' });
      } else {
        setFailureWarning(null);
        setNotification({
          type: 'success',
          message: `Recorded ${recorded?.outcome} deployment (${recorded?.version}). ${payload?.healthTransition?.rule || ''}`,
        });
      }
      fetchDeployments();
      fetchServices();
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Unable to record deployment.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            <Rocket className="h-5 w-5 text-accent-blue" />
            Deployments
          </h2>
          <p className="text-sm text-slate-400">
            Track release history, deployment outcomes, and service health impacts
          </p>
        </div>

        <button
          type="button"
          onClick={openModal}
          disabled={services.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-accent-purple to-accent-blue text-sm font-medium text-white hover:opacity-95 transition-opacity disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          Record Deployment
        </button>
      </div>

      <NotificationBanner
        type={notification.type || 'error'}
        message={notification.message}
        onClose={() => setNotification({ type: '', message: '' })}
      />

      {/* Failed Deployment Warning with Incident Creation CTA */}
      {failureWarning && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/40 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-rose-200">Deployment Failure Warning</p>
              <p className="text-xs text-rose-200/90">{failureWarning.message}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/incidents?create=1&serviceId=${failureWarning.affectedServiceId}&deploymentId=${failureWarning.deploymentId}`
                )
              }
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium transition-colors"
            >
              Create Linked Incident
            </button>
            <button
              type="button"
              onClick={() => setFailureWarning(null)}
              className="p-1.5 text-rose-300 hover:text-white"
              aria-label="Dismiss warning"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search version or commit ID..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-navy-800 border border-navy-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-accent-purple"
          />
        </div>

        <select
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-navy-800 border border-navy-700 text-sm text-slate-200 focus:outline-none focus:border-accent-purple"
        >
          <option value="">All Services</option>
          {services.map((svc) => (
            <option key={svc._id} value={svc._id}>
              {svc.name} ({svc.environment})
            </option>
          ))}
        </select>

        <select
          value={environmentFilter}
          onChange={(e) => setEnvironmentFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-navy-800 border border-navy-700 text-sm text-slate-200 focus:outline-none focus:border-accent-purple"
        >
          <option value="">All Environments</option>
          <option value="development">Development</option>
          <option value="staging">Staging</option>
          <option value="production">Production</option>
        </select>

        <select
          value={outcomeFilter}
          onChange={(e) => setOutcomeFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-navy-800 border border-navy-700 text-sm text-slate-200 focus:outline-none focus:border-accent-purple"
        >
          <option value="">All Outcomes</option>
          <option value="SUCCESS">SUCCESS</option>
          <option value="FAILED">FAILED</option>
          <option value="ROLLED_BACK">ROLLED BACK</option>
        </select>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={loading || deployments.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-navy-700 hover:bg-navy-600 text-sm font-medium text-slate-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      {/* Deployments Table */}
      <div className="rounded-xl bg-navy-800/80 border border-navy-700/80 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-400">Loading deployments...</div>
        ) : deployments.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Rocket className="h-8 w-8 text-slate-500 mx-auto" />
            <p className="text-sm font-medium text-slate-300">No deployments found</p>
            <p className="text-xs text-slate-400">
              {services.length === 0
                ? 'Register at least one active service before recording deployments.'
                : 'Record a deployment or adjust your search filters.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-950/60 text-xs uppercase text-slate-400 border-b border-navy-700">
                <tr>
                  <th className="px-5 py-3.5">Version</th>
                  <th className="px-5 py-3.5">Service</th>
                  <th className="px-5 py-3.5">Environment</th>
                  <th className="px-5 py-3.5">Outcome</th>
                  <th className="px-5 py-3.5">Deployed By</th>
                  <th className="px-5 py-3.5">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-700/60">
                {deployments.map((dep) => (
                  <tr key={dep._id} className="hover:bg-navy-700/30 transition-colors">
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/deployments/${dep._id}`}
                        className="font-medium text-white hover:text-accent-blue transition-colors"
                      >
                        {dep.version}
                      </Link>
                      {dep.commitId && (
                        <p className="text-xs text-slate-400 font-mono">{dep.commitId}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      {dep.service ? (
                        <Link
                          to={`/services/${dep.service._id}`}
                          className="text-slate-200 hover:text-accent-blue"
                        >
                          {dep.service.name}
                        </Link>
                      ) : (
                        <span className="text-slate-400">Unknown service</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={dep.environment} />
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={dep.outcome} />
                    </td>
                    <td className="px-5 py-3.5 text-slate-300">
                      {dep.deployedBy?.name || 'Unknown'}
                    </td>
                    <td className="px-5 py-3.5 text-slate-400 text-xs">
                      {new Date(dep.deployedAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record Deployment Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-xl bg-navy-800 border border-navy-600 shadow-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">Record Deployment</h3>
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
                <label className="block text-xs font-medium text-slate-300">Service</label>
                <select
                  required
                  value={form.service}
                  onChange={(e) => handleServiceChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-navy-900 border border-navy-600 text-sm text-white focus:outline-none focus:border-accent-purple"
                >
                  {services.map((svc) => (
                    <option key={svc._id} value={svc._id}>
                      {svc.name} ({svc.environment} — {svc.healthStatus})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">Version</label>
                  <input
                    type="text"
                    required
                    value={form.version}
                    onChange={(e) => setForm((prev) => ({ ...prev, version: e.target.value }))}
                    placeholder="e.g. v2.4.1"
                    className="w-full px-3 py-2 rounded-lg bg-navy-900 border border-navy-600 text-sm text-white focus:outline-none focus:border-accent-purple"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    Commit ID (optional)
                  </label>
                  <input
                    type="text"
                    value={form.commitId}
                    onChange={(e) => setForm((prev) => ({ ...prev, commitId: e.target.value }))}
                    placeholder="e.g. a8f3c1b"
                    className="w-full px-3 py-2 rounded-lg bg-navy-900 border border-navy-600 text-sm text-white font-mono focus:outline-none focus:border-accent-purple"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">Environment</label>
                  <input
                    type="text"
                    readOnly
                    value={form.environment}
                    className="w-full px-3 py-2 rounded-lg bg-navy-950 border border-navy-700 text-sm text-slate-300 capitalize"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">Outcome</label>
                  <select
                    value={form.outcome}
                    onChange={(e) => setForm((prev) => ({ ...prev, outcome: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-navy-900 border border-navy-600 text-sm text-white focus:outline-none focus:border-accent-purple"
                  >
                    <option value="SUCCESS">SUCCESS</option>
                    <option value="FAILED">FAILED</option>
                    <option value="ROLLED_BACK">ROLLED_BACK</option>
                  </select>
                </div>
              </div>

              {form.outcome === 'FAILED' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-rose-300">
                    Failure Reason (Required)
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={form.failureReason}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, failureReason: e.target.value }))
                    }
                    placeholder="Describe why the deployment failed..."
                    className="w-full px-3 py-2 rounded-lg bg-navy-900 border border-rose-500/50 text-sm text-white focus:outline-none focus:border-rose-400"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">Deployment Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="Optional release notes or rollout context..."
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
                  {submitting ? 'Recording...' : 'Submit Deployment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
