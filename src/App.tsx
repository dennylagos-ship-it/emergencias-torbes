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
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4 sm:py-3">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-0.5 shadow-sm sm:h-10 sm:w-10">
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
                <span className="block text-[10px] text-slate-400 sm:text-[11px]">
                  Red Directa de Respuesta · Táchira
                </span>
              </div>
            </div>
          </div>

          <nav className="grid w-full grid-cols-3 items-center gap-1 rounded-xl bg-slate-900 p-1 ring-1 ring-slate-800 sm:flex sm:w-auto">
            <button
              type="button"
              onClick={() => setMode('ciudadano')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-bold transition sm:px-3 sm:py-1.5 ${
                mode === 'ciudadano'
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0" />
              <span>Ciudadano</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('organismo')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-bold transition sm:px-3 sm:py-1.5 ${
                mode === 'organismo'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Radio className="h-3.5 w-3.5 shrink-0" />
              <span>Organismo</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('supervisor')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-bold transition sm:px-3 sm:py-1.5 ${
                mode === 'supervisor'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5 shrink-0" />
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
