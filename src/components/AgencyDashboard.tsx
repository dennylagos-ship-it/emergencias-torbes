import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  Bell,
  BellOff,
  CheckCircle2,
  ExternalLink,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  PlusCircle,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Siren,
  Truck,
  User,
} from 'lucide-react';
import {
  AGENCIES,
  AGENCY_LIST,
  PRIORITY_META,
  STATUS_META,
} from '../data/torbes';
import {
  fetchAgencyEmergencies,
  getSocket,
  requestAgencySupport,
  updateEmergencyStatus,
} from '../services/api';
import type { AgencyId, EmergencyReport, EmergencyStatus } from '../types';
import { MapView } from './MapView';

const AGENCY_ICONS: Record<AgencyId, React.ReactNode> = {
  proteccion_civil: <ShieldAlert className="h-5 w-5" />,
  policia_municipal: <Shield className="h-5 w-5" />,
  policia_estadal: <ShieldCheck className="h-5 w-5" />,
  policia_nacional: <Siren className="h-5 w-5" />,
};

function playAlertTone() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(660, ctx.currentTime + 0.14);
    osc.frequency.setValueAtTime(990, ctx.currentTime + 0.28);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.55);
  } catch {}
}

export const AgencyDashboard: React.FC = () => {
  const [activeAgency, setActiveAgency] = useState<AgencyId | null>(() => {
    const saved = sessionStorage.getItem('torbes_agency_session') as AgencyId | null;
    return saved && AGENCIES[saved] ? saved : null;
  });
  const [selectedLoginAgency, setSelectedLoginAgency] = useState<AgencyId>('proteccion_civil');
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [reports, setReports] = useState<EmergencyReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'activas' | 'todas' | 'cerradas'>('activas');
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [unitInput, setUnitInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [observationsInput, setObservationsInput] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [liveToast, setLiveToast] = useState<string | null>(null);

  const agencyConfig = activeAgency ? AGENCIES[activeAgency] : null;

  const loadReports = async (agencyId: AgencyId) => {
    setLoading(true);
    try {
      const data = await fetchAgencyEmergencies(agencyId);
      setReports(data);
      if (data.length > 0 && !selectedId) {
        setSelectedId(data[0].id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!activeAgency) return;
    loadReports(activeAgency);

    const socket = getSocket();
    socket.emit('join:agency', activeAgency);

    const handleNew = (report: EmergencyReport) => {
      if (!report.agencies.includes(activeAgency)) return;
      setReports((prev) => {
        const exists = prev.some((r) => r.id === report.id);
        return exists ? prev.map((r) => (r.id === report.id ? report : r)) : [report, ...prev];
      });
      setSelectedId(report.id);
      setLiveToast(`🚨 Nueva alerta ${report.code}: ${report.category} (${report.sector})`);
      if (soundEnabled) playAlertTone();
      window.setTimeout(() => setLiveToast(null), 6000);
    };

    const handleUpdated = (report: EmergencyReport) => {
      if (!report.agencies.includes(activeAgency)) return;
      setReports((prev) => {
        const exists = prev.some((r) => r.id === report.id);
        return exists ? prev.map((r) => (r.id === report.id ? report : r)) : [report, ...prev];
      });
    };

    socket.on('emergency:new', handleNew);
    socket.on('emergency:updated', handleUpdated);

    return () => {
      socket.emit('leave:agency', activeAgency);
      socket.off('emergency:new', handleNew);
      socket.off('emergency:updated', handleUpdated);
    };
  }, [activeAgency, soundEnabled]);

  const selectedReport = useMemo(
    () => reports.find((r) => r.id === selectedId) || reports[0] || null,
    [reports, selectedId]
  );

  useEffect(() => {
    if (selectedReport && activeAgency) {
      const existingUnit = selectedReport.assignedUnits[activeAgency];
      setUnitInput(existingUnit || `${AGENCIES[activeAgency].defaultUnitPrefix}01`);
      setNoteInput('');
      setObservationsInput(selectedReport.agencyObservations?.[activeAgency] || '');
    }
  }, [selectedReport?.id, activeAgency]);

  const filteredReports = useMemo(() => {
    if (!activeAgency) return [];
    return reports.filter((r) => {
      const st = r.agencyStatuses[activeAgency] || r.status;
      if (filter === 'activas') return st !== 'atendida' && st !== 'falsa_alarma';
      if (filter === 'cerradas') return st === 'atendida' || st === 'falsa_alarma';
      return true;
    });
  }, [reports, filter, activeAgency]);

  const stats = useMemo(() => {
    if (!activeAgency) return { nuevas: 0, enCurso: 0, atendidas: 0, total: 0 };
    let nuevas = 0;
    let enCurso = 0;
    let atendidas = 0;
    for (const r of reports) {
      const st = r.agencyStatuses[activeAgency] || r.status;
      if (st === 'nueva') nuevas++;
      else if (st === 'recibida' || st === 'en_camino' || st === 'en_sitio') enCurso++;
      else if (st === 'atendida') atendidas++;
    }
    return { nuevas, enCurso, atendidas, total: reports.length };
  }, [reports, activeAgency]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const expected = AGENCIES[selectedLoginAgency].pin;
    if (pinInput.trim() !== expected) {
      setPinError(`PIN incorrecto. En modo demo usa ${expected}.`);
      return;
    }
    setPinError('');
    setPinInput('');
    sessionStorage.setItem('torbes_agency_session', selectedLoginAgency);
    setActiveAgency(selectedLoginAgency);
  };

  const quickDemoEnter = (agencyId: AgencyId) => {
    sessionStorage.setItem('torbes_agency_session', agencyId);
    setActiveAgency(agencyId);
    setSelectedId(null);
  };

  const logout = () => {
    sessionStorage.removeItem('torbes_agency_session');
    setActiveAgency(null);
    setReports([]);
    setSelectedId(null);
  };

  const handleStatusUpdate = async (status: EmergencyStatus) => {
    if (!selectedReport || !activeAgency) return;
    setActionLoading(true);
    try {
      const updated = await updateEmergencyStatus({
        id: selectedReport.id,
        agencyId: activeAgency,
        status,
        unit:
          status === 'en_camino' || status === 'en_sitio' || status === 'atendida'
            ? unitInput
            : undefined,
        note: noteInput,
        observations: observationsInput,
      });
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setNoteInput('');
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRequestSupport = async (targetAgencyId: AgencyId) => {
    if (!selectedReport || !activeAgency) return;
    setActionLoading(true);
    try {
      const updated = await requestAgencySupport({
        id: selectedReport.id,
        fromAgencyId: activeAgency,
        targetAgencyId,
        note: `${AGENCIES[activeAgency].shortName} solicitó apoyo de ${AGENCIES[targetAgencyId].shortName}.`,
      });
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(false);
    }
  };

  // Login screen per agency
  if (!activeAgency || !agencyConfig) {
    return (
      <div className="mx-auto max-w-xl px-4 py-10">
        <div className="rounded-3xl bg-slate-900 p-6 text-white shadow-2xl ring-1 ring-slate-800 sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-600/20 text-red-400 ring-1 ring-red-500/30">
              <Lock className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold">Panel Directo de Organismos</h2>
              <p className="text-xs text-slate-400">
                Cada organismo accede solo a las emergencias dirigidas a su despacho
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {AGENCY_LIST.map((ag) => {
                const selected = selectedLoginAgency === ag.id;
                return (
                  <button
                    key={ag.id}
                    type="button"
                    onClick={() => {
                      setSelectedLoginAgency(ag.id);
                      setPinError('');
                    }}
                    className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                      selected
                        ? 'border-white bg-slate-800 shadow-md'
                        : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-xs">
                      <img
                        src={ag.logoUrl}
                        alt={`Logo ${ag.name}`}
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white">{ag.shortName}</p>
                      <p className="text-[11px] text-slate-400">PIN demo: {ag.pin}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                PIN de Operador ({AGENCIES[selectedLoginAgency].name})
              </label>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder={`Ingresa PIN (${AGENCIES[selectedLoginAgency].pin})`}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-red-500"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white hover:bg-red-700"
                >
                  Entrar
                </button>
              </div>
              {pinError && <p className="mt-1.5 text-xs text-red-400">{pinError}</p>}
            </div>
          </form>

          <div className="mt-6 border-t border-slate-800 pt-4">
            <p className="mb-2.5 text-xs font-semibold text-slate-400">
              Acceso rápido para pruebas (sin PIN):
            </p>
            <div className="flex flex-wrap gap-2">
              {AGENCY_LIST.map((ag) => (
                <button
                  key={ag.id}
                  type="button"
                  onClick={() => quickDemoEnter(ag.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: ag.colorHex }}
                  />
                  Abrir {ag.shortName}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-64px)] bg-slate-950 text-slate-100">
      {/* Live toast */}
      {liveToast && (
        <div className="fixed right-4 top-20 z-50 max-w-sm animate-bounce rounded-2xl border border-red-400 bg-red-600 px-4 py-3 text-xs font-bold text-white shadow-2xl">
          {liveToast}
        </div>
      )}

      {/* Agency Top Bar */}
      <div className="border-b border-slate-800 bg-slate-900/90 px-4 py-3">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1 shadow-md">
              <img
                src={agencyConfig.logoUrl}
                alt={`Logo ${agencyConfig.name}`}
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-white">{agencyConfig.name}</h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-400 ring-1 ring-emerald-500/30">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  En vivo
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Despacho directo · Municipio Torbes
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Switch agency quickly in demo */}
            <select
              value={activeAgency}
              onChange={(e) => quickDemoEnter(e.target.value as AgencyId)}
              className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 outline-none"
            >
              {AGENCY_LIST.map((ag) => (
                <option key={ag.id} value={ag.id}>
                  Cambiar a: {ag.shortName}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              {soundEnabled ? <Bell className="h-3.5 w-3.5 text-emerald-400" /> : <BellOff className="h-3.5 w-3.5 text-slate-400" />}
              {soundEnabled ? 'Sonido ON' : 'Silenciado'}
            </button>

            <button
              type="button"
              onClick={() => loadReports(activeAgency)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Actualizar
            </button>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-red-600/20 hover:text-red-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              Salir
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl space-y-4 p-4">
        {/* KPIs */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-3.5">
            <p className="text-xs font-medium text-slate-400">Nuevas sin atender</p>
            <p className="mt-1 text-2xl font-extrabold text-red-400">{stats.nuevas}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-3.5">
            <p className="text-xs font-medium text-slate-400">En curso / camino</p>
            <p className="mt-1 text-2xl font-extrabold text-amber-400">{stats.enCurso}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-3.5">
            <p className="text-xs font-medium text-slate-400">Atendidas</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-400">{stats.atendidas}</p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-3.5">
            <p className="text-xs font-medium text-slate-400">Total del organismo</p>
            <p className="mt-1 text-2xl font-extrabold text-white">{stats.total}</p>
          </div>
        </div>

        {/* Split layout: Incidents list + Map & Detail */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left list */}
          <div className="space-y-3 lg:col-span-5">
            <div className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900 p-2">
              {(['activas', 'todas', 'cerradas'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`flex-1 rounded-xl py-1.5 text-xs font-bold capitalize transition ${
                    filter === tab
                      ? 'bg-slate-800 text-white shadow-xs'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="max-h-[680px] space-y-2.5 overflow-y-auto pr-1">
              {filteredReports.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 p-8 text-center">
                  <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-emerald-500/70" />
                  <p className="text-sm font-semibold text-slate-300">
                    No hay alertas en esta vista
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Cuando un ciudadano notifique a {agencyConfig.shortName}, aparecerá aquí al instante.
                  </p>
                </div>
              ) : (
                filteredReports.map((rep) => {
                  const myStatus = rep.agencyStatuses[activeAgency] || rep.status;
                  const isSelected = selectedReport?.id === rep.id;
                  return (
                    <button
                      key={rep.id}
                      type="button"
                      onClick={() => setSelectedId(rep.id)}
                      className={`w-full rounded-2xl border p-4 text-left transition ${
                        isSelected
                          ? 'border-red-500 bg-slate-800/90 shadow-lg'
                          : 'border-slate-800 bg-slate-900 hover:border-slate-700'
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-slate-300">
                            {rep.code}
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                              PRIORITY_META[rep.priority].color
                            }`}
                          >
                            {rep.priority}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {new Date(rep.createdAt).toLocaleTimeString('es-VE', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <p className="text-sm font-bold text-white">{rep.category}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-red-400" />
                        {rep.sector}
                        {rep.addressReference ? ` · ${rep.addressReference}` : ''}
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                            STATUS_META[myStatus].color
                          }`}
                        >
                          {STATUS_META[myStatus].label}
                        </span>
                        {rep.assignedUnits[activeAgency] && (
                          <span className="text-[11px] font-semibold text-blue-300">
                            {rep.assignedUnits[activeAgency]}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right map + details */}
          <div className="space-y-4 lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 p-2">
              <div className="mb-2 flex items-center justify-between px-1.5">
                <span className="text-xs font-bold text-slate-300">
                  Mapa en vivo · {agencyConfig.shortName}
                </span>
                <a
                  href={`#sala-situacional?agency=${activeAgency}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-amber-400 hover:bg-slate-700"
                >
                  <ExternalLink className="h-3 w-3" />
                  Abrir en pantalla aparte
                </a>
              </div>
              <MapView
                mode="dispatch"
                reports={filteredReports.length > 0 ? filteredReports : reports}
                selectedId={selectedReport?.id}
                onSelect={(r) => setSelectedId(r.id)}
                heightClass="h-64"
              />
            </div>

            {selectedReport ? (
              <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-extrabold text-slate-200">
                        {selectedReport.code}
                      </span>
                      <span
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                          PRIORITY_META[selectedReport.priority].color
                        }`}
                      >
                        {PRIORITY_META[selectedReport.priority].label}
                      </span>
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-white">
                      {selectedReport.category}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {selectedReport.sector}
                      {selectedReport.addressReference
                        ? ` — ${selectedReport.addressReference}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        `🚨 *EMERGENCIAS TORBES (${selectedReport.code})*\n` +
                          `• *Organismo:* ${agencyConfig.shortName}\n` +
                          `• *Tipo:* ${selectedReport.category} (${PRIORITY_META[selectedReport.priority].label})\n` +
                          `• *Sector:* ${selectedReport.sector}${selectedReport.addressReference ? ` — ${selectedReport.addressReference}` : ''}\n` +
                          `• *Reporta:* ${selectedReport.citizen.name} (${selectedReport.citizen.phone})\n` +
                          `${selectedReport.description ? `• *Detalle:* ${selectedReport.description}\n` : ''}` +
                          `📍 *Ubicación GPS:* https://www.google.com/maps?q=${selectedReport.lat},${selectedReport.lng}`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Enviar por WhatsApp
                    </a>
                    <a
                      href={`https://www.google.com/maps?q=${selectedReport.lat},${selectedReport.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      Abrir en Maps
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                {/* Description & photo */}
                {selectedReport.description && (
                  <div className="rounded-xl bg-slate-950/70 p-3.5 text-sm text-slate-200 ring-1 ring-slate-800">
                    {selectedReport.description}
                  </div>
                )}

                {selectedReport.photoUrl && (
                  <div>
                    <p className="mb-1.5 text-xs font-semibold text-slate-400">
                      Evidencia fotográfica enviada:
                    </p>
                    <img
                      src={selectedReport.photoUrl}
                      alt="Evidencia de emergencia"
                      className="max-h-56 rounded-xl border border-slate-800 object-cover"
                    />
                  </div>
                )}

                {/* Citizen details */}
                <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-800 bg-slate-950/50 p-3.5 text-xs sm:grid-cols-3">
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-slate-400" />
                    <div>
                      <p className="text-slate-500">Reporta</p>
                      <p className="font-bold text-slate-200">{selectedReport.citizen.name}</p>
                      <p className="text-[11px] text-slate-400">{selectedReport.citizen.cedula}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-emerald-400" />
                    <div>
                      <p className="text-slate-500">Teléfono</p>
                      <a
                        href={`tel:${selectedReport.citizen.phone}`}
                        className="font-bold text-emerald-400 hover:underline"
                      >
                        {selectedReport.citizen.phone}
                      </a>
                    </div>
                  </div>
                  <div>
                    <p className="text-slate-500">Coordenadas GPS</p>
                    <p className="font-mono text-slate-300">
                      {selectedReport.lat.toFixed(5)}, {selectedReport.lng.toFixed(5)}
                    </p>
                  </div>
                </div>

                {/* Dispatch Controls */}
                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Flujo operativo del procedimiento ({agencyConfig.shortName})
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      value={unitInput}
                      onChange={(e) => setUnitInput(e.target.value)}
                      placeholder="Unidad asignada (ej. Unidad PC-02)"
                      className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
                    />
                    <input
                      type="text"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Nota breve para el ciudadano (opcional)..."
                      className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleStatusUpdate('recibida')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50 sm:px-3.5 sm:py-2"
                    >
                      1. Recepción
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleStatusUpdate('en_camino')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-50 sm:px-3.5 sm:py-2"
                    >
                      <Truck className="h-3.5 w-3.5 shrink-0" />
                      2. Despacho
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleStatusUpdate('en_sitio')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-50 sm:px-3.5 sm:py-2"
                    >
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      3. En Sitio
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleStatusUpdate('atendida')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50 sm:px-3.5 sm:py-2"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      4. Culminación
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleStatusUpdate('falsa_alarma')}
                      className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-red-900/50 hover:text-red-200 disabled:opacity-50 sm:col-span-1 sm:px-3.5"
                    >
                      <AlertOctagon className="h-3.5 w-3.5 shrink-0" />
                      Falsa Alarma
                    </button>
                  </div>

                  {/* Observaciones de la atención */}
                  <div className="border-t border-slate-800 pt-3">
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-300">
                        5. Observaciones de la atención / procedimiento
                      </label>
                      <button
                        type="button"
                        disabled={actionLoading || !observationsInput.trim()}
                        onClick={() =>
                          handleStatusUpdate(
                            selectedReport.agencyStatuses[activeAgency] || selectedReport.status
                          )
                        }
                        className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-emerald-400 hover:bg-slate-700 disabled:opacity-40"
                      >
                        Guardar observaciones
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={observationsInput}
                      onChange={(e) => setObservationsInput(e.target.value)}
                      placeholder="Detalla la atención prestada: personas atendidas, signos vitales, traslado a centro de salud, actuación policial, novedades o cierre del procedimiento..."
                      className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Request Support from other agencies */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-400">
                    Organismos involucrados y solicitud de apoyo directo:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {AGENCY_LIST.map((ag) => {
                      const alreadyIn = selectedReport.agencies.includes(ag.id);
                      if (alreadyIn) {
                        const st = selectedReport.agencyStatuses[ag.id] || 'nueva';
                        return (
                          <span
                            key={ag.id}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200"
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: ag.colorHex }}
                            />
                            {ag.shortName} ({STATUS_META[st].label})
                          </span>
                        );
                      }
                      return (
                        <button
                          key={ag.id}
                          type="button"
                          disabled={actionLoading}
                          onClick={() => handleRequestSupport(ag.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-slate-500 hover:bg-slate-800"
                        >
                          <PlusCircle className="h-3.5 w-3.5 text-slate-400" />
                          Pedir apoyo a {ag.shortName}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Timeline */}
                {selectedReport.updates.length > 0 && (
                  <div className="space-y-2 border-t border-slate-800 pt-3">
                    <p className="text-xs font-bold text-slate-400">Bitácora de atención</p>
                    <div className="space-y-2">
                      {selectedReport.updates.map((u) => (
                        <div
                          key={u.id}
                          className="rounded-xl bg-slate-950/70 px-3 py-2 text-xs ring-1 ring-slate-800"
                        >
                          <div className="flex justify-between text-slate-400">
                            <span className="font-bold text-slate-200">
                              {AGENCIES[u.agencyId]?.shortName}
                              {u.unit ? ` · ${u.unit}` : ''}
                            </span>
                            <span>
                              {new Date(u.timestamp).toLocaleTimeString('es-VE', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="mt-0.5 text-slate-300">{u.note}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400">
                Selecciona una emergencia de la lista o del mapa para gestionarla.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
