import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export default function ProtectedRoute({ children, allowedRoles = null }) {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-navy-900 flex items-center justify-center">
        <div className="flex items-center gap-3 text-slate-300 text-sm">
          <div className="h-5 w-5 rounded-full border-2 border-accent-purple border-t-transparent animate-spin" />
          Verifying session...
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return (
      <div className="max-w-lg mx-auto mt-12 rounded-xl bg-navy-800 border border-rose-500/40 p-6 text-center space-y-3">
        <ShieldAlert className="h-10 w-10 text-rose-400 mx-auto" />
        <h2 className="text-lg font-semibold text-white">Access Restricted</h2>
        <p className="text-sm text-slate-300">
          Your account role (<span className="font-medium text-white">{user?.role}</span>) does not
          have permission to view this page.
        </p>
      </div>
    );
  }

  return children;
}
