import { useCallback, useEffect, useState } from 'react';
import { Search, Shield, Users } from 'lucide-react';
import api, { getApiErrorMessage } from '../../lib/api';
import { useAuth } from '../../hooks/useAuth';
import NotificationBanner from '../../components/NotificationBanner';
import ConfirmDialog from '../../components/ConfirmDialog';

export default function UserManagementPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [notification, setNotification] = useState({ type: '', message: '' });
  const [pendingChange, setPendingChange] = useState(null);
  const [updating, setUpdating] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (roleFilter) params.role = roleFilter;
      const res = await api.get('/users', { params });
      setUsers(res.data?.data || []);
    } catch (err) {
      setNotification({
        type: 'error',
        message: getApiErrorMessage(err, 'Failed to load users.'),
      });
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const confirmRoleUpdate = async () => {
    if (!pendingChange) return;
    setUpdating(true);
    setNotification({ type: '', message: '' });

    try {
      const res = await api.put(`/users/${pendingChange.user.id}/role`, {
        role: pendingChange.nextRole,
      });
      const updated = res.data?.data?.user;
      setUsers((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setNotification({
        type: 'success',
        message: `Updated ${updated.name}'s role to ${updated.role}.`,
      });
    } catch (err) {
      setNotification({
        type: 'error',
        message: getApiErrorMessage(err, 'Unable to update user role.'),
      });
    } finally {
      setUpdating(false);
      setPendingChange(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white flex items-center gap-2">
            <Users className="h-5 w-5 text-accent-purple" />
            User Management
          </h2>
          <p className="text-sm text-slate-400">
            Manage team member roles across DeployLog (Admin access only)
          </p>
        </div>
      </div>

      <NotificationBanner
        type={notification.type || 'error'}
        message={notification.message}
        onClose={() => setNotification({ type: '', message: '' })}
      />

      {/* Search & Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-navy-800 border border-navy-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-accent-purple"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-navy-800 border border-navy-700 text-sm text-slate-200 focus:outline-none focus:border-accent-purple"
        >
          <option value="">All Roles</option>
          <option value="ADMIN">ADMIN</option>
          <option value="ENGINEER">ENGINEER</option>
        </select>
      </div>

      {/* Users Table */}
      <div className="rounded-xl bg-navy-800/80 border border-navy-700/80 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-400">Loading users...</div>
        ) : users.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            No users match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-950/60 text-xs uppercase text-slate-400 border-b border-navy-700">
                <tr>
                  <th className="px-5 py-3.5">Name</th>
                  <th className="px-5 py-3.5">Email</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">Joined</th>
                  <th className="px-5 py-3.5 text-right">Change Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-700/60">
                {users.map((member) => {
                  const isSelf = member.id === currentUser?.id;
                  const nextRole = member.role === 'ADMIN' ? 'ENGINEER' : 'ADMIN';

                  return (
                    <tr key={member.id} className="hover:bg-navy-700/30 transition-colors">
                      <td className="px-5 py-3.5 font-medium text-white">
                        {member.name}
                        {isSelf && (
                          <span className="ml-2 text-[11px] px-2 py-0.5 rounded bg-navy-700 text-slate-300">
                            You
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-slate-300">{member.email}</td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            member.role === 'ADMIN'
                              ? 'bg-accent-purple/20 text-purple-200 border border-accent-purple/40'
                              : 'bg-accent-blue/20 text-blue-200 border border-accent-blue/40'
                          }`}
                        >
                          <Shield className="h-3 w-3" />
                          {member.role}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-400">
                        {new Date(member.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => setPendingChange({ user: member, nextRole })}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-navy-700 hover:bg-navy-600 text-slate-200 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Make {nextRole}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingChange)}
        title="Confirm Role Update"
        variant="primary"
        confirmLabel={`Set Role to ${pendingChange?.nextRole || ''}`}
        loading={updating}
        message={
          pendingChange
            ? `Change ${pendingChange.user.name}'s role from ${pendingChange.user.role} to ${pendingChange.nextRole}?`
            : ''
        }
        onCancel={() => setPendingChange(null)}
        onConfirm={confirmRoleUpdate}
      />
    </div>
  );
}
