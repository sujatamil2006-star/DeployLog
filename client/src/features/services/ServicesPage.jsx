import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, PowerOff, Search, Server, X } from 'lucide-react';
import api, { getApiErrorMessage } from '../../lib/api';
import { useAuth } from '../../hooks/useAuth';
import StatusBadge from '../../components/StatusBadge';
import NotificationBanner from '../../components/NotificationBanner';
import ConfirmDialog from '../../components/ConfirmDialog';

const EMPTY_FORM = {
  name: '',
  description: '',
  environment: 'production',
  healthStatus: 'healthy',
  ownerTeam: '',
};

export default function ServicesPage() {
  const { isAdmin } = useAuth();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [environment, setEnvironment] = useState('');
  const [healthStatus, setHealthStatus] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);

  const [notification, setNotification] = useState({ type: '', message: '' });
  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [deactivating, setDeactivating] = useState(false);

  const fetchServices = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (environment) params.environment = environment;
      if (healthStatus) params.healthStatus = healthStatus;
      if (includeInactive) params.includeInactive = 'true';

      const res = await api.get('/services', { params });
      setServices(res.data?.data || []);
    } catch (err) {
      setNotification({
        type: 'error',
        message: getApiErrorMessage(err, 'Failed to load services.'),
      });
    } finally {
      setLoading(false);
    }
  }, [search, environment, healthStatus, includeInactive]);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  const openCreateModal = () => {
    setEditingService(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (svc) => {
    setEditingService(svc);
    setForm({
      name: svc.name,
      description: svc.description || '',
      environment: svc.environment,
      healthStatus: svc.healthStatus,
      ownerTeam: svc.ownerTeam,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);

    try {
      if (editingService) {
        await api.put(`/services/${editingService._id}`, form);
        setNotification({
          type: 'success',
          message: `Updated service "${form.name}".`,
        });
      } else {
        await api.post('/services', form);
        setNotification({
          type: 'success',
          message: `Created service "${form.name}" in ${form.environment}.`,
        });
      }
      setModalOpen(false);
      fetchServices();
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Unable to save service.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async () => {
    if (!deactivateTarget) return;
    setDeactivating(true);
    try {
      await api.delete(`/services/${deactivateTarget._id}`);
      setNotification({
        type: 'success',
        message: `Deactivated service "${deactivateTarget.name}".`,
      });
      setDeactivateTarget(null);
      fetchServices();
    } catch (err) {
      setNotification({
        type: 'error',
        message: getApiErrorMessage(err, 'Unable to deactivate service.'),
      });
      setDeactivateTarget(null);
    } finally {
      setDeactivating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            <Server className="h-5 w-5 text-accent-purple" />
            Services Registry
          </h2>
          <p className="text-sm text-slate-400">
            Monitor registered microservices, environments, and operational health
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-accent-purple to-accent-blue text-sm font-medium text-white hover:opacity-95 transition-opacity"
          >
            <Plus className="h-4 w-4" />
            Add Service
          </button>
        )}
      </div>

      <NotificationBanner
        type={notification.type || 'error'}
        message={notification.message}
        onClose={() => setNotification({ type: '', message: '' })}
      />

      {/* Search and Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search service name, team, or description..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-navy-800 border border-navy-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-accent-purple"
          />
        </div>

        <select
          value={environment}
          onChange={(e) => setEnvironment(e.target.value)}
          className="px-3 py-2 rounded-lg bg-navy-800 border border-navy-700 text-sm text-slate-200 focus:outline-none focus:border-accent-purple"
        >
          <option value="">All Environments</option>
          <option value="development">Development</option>
          <option value="staging">Staging</option>
          <option value="production">Production</option>
        </select>

        <select
          value={healthStatus}
          onChange={(e) => setHealthStatus(e.target.value)}
          className="px-3 py-2 rounded-lg bg-navy-800 border border-navy-700 text-sm text-slate-200 focus:outline-none focus:border-accent-purple"
        >
          <option value="">All Health Statuses</option>
          <option value="healthy">Healthy</option>
          <option value="warning">Warning</option>
          <option value="critical">Critical</option>
        </select>

        {isAdmin && (
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 px-3 py-2 rounded-lg bg-navy-800 border border-navy-700 cursor-pointer">
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(e) => setIncludeInactive(e.target.checked)}
              className="accent-purple-500"
            />
            Show deactivated
          </label>
        )}
      </div>

      {/* Services Table */}
      <div className="rounded-xl bg-navy-800/80 border border-navy-700/80 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-400">Loading services...</div>
        ) : services.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Server className="h-8 w-8 text-slate-500 mx-auto" />
            <p className="text-sm font-medium text-slate-300">No services found</p>
            <p className="text-xs text-slate-400">
              {isAdmin
                ? 'Register a new service or adjust your search filters.'
                : 'No active services match the selected filters.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-950/60 text-xs uppercase text-slate-400 border-b border-navy-700">
                <tr>
                  <th className="px-5 py-3.5">Service</th>
                  <th className="px-5 py-3.5">Environment</th>
                  <th className="px-5 py-3.5">Health</th>
                  <th className="px-5 py-3.5">Owner / Team</th>
                  <th className="px-5 py-3.5">Updated</th>
                  {isAdmin && <th className="px-5 py-3.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-700/60">
                {services.map((svc) => (
                  <tr key={svc._id} className="hover:bg-navy-700/30 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/services/${svc._id}`}
                          className="font-medium text-white hover:text-accent-blue transition-colors"
                        >
                          {svc.name}
                        </Link>
                        {!svc.isActive && <StatusBadge value="inactive" label="Deactivated" />}
                      </div>
                      {svc.description && (
                        <p className="text-xs text-slate-400 truncate max-w-xs mt-0.5">
                          {svc.description}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={svc.environment} />
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={svc.healthStatus} />
                    </td>
                    <td className="px-5 py-3.5 text-slate-300">{svc.ownerTeam}</td>
                    <td className="px-5 py-3.5 text-slate-400 text-xs">
                      {new Date(svc.updatedAt).toLocaleString()}
                    </td>
                    {isAdmin && (
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(svc)}
                            className="p-1.5 rounded-lg bg-navy-700 hover:bg-navy-600 text-slate-200 transition-colors"
                            title="Edit service"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {svc.isActive && (
                            <button
                              type="button"
                              onClick={() => setDeactivateTarget(svc)}
                              className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 transition-colors"
                              title="Deactivate service"
                            >
                              <PowerOff className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-xl bg-navy-800 border border-navy-600 shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">
                {editingService ? 'Edit Service' : 'Register New Service'}
              </h3>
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

            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">Service Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Auth API"
                  className="w-full px-3 py-2 rounded-lg bg-navy-900 border border-navy-600 text-sm text-white focus:outline-none focus:border-accent-purple"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">Environment</label>
                  <select
                    value={form.environment}
                    onChange={(e) => setForm((prev) => ({ ...prev, environment: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-navy-900 border border-navy-600 text-sm text-white focus:outline-none focus:border-accent-purple"
                  >
                    <option value="development">Development</option>
                    <option value="staging">Staging</option>
                    <option value="production">Production</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-300">Health Status</label>
                  <select
                    value={form.healthStatus}
                    onChange={(e) => setForm((prev) => ({ ...prev, healthStatus: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-navy-900 border border-navy-600 text-sm text-white focus:outline-none focus:border-accent-purple"
                  >
                    <option value="healthy">Healthy</option>
                    <option value="warning">Warning</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">Owner / Team</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={form.ownerTeam}
                  onChange={(e) => setForm((prev) => ({ ...prev, ownerTeam: e.target.value }))}
                  placeholder="e.g. Platform Core"
                  className="w-full px-3 py-2 rounded-lg bg-navy-900 border border-navy-600 text-sm text-white focus:outline-none focus:border-accent-purple"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Short summary of what this service does..."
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
                  disabled={saving}
                  className="px-4 py-2 rounded-lg text-sm font-medium bg-gradient-to-r from-accent-purple to-accent-blue text-white disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingService ? 'Save Changes' : 'Create Service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        title="Deactivate Service"
        confirmLabel="Deactivate"
        loading={deactivating}
        message={
          deactivateTarget
            ? `Deactivate "${deactivateTarget.name}" (${deactivateTarget.environment})? Historical deployments and incidents will be preserved.`
            : ''
        }
        onCancel={() => setDeactivateTarget(null)}
        onConfirm={handleDeactivate}
      />
    </div>
  );
}
