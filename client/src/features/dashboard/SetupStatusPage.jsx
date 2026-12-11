import { useOutletContext } from 'react-router-dom';
import { CheckCircle2, Layers, Server } from 'lucide-react';

export default function SetupStatusPage({ title = 'DeployLog Workspace' }) {
  const { apiStatus } = useOutletContext();

  return (
    <div className="max-w-4xl space-y-6">
      <div className="rounded-xl bg-navy-800/80 border border-navy-700/80 p-6">
        <div className="flex items-center gap-3 mb-2">
          <Layers className="h-5 w-5 text-accent-purple" />
          <h2 className="text-xl font-semibold text-white">{title}</h2>
        </div>
        <p className="text-sm text-slate-300">
          Phase 1 application shell is initialized with React, Vite, Tailwind CSS, React Router,
          Axios, and Express.js. Feature modules will be added incrementally in upcoming phases.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl bg-navy-800/60 border border-navy-700/70 p-5">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-200 mb-1">
            <CheckCircle2 className="h-4 w-4 text-accent-blue" />
            Frontend Architecture
          </div>
          <p className="text-xs text-slate-400">
            Feature-based structure under <code className="text-slate-200">src/features/</code>
          </p>
        </div>

        <div className="rounded-xl bg-navy-800/60 border border-navy-700/70 p-5">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-200 mb-1">
            <Server className="h-4 w-4 text-accent-purple" />
            Backend API Connectivity
          </div>
          <p className="text-xs text-slate-400">
            Status: <span className="text-slate-200 font-medium">{apiStatus.message}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
