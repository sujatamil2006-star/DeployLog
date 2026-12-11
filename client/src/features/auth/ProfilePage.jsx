import { Mail, Shield, UserCheck } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

export default function ProfilePage() {
  const { user } = useAuth();

  if (!user) return null;

  const capabilities =
    user.role === 'ADMIN'
      ? [
          'Manage team user accounts and roles',
          'Add, edit, and deactivate services',
          'View all deployments and analytics',
          'Manage, assign, and resolve incidents',
        ]
      : [
          'View active services and health statuses',
          'Record software deployments and outcomes',
          'Create incidents and link failed deployments',
          'Add chronological investigation timeline notes',
        ];

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-white">User Profile</h2>
        <p className="text-sm text-slate-400">Your authenticated identity and workspace permissions</p>
      </div>

      <div className="rounded-xl bg-navy-800/80 border border-navy-700/80 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-accent-purple to-accent-blue flex items-center justify-center text-lg font-semibold text-white">
              {user.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">{user.name}</h3>
              <p className="text-sm text-slate-400 flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" />
                {user.email}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${
              user.role === 'ADMIN'
                ? 'bg-accent-purple/20 text-purple-200 border-accent-purple/40'
                : 'bg-accent-blue/20 text-blue-200 border-accent-blue/40'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            {user.role}
          </span>
        </div>

        <div className="border-t border-navy-700 pt-4">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
            Role Permissions
          </h4>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {capabilities.map((item) => (
              <li key={item} className="flex items-center gap-2 text-sm text-slate-300">
                <UserCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
