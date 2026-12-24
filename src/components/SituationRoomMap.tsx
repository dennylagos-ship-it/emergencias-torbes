import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  Clock,
  ExternalLink,
  Maximize2,
  Minimize2,
  Navigation,
  PanelRightClose,
  PanelRightOpen,
  Radio,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  AGENCIES,
  AGENCY_LIST,
  PRIORITY_META,
  STATUS_META,
} from '../data/torbes';
import { fetchAgencyEmergencies, fetchSupervisorMetrics, getSocket } from '../services/api';
import type { AgencyId, EmergencyReport } from '../types';
import { MapView } from './MapView';

function playRoomAlertTone() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(784, ctx.currentTime);
    osc.frequency.setValueAtTime(1046, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  } catch {}
}

function getInitialAgencyFilter(): 'all' | AgencyId {
  const hash = window.location.hash;
  const qIndex = hash.indexOf('?');
  if (qIndex === -1) return 'all';
  const params = new URLSearchParams(hash.slice(qIndex + 1));
  const ag = params.get('agency') as AgencyId | null;
  return ag && AGENCIES[ag] ? ag : 'all';
}

export const SituationRoomMap: React.FC = () => {
  const [agencyFilter, setAgencyFilter] = useState<'all' | AgencyId>(getInitialAgencyFilter);
  const [onlyActive, setOnlyActive] = useState(true);
  const [reports, setReports] = useState<EmergencyReport[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showSidebar, setShowSidebar] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [nowStr, setNowStr] = useState(() =>
    new Date().toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );
  const [alertBanner, setAlertBanner] = useState<string | null>(null);

  // Live clock
  useEffect(() => {
    const t = window.setInterval(() => {
      setNowStr(
        new Date().toLocaleTimeString('es-VE', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Load initial data + subscribe to realtime
  useEffect(() => {
    const load = async () => {
      try {
        if (agencyFilter === 'all') {
          const summary = await fetchSupervisorMetrics();
          setReports(summary.reports);
        } else {
          const list = await fetchAgencyEmergencies(agencyFilter);
          setReports(list);
        }
      } catch (err) {
        console.error(err);
      }
    };
    load();

    const socket = getSocket();
    if (agencyFilter === 'all') {
      socket.emit('join:supervisor');
    } else {
      socket.emit('join:agency', agencyFilter);
    }

    const handleNew = (rep: EmergencyReport) => {
      if (agencyFilter !== 'all' && !rep.agencies.includes(agencyFilter)) return;
      setReports((prev) => {
        const exists = prev.some((r) => r.id === rep.id);
        return exists ? prev.map((r) => (r.id === rep.id ? rep : r)) : [rep, ...prev];
      });
      setSelectedId(rep.id);
      setAlertBanner(
        `🚨 NUEVA ALERTA ${rep.code} · ${AGENCIES[rep.primaryAgency]?.shortName} · ${rep.category} (${rep.sector})`
      );
      if (soundEnabled) playRoomAlertTone();
      window.setTimeout(() => setAlertBanner(null), 8000);
    };

    const handleUpdated = (rep: EmergencyReport) => {
      if (agencyFilter !== 'all' && !rep.agencies.includes(agencyFilter)) return;
      setReports((prev) => {
        const exists = prev.some((r) => r.id === rep.id);
        return exists ? prev.map((r) => (r.id === rep.id ? rep : r)) : [rep, ...prev];
      });
    };

    socket.on('emergency:new', handleNew);
    socket.on('emergency:updated', handleUpdated);

    return () => {
      if (agencyFilter === 'all') {
        socket.emit('leave:supervisor');
      } else {
        socket.emit('leave:agency', agencyFilter);
      }
      socket.off('emergency:new', handleNew);
      socket.off('emergency:updated', handleUpdated);
    };
  }, [agencyFilter, soundEnabled]);

  const visibleReports = useMemo(() => {
    return reports.filter((r) => {
      const st = agencyFilter === 'all' ? r.status : r.agencyStatuses[agencyFilter] || r.status;
      if (onlyActive) return st !== 'atendida' && st !== 'falsa_alarma';
      return true;
    });
  }, [reports, onlyActive, agencyFilter]);

  const selectedReport = useMemo(
    () => visibleReports.find((r) => r.id === selectedId) || null,
    [visibleReports, selectedId]
  );

  const stats = useMemo(() => {
    let nuevas = 0;
    let enCamino = 0;
    let activas = 0;
    for (const r of reports) {
      const st = agencyFilter === 'all' ? r.status : r.agencyStatuses[agencyFilter] || r.status;
      if (st === 'nueva') nuevas++;
      if (st === 'en_camino') enCamino++;
      if (st !== 'atendida' && st !== 'falsa_alarma') activas++;
    }
    return { nuevas, enCamino, activas, total: reports.length };
  }, [reports, agencyFilter]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-white">
      {/* Top Situation Room HUD Bar */}
      <header className="z-30 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/95 px-4 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-white p-0.5 shadow-sm">
            <img
              src={`${import.meta.env.BASE_URL}logos/emergencias_torbes_icon.png`}
              alt="Emergencias Torbes"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-extrabold tracking-wide uppercase sm:text-base">
                Sala Situacional · Municipio Torbes
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400 ring-1 ring-emerald-500/30">
                <Radio className="h-3 w-3 animate-pulse" />
                EN VIVO
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              {agencyFilter === 'all'
                ? 'Monitoreo integrado de los 4 organismos'
                : `Monitoreo directo: ${AGENCIES[agencyFilter].name}`}
            </p>
          </div>
        </div>

        {/* Live Counters */}
        <div className="hidden items-center gap-3 md:flex">
          <div className="flex items-center gap-1.5 rounded-xl bg-red-500/15 px-3 py-1.5 text-xs font-bold text-red-300 ring-1 ring-red-500/30">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
            Nuevas: {stats.nuevas}
          </div>
          <div className="flex items-center gap-1.5 rounded-xl bg-blue-500/15 px-3 py-1.5 text-xs font-bold text-blue-300 ring-1 ring-blue-500/30">
            En camino: {stats.enCamino}
          </div>
          <div className="flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200">
            Activas: {stats.activas}
          </div>
          <div className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 font-mono text-xs font-bold text-amber-400 ring-1 ring-slate-800">
            <Clock className="h-3.5 w-3.5" />
            {nowStr}
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={agencyFilter}
            onChange={(e) => setAgencyFilter(e.target.value as 'all' | AgencyId)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-slate-200 outline-none"
          >
            <option value="all">Todos los organismos</option>
            {AGENCY_LIST.map((ag) => (
              <option key={ag.id} value={ag.id}>
                {ag.shortName}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyActive((v) => !v)}
            className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
              onlyActive
                ? 'border-red-500/50 bg-red-600/20 text-red-200'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            {onlyActive ? 'Solo activas' : 'Todas'}
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            title="Activar o silenciar alerta sonora"
            className="rounded-xl border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:bg-slate-800"
          >
            {soundEnabled ? (
              <Bell className="h-4 w-4 text-emerald-400" />
            ) : (
              <BellOff className="h-4 w-4 text-slate-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowSidebar((s) => !s)}
            title="Mostrar u ocultar panel lateral"
            className="rounded-xl border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:bg-slate-800"
          >
            {showSidebar ? (
              <PanelRightClose className="h-4 w-4" />
            ) : (
              <PanelRightOpen className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            title="Pantalla completa (TV / Monitor)"
            className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">{isFullscreen ? 'Salir' : 'Pantalla Completa'}</span>
          </button>
        </div>
      </header>

      {/* Incoming Alert Floating Banner */}
      {alertBanner && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-50 -translate-x-1/2 animate-bounce rounded-2xl border border-red-400 bg-red-600/95 px-5 py-3 text-xs font-extrabold text-white shadow-2xl sm:text-sm">
          {alertBanner}
        </div>
      )}

      {/* Fullscreen Map + Optional Collapsible Side Feed */}
      <div className="relative flex flex-1 overflow-hidden">
        <div className="relative flex-1">
          <MapView
            mode="dispatch"
            reports={visibleReports}
            selectedId={selectedId}
            onSelect={(r) => setSelectedId(r.id)}
            heightClass="h-full rounded-none border-0"
          />

          {/* Floating Selected Incident Detail Overlay */}
          {selectedReport && (
            <div className="absolute bottom-4 left-4 z-20 w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-700 bg-slate-950/92 p-4 text-white shadow-2xl backdrop-blur-md">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white p-1">
                    <img
                      src={AGENCIES[selectedReport.primaryAgency].logoUrl}
                      alt={AGENCIES[selectedReport.primaryAgency].name}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-extrabold text-amber-400">
                        {selectedReport.code}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          PRIORITY_META[selectedReport.priority].color
                        }`}
                      >
                        {selectedReport.priority}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold leading-tight">{selectedReport.category}</h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="text-xs text-slate-300">
                <strong>{selectedReport.sector}</strong>
                {selectedReport.addressReference ? ` — ${selectedReport.addressReference}` : ''}
              </p>
              {selectedReport.description && (
                <p className="mt-1.5 line-clamp-2 text-xs text-slate-400">
                  {selectedReport.description}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2.5">
                <div className="flex flex-wrap gap-1">
                  {selectedReport.agencies.map((aId) => (
                    <span
                      key={aId}
                      className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-200"
                    >
                      {AGENCIES[aId].shortName}:{' '}
                      {STATUS_META[selectedReport.agencyStatuses[aId] || selectedReport.status].label}
                    </span>
                  ))}
                </div>
                <a
                  href={`https://www.google.com/maps?q=${selectedReport.lat},${selectedReport.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-500"
                >
                  <Navigation className="h-3 w-3" />
                  Maps
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Collapsible Live Feed Sidebar (drawer overlay on mobile/tablet, side panel on desktop) */}
        {showSidebar && (
          <>
            <div
              onClick={() => setShowSidebar(false)}
              className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-[1px] lg:hidden"
            />
            <aside className="fixed inset-y-0 right-0 z-40 flex w-[86vw] max-w-sm shrink-0 flex-col border-l border-slate-800 bg-slate-950/98 shadow-2xl lg:static lg:z-20 lg:w-96 lg:shadow-none">
              <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                    Incidentes en Pantalla ({visibleReports.length})
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Toca una alerta para centrar el mapa
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSidebar(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
              {visibleReports.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
                  Sin alertas activas en este momento. El mapa se actualizará automáticamente al entrar una emergencia.
                </div>
              ) : (
                visibleReports.map((rep) => {
                  const st =
                    agencyFilter === 'all'
                      ? rep.status
                      : rep.agencyStatuses[agencyFilter] || rep.status;
                  const isSel = selectedId === rep.id;
                  return (
                    <button
                      key={rep.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(rep.id);
                        if (window.innerWidth < 1024) setShowSidebar(false);
                      }}
                      className={`w-full rounded-2xl border p-3 text-left transition ${
                        isSel
                          ? 'border-amber-400 bg-slate-800/90 shadow-lg'
                          : 'border-slate-800 bg-slate-900/90 hover:border-slate-700'
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <img
                            src={AGENCIES[rep.primaryAgency].logoUrl}
                            alt={AGENCIES[rep.primaryAgency].shortName}
                            className="h-6 w-6 rounded-md bg-white object-contain p-0.5"
                          />
                          <span className="text-xs font-extrabold text-slate-200">{rep.code}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                              PRIORITY_META[rep.priority].color
                            }`}
                          >
                            {rep.priority}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {new Date(rep.createdAt).toLocaleTimeString('es-VE', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <p className="text-xs font-bold text-white">{rep.category}</p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">{rep.sector}</p>

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${STATUS_META[st].color}`}
                        >
                          {STATUS_META[st].label}
                        </span>
                        <span className="truncate text-[10px] font-semibold text-slate-400">
                          {rep.agencies.map((a) => AGENCIES[a].shortName).join(' + ')}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>
          </>
        )}
      </div>
    </div>
  );
};
