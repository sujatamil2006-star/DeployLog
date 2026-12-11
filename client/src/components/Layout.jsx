import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  LayoutDashboard,
  LogOut,
  Menu,
  Rocket,
  Server,
  User,
  Users,
  X,
} from 'lucide-react';
import api from '../lib/api';
import { useAuth } from '../hooks/useAuth';

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [apiStatus, setApiStatus] = useState({ state: 'checking', message: 'Checking API...' });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/services', label: 'Services', icon: Server },
    { to: '/deployments', label: 'Deployments', icon: Rocket },
    { to: '/incidents', label: 'Incidents', icon: AlertTriangle },
    ...(isAdmin ? [{ to: '/users', label: 'Users', icon: Users }] : []),
    { to: '/profile', label: 'Profile', icon: User },
  ];

  useEffect(() => {
    let active = true;

    api
      .get('/health')
      .then((res) => {
        if (active) {
          setApiStatus({
            state: 'online',
            message: res.data?.message || 'API connected',
          });
        }
      })
      .catch(() => {
        if (active) {
          setApiStatus({
            state: 'offline',
            message: 'API unreachable',
          });
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const renderNavLinks = (onSelect = null) =>
    navItems.map(({ to, label, icon: Icon }) => (
      <NavLink
        key={to}
        to={to}
        end={to === '/'}
        onClick={() => onSelect && onSelect()}
        className={({ isActive }) =>
          `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
            isActive
              ? 'bg-accent-purple/20 text-white border border-accent-purple/40'
              : 'text-slate-400 hover:text-slate-100 hover:bg-navy-800'
          }`
        }
      >
        <Icon className="h-4 w-4 text-accent-blue" />
        {label}
      </NavLink>
    ));

  return (
    <div className="min-h-screen bg-navy-900 text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="w-64 bg-navy-950 border-r border-navy-700/60 hidden md:flex flex-col shrink-0">
        <div className="h-16 px-6 flex items-center gap-3 border-b border-navy-700/60">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-accent-purple to-accent-blue flex items-center justify-center shadow-lg shadow-purple-900/30">
            <Activity className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="font-semibold text-base tracking-tight text-white">DeployLog</span>
            <p className="text-[11px] text-slate-400">Ops &amp; Incident Hub</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">{renderNavLinks()}</nav>

        <div className="p-4 border-t border-navy-700/60 space-y-3">
          {user && (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-white truncate">{user.name}</p>
                <p className="text-[11px] text-slate-400">{user.role}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-navy-800 transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 bg-navy-950 border-r border-navy-700 flex flex-col z-50">
            <div className="h-16 px-5 flex items-center justify-between border-b border-navy-700/60">
              <span className="font-semibold text-base text-white">DeployLog</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {renderNavLinks(() => setMobileMenuOpen(false))}
            </nav>
            <div className="p-4 border-t border-navy-700/60">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-navy-800 text-sm text-rose-300"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-navy-950/70 backdrop-blur border-b border-navy-700/60 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-lg text-slate-300 hover:bg-navy-800"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-sm font-medium text-slate-300 truncate">
              Deployment &amp; Incident Management Platform
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 text-xs px-3 py-1.5 rounded-full bg-navy-800 border border-navy-700">
              <span
                className={`h-2 w-2 rounded-full ${
                  apiStatus.state === 'online'
                    ? 'bg-emerald-400'
                    : apiStatus.state === 'offline'
                    ? 'bg-rose-400'
                    : 'bg-amber-400 animate-pulse'
                }`}
              />
              <span className="text-slate-300">{apiStatus.message}</span>
            </div>

            {user && (
              <span className="text-xs px-2.5 py-1 rounded-md bg-accent-purple/15 border border-accent-purple/30 text-purple-200 font-medium">
                {user.role}
              </span>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <Outlet context={{ apiStatus }} />
        </main>
      </div>
    </div>
  );
}
