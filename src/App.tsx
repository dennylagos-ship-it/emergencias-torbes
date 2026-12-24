import React, { useEffect, useState } from 'react';
import { BarChart3, Radio, ShieldAlert, Smartphone } from 'lucide-react';
import { CitizenView } from './components/CitizenView';
import { AgencyDashboard } from './components/AgencyDashboard';
import { SupervisorDashboard } from './components/SupervisorDashboard';
import { SituationRoomMap } from './components/SituationRoomMap';

type AppMode = 'ciudadano' | 'organismo' | 'supervisor' | 'sala-situacional';

function getModeFromHash(): AppMode {
  const base = window.location.hash.replace('#', '').split('?')[0];
  if (base === 'organismo' || base === 'supervisor' || base === 'sala-situacional') {
    return base;
  }
  return 'ciudadano';
}

export function App() {
  const [mode, setMode] = useState<AppMode>(getModeFromHash);

  useEffect(() => {
    const onHashChange = () => setMode(getModeFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const currentBase = window.location.hash.replace('#', '').split('?')[0];
    if (currentBase !== mode) {
      window.location.hash = mode;
    }
  }, [mode]);

  if (mode === 'sala-situacional') {
    return <SituationRoomMap />;
  }

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Global Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950 text-white shadow-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-white p-0.5 shadow-sm">
              <img
                src={`${import.meta.env.BASE_URL}logos/emergencias_torbes_icon.png`}
                alt="Emergencias Torbes"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <span className="block text-sm font-extrabold tracking-tight sm:text-base">
                Emergencias Torbes
              </span>
              <span className="hidden text-[11px] text-slate-400 sm:block">
                Red Directa de Respuesta · Táchira
              </span>
            </div>
          </div>

          <nav className="flex items-center rounded-xl bg-slate-900 p-1 ring-1 ring-slate-800">
            <button
              type="button"
              onClick={() => setMode('ciudadano')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition sm:px-3 ${
                mode === 'ciudadano'
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Ciudadano</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('organismo')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition sm:px-3 ${
                mode === 'organismo'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              <span>Organismo</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('supervisor')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition sm:px-3 ${
                mode === 'supervisor'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Supervisor</span>
            </button>
          </nav>
        </div>
      </header>

      <main>
        {mode === 'ciudadano' && <CitizenView />}
        {mode === 'organismo' && <AgencyDashboard />}
        {mode === 'supervisor' && <SupervisorDashboard />}
      </main>
    </div>
  );
}

export default App;
