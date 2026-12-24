import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Lock,
  LogOut,
  MapPin,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  AGENCIES,
  AGENCY_LIST,
  PRIORITY_META,
  STATUS_META,
} from '../data/torbes';
import { fetchSupervisorMetrics, getSocket } from '../services/api';
import type { AgencyId, EmergencyReport, SupervisorSummary } from '../types';
import { MapView } from './MapView';

type SupervisorRole = 'alcaldia' | AgencyId;

interface RoleConfig {
  id: SupervisorRole;
  title: string;
  subtitle: string;
  pin: string;
  scope: 'all' | AgencyId;
  logoUrl?: string;
}

const SUPERVISOR_ROLES: RoleConfig[] = [
  {
    id: 'alcaldia',
    title: 'Primera Autoridad Municipal (Alcaldía)',
    subtitle: 'Supervisión global de todos los organismos del Municipio Torbes',
    pin: '0000',
    scope: 'all',
  },
  {
    id: 'proteccion_civil',
    title: 'Jefatura — Protección Civil Torbes',
    subtitle: 'Efectividad y respuestas exclusivas de Protección Civil',
    pin: '9111',
    scope: 'proteccion_civil',
    logoUrl: AGENCIES.proteccion_civil.logoUrl,
  },
  {
    id: 'policia_municipal',
    title: 'Dirección — Policía Municipal de Torbes',
    subtitle: 'Efectividad y respuestas exclusivas de Policía Municipal',
    pin: '9222',
    scope: 'policia_municipal',
    logoUrl: AGENCIES.policia_municipal.logoUrl,
  },
  {
    id: 'policia_estadal',
    title: 'Jefatura — Policía Estadal (Politáchira)',
    subtitle: 'Efectividad y respuestas exclusivas de Politáchira en Torbes',
    pin: '9333',
    scope: 'policia_estadal',
    logoUrl: AGENCIES.policia_estadal.logoUrl,
  },
  {
    id: 'policia_nacional',
    title: 'Jefatura — Policía Nacional (PNB)',
    subtitle: 'Efectividad y respuestas exclusivas de la PNB en Torbes',
    pin: '9444',
    scope: 'policia_nacional',
    logoUrl: AGENCIES.policia_nacional.logoUrl,
  },
];

function getFirstResponseMinutes(rep: EmergencyReport, scope: 'all' | AgencyId): number | null {
  const createdMs = new Date(rep.createdAt).getTime();
  const list = [...rep.updates]
    .filter((u) => (scope === 'all' ? true : u.agencyId === scope))
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  if (list.length === 0) return null;
  return Number(Math.max(0.5, (new Date(list[0].timestamp).getTime() - createdMs) / 60000).toFixed(1));
}

function getEffectivenessColor(pct: number): string {
  if (pct >= 75) return 'bg-emerald-500';
  if (pct >= 40) return 'bg-amber-500';
  return 'bg-red-500';
}

export const SupervisorDashboard: React.FC = () => {
  const [role, setRole] = useState<SupervisorRole | null>(() => {
    const saved = sessionStorage.getItem('torbes_supervisor_role') as SupervisorRole | null;
    return saved && SUPERVISOR_ROLES.some((r) => r.id === saved) ? saved : null;
  });

  const [loginRole, setLoginRole] = useState<SupervisorRole>('alcaldia');
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [agencyFilter, setAgencyFilter] = useState<'all' | AgencyId>('all');
  const [summary, setSummary] = useState<SupervisorSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  const roleConfig = useMemo(
    () => SUPERVISOR_ROLES.find((r) => r.id === role) || null,
    [role]
  );

  const effectiveScope: 'all' | AgencyId =
    roleConfig?.scope === 'all' ? agencyFilter : roleConfig?.scope || 'all';

  const loadMetrics = async (scope: 'all' | AgencyId) => {
    setLoading(true);
    try {
      const data = await fetchSupervisorMetrics(scope === 'all' ? undefined : scope);
      setSummary(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!roleConfig) return;
    loadMetrics(effectiveScope);

    const socket = getSocket();
    if (roleConfig.scope === 'all') {
      socket.emit('join:supervisor');
    } else {
      socket.emit('join:agency', roleConfig.scope);
    }

    const handleRealtimeChange = () => {
      loadMetrics(effectiveScope);
    };

    socket.on('emergency:new', handleRealtimeChange);
    socket.on('emergency:updated', handleRealtimeChange);

    return () => {
      if (roleConfig.scope === 'all') {
        socket.emit('leave:supervisor');
      } else {
        socket.emit('leave:agency', roleConfig.scope);
      }
      socket.off('emergency:new', handleRealtimeChange);
      socket.off('emergency:updated', handleRealtimeChange);
    };
  }, [roleConfig?.id, effectiveScope]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const target = SUPERVISOR_ROLES.find((r) => r.id === loginRole);
    if (!target) return;
    if (pinInput.trim() !== target.pin) {
      setPinError(`PIN incorrecto. En modo demo usa ${target.pin}.`);
      return;
    }
    setPinError('');
    setPinInput('');
    sessionStorage.setItem('torbes_supervisor_role', target.id);
    setAgencyFilter('all');
    setRole(target.id);
  };

  const quickEnter = (nextRole: SupervisorRole) => {
    sessionStorage.setItem('torbes_supervisor_role', nextRole);
    setAgencyFilter('all');
    setRole(nextRole);
  };

  const logout = () => {
    sessionStorage.removeItem('torbes_supervisor_role');
    setRole(null);
    setSummary(null);
    setAgencyFilter('all');
  };

  const exportCsv = () => {
    if (!summary) return;
    const headers = [
      'Codigo',
      'Fecha',
      'Organismos',
      'Categoria',
      'Prioridad',
      'Sector',
      'Estado',
      'Primera_Respuesta_Min',
      'Unidades',
      'Observaciones_Atencion',
    ];
    const rows = summary.reports.map((rep) => {
      const respMin = getFirstResponseMinutes(rep, effectiveScope);
      const units = Object.values(rep.assignedUnits).filter(Boolean).join(' / ');
      const obsList = rep.agencyObservations
        ? Object.entries(rep.agencyObservations)
            .filter(([aId]) => (effectiveScope === 'all' ? true : aId === effectiveScope))
            .map(([, val]) => val)
            .filter(Boolean)
            .join(' | ')
        : '';
      const lastNote = obsList || rep.updates[0]?.note || '';
      return [
        rep.code,
        new Date(rep.createdAt).toLocaleString('es-VE'),
        rep.agencies.map((a) => AGENCIES[a]?.shortName || a).join(' + '),
        rep.category,
        rep.priority,
        rep.sector,
        STATUS_META[rep.status].label,
        respMin !== null ? String(respMin) : 'Sin respuesta',
        units || 'Sin asignar',
        lastNote.replace(/"/g, '""'),
      ]
        .map((v) => `"${v}"`)
        .join(',');
    });

    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reporte-supervision-torbes-${effectiveScope}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Access Gate
  if (!role || !roleConfig) {
    const selectedLoginCfg = SUPERVISOR_ROLES.find((r) => r.id === loginRole)!;
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <div className="rounded-3xl bg-slate-900 p-6 text-white shadow-2xl ring-1 ring-slate-800 sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/30">
              <BarChart3 className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold">Panel de Supervisión y Efectividad</h2>
              <p className="text-xs text-slate-400">
                Acceso para la Primera Autoridad Municipal (Alcaldía) o Jefatura de cada Organismo
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2.5">
              {SUPERVISOR_ROLES.map((item) => {
                const selected = loginRole === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setLoginRole(item.id);
                      setPinError('');
                    }}
                    className={`flex w-full items-center gap-3.5 rounded-2xl border p-3.5 text-left transition ${
                      selected
                        ? 'border-amber-400 bg-slate-800 shadow-md'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                    }`}
                  >
                    {item.logoUrl ? (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white p-1">
                        <img src={item.logoUrl} alt={item.title} className="h-full w-full object-contain" />
                      </div>
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/30">
                        <Building2 className="h-6 w-6" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-white">{item.title}</p>
                      <p className="text-xs text-slate-400">{item.subtitle}</p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-mono text-slate-300 ring-1 ring-slate-700">
                      PIN: {item.pin}
                    </span>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <Lock className="h-3.5 w-3.5 text-amber-400" />
                PIN de Supervisión ({selectedLoginCfg.title})
              </label>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder={`Ingresa PIN (${selectedLoginCfg.pin})`}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-amber-500 px-5 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-400"
                >
                  Ingresar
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
              <button
                type="button"
                onClick={() => quickEnter('alcaldia')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-300 ring-1 ring-amber-500/30 hover:bg-amber-500/30"
              >
                <Building2 className="h-3.5 w-3.5" />
                Vista Alcaldía (Todos)
              </button>
              {AGENCY_LIST.map((ag) => (
                <button
                  key={ag.id}
                  type="button"
                  onClick={() => quickEnter(ag.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  Jefe {ag.shortName}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const maxSectorCount = Math.max(1, ...(summary?.bySector.map((s) => s.count) || [1]));

  return (
    <div className="min-h-[calc(100vh-64px)] bg-slate-100 pb-12 text-slate-900">
      {/* Executive Header */}
      <div className="border-b border-slate-200 bg-white px-4 py-4 shadow-2xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {roleConfig.logoUrl ? (
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-50 p-1 ring-1 ring-slate-200">
                <img src={roleConfig.logoUrl} alt={roleConfig.title} className="h-full w-full object-contain" />
              </div>
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shadow-sm">
                <Building2 className="h-6 w-6" />
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-extrabold text-slate-900 sm:text-lg">
                  {roleConfig.title}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  Métricas en vivo
                </span>
              </div>
              <p className="text-xs text-slate-500">{roleConfig.subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {roleConfig.scope === 'all' && (
              <select
                value={agencyFilter}
                onChange={(e) => setAgencyFilter(e.target.value as 'all' | AgencyId)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 outline-none"
              >
                <option value="all">Todos los organismos (Municipal)</option>
                {AGENCY_LIST.map((ag) => (
                  <option key={ag.id} value={ag.id}>
                    Filtrar: {ag.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={exportCsv}
              disabled={!summary}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV
            </button>

            <button
              type="button"
              onClick={() => loadMetrics(effectiveScope)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Actualizar
            </button>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Cambiar rol
            </button>
          </div>
        </div>
      </div>

      {/* Dashboard Body */}
      <div className="mx-auto max-w-7xl space-y-5 p-4">
        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Efectividad de atención</span>
              <Award className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-1.5 text-3xl font-extrabold text-slate-900">
              {summary?.totals.efectividadPct ?? 0}%
            </p>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all ${getEffectivenessColor(
                  summary?.totals.efectividadPct ?? 0
                )}`}
                style={{ width: `${summary?.totals.efectividadPct ?? 0}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">
              {summary?.totals.atendidas ?? 0} atendidas de{' '}
              {(summary?.totals.total ?? 0) - (summary?.totals.falsasAlarmas ?? 0)} válidas
            </p>
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Tiempo prom. 1ª respuesta</span>
              <Clock className="h-4 w-4 text-blue-600" />
            </div>
            <p className="mt-1.5 text-3xl font-extrabold text-slate-900">
              {summary?.totals.avgFirstResponseMin !== null &&
              summary?.totals.avgFirstResponseMin !== undefined
                ? `${summary.totals.avgFirstResponseMin} min`
                : '—'}
            </p>
            <p className="mt-2 text-[11px] text-slate-500">
              Resolución prom.:{' '}
              <strong>
                {summary?.totals.avgResolutionMin !== null &&
                summary?.totals.avgResolutionMin !== undefined
                  ? `${summary.totals.avgResolutionMin} min`
                  : 'Pendiente'}
              </strong>
            </p>
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Emergencias activas</span>
              <Activity className="h-4 w-4 text-red-600" />
            </div>
            <p className="mt-1.5 text-3xl font-extrabold text-red-600">
              {summary?.totals.activas ?? 0}
            </p>
            <p className="mt-2 text-[11px] text-slate-500">
              <strong>{summary?.totals.nuevas ?? 0}</strong> sin confirmar ·{' '}
              <strong>{summary?.totals.enCamino ?? 0}</strong> en camino
            </p>
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Total de alertas</span>
              <ShieldCheck className="h-4 w-4 text-slate-700" />
            </div>
            <p className="mt-1.5 text-3xl font-extrabold text-slate-900">
              {summary?.totals.total ?? 0}
            </p>
            <p className="mt-2 text-[11px] text-slate-500">
              Atendidas: <strong className="text-emerald-700">{summary?.totals.atendidas ?? 0}</strong> ·
              Falsas: <strong className="text-slate-700">{summary?.totals.falsasAlarmas ?? 0}</strong>
            </p>
          </div>
        </div>

        {/* Agency Comparison Table/Cards */}
        {summary && summary.byAgency.length > 0 && (
          <section className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <TrendingUp className="h-5 w-5 text-blue-600" />
                  Desempeño y Efectividad por Organismo
                </h2>
                <p className="text-xs text-slate-500">
                  Comparativa de carga operativa, tiempo de reacción y cierre efectivo
                </p>
              </div>
              {roleConfig.scope === 'all' && agencyFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setAgencyFilter('all')}
                  className="text-xs font-bold text-blue-600 hover:underline"
                >
                  Ver todos los organismos
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
              {summary.byAgency.map((m) => {
                const ag = AGENCIES[m.agencyId];
                const pending = m.nuevas + m.recibidas + m.enCamino;
                return (
                  <div
                    key={m.agencyId}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-slate-300"
                  >
                    <div>
                      <div className="mb-3 flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-2xs ring-1 ring-slate-200">
                          <img
                            src={ag.logoUrl}
                            alt={ag.name}
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {ag.shortName}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {m.total} alertas recibidas
                          </p>
                        </div>
                      </div>

                      <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-600">Efectividad</span>
                        <span className="font-extrabold text-slate-900">{m.efectividadPct}%</span>
                      </div>
                      <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full ${getEffectivenessColor(m.efectividadPct)}`}
                          style={{ width: `${m.efectividadPct}%` }}
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-white p-2 text-center text-[11px] ring-1 ring-slate-200/70">
                        <div>
                          <p className="text-slate-400">Activas</p>
                          <p className="font-extrabold text-red-600">{pending}</p>
                        </div>
                        <div>
                          <p className="text-slate-400">Atendidas</p>
                          <p className="font-extrabold text-emerald-600">{m.atendidas}</p>
                        </div>
                        <div>
                          <p className="text-slate-400">1ª Resp.</p>
                          <p className="font-extrabold text-slate-800">
                            {m.avgFirstResponseMin !== null ? `${m.avgFirstResponseMin}m` : '—'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {roleConfig.scope === 'all' && agencyFilter === 'all' && (
                      <button
                        type="button"
                        onClick={() => setAgencyFilter(m.agencyId)}
                        className="mt-3 w-full rounded-xl border border-slate-300 bg-white py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                      >
                        Auditar {ag.shortName}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Map + Sector Hotspots */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200 lg:col-span-7">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Mapa Situacional del Municipio Torbes
                </h3>
                <p className="text-xs text-slate-500">
                  Distribución geográfica de incidentes reportados en el ámbito supervisado
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
                  {summary?.reports.length ?? 0} puntos
                </span>
                <a
                  href={
                    effectiveScope === 'all'
                      ? '#sala-situacional'
                      : `#sala-situacional?agency=${effectiveScope}`
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Abrir Sala Situacional
                </a>
              </div>
            </div>
            <MapView
              mode="dispatch"
              reports={summary?.reports || []}
              selectedId={selectedReportId}
              onSelect={(r) => setSelectedReportId(r.id)}
              heightClass="h-72"
            />
          </div>

          <div className="space-y-4 lg:col-span-5">
            {/* Sectors breakdown */}
            <div className="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
              <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <MapPin className="h-4 w-4 text-red-600" />
                Sectores con más emergencias
              </h3>
              {!summary || summary.bySector.length === 0 ? (
                <p className="text-xs text-slate-500">Sin datos registrados aún.</p>
              ) : (
                <div className="space-y-2.5">
                  {summary.bySector.slice(0, 5).map((item) => (
                    <div key={item.sector}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700">{item.sector}</span>
                        <span className="text-slate-500">
                          <strong className="text-slate-900">{item.count}</strong>
                          {item.active > 0 && (
                            <span className="ml-1 text-red-600">({item.active} activas)</span>
                          )}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-slate-800"
                          style={{ width: `${Math.round((item.count / maxSectorCount) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Categories breakdown */}
            <div className="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
              <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                Tipos de emergencia frecuentes
              </h3>
              <div className="flex flex-wrap gap-2">
                {summary?.byCategory.map((c) => (
                  <span
                    key={c.category}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    {c.category}
                    <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {c.count}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Auditable Responses Table */}
        <section className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-slate-200">
          <div className="border-b border-slate-200 px-5 py-4">
            <h3 className="text-sm font-bold text-slate-900">
              Bitácora Auditable de Respuestas de Organismos
            </h3>
            <p className="text-xs text-slate-500">
              Seguimiento detallado de cada alerta, unidad despachada, tiempo de respuesta y observaciones
            </p>
          </div>

          {/* Mobile Card View (< md) */}
          <div className="divide-y divide-slate-100 md:hidden">
            {summary?.reports.map((rep) => {
              const respMin = getFirstResponseMinutes(rep, effectiveScope);
              const st =
                effectiveScope === 'all'
                  ? rep.status
                  : rep.agencyStatuses[effectiveScope] || rep.status;
              const obsText =
                rep.agencyObservations &&
                Object.values(rep.agencyObservations).filter(Boolean).length > 0
                  ? effectiveScope === 'all'
                    ? Object.values(rep.agencyObservations).filter(Boolean).join(' · ')
                    : rep.agencyObservations[effectiveScope]
                  : rep.updates[0]?.note;
              return (
                <div
                  key={rep.id}
                  onClick={() => setSelectedReportId(rep.id)}
                  className="space-y-2 p-4 active:bg-slate-50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-slate-900">{rep.code}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                          PRIORITY_META[rep.priority].color
                        }`}
                      >
                        {rep.priority}
                      </span>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${STATUS_META[st].color}`}
                    >
                      {STATUS_META[st].label}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-800">{rep.category}</p>
                  <p className="text-[11px] text-slate-500">
                    {rep.sector} · 1ª resp.:{' '}
                    <strong className={respMin !== null ? 'text-emerald-700' : 'text-red-600'}>
                      {respMin !== null ? `${respMin} min` : 'Sin respuesta'}
                    </strong>
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {rep.agencies.map((aId) => (
                      <span
                        key={aId}
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${AGENCIES[aId].badgeClass}`}
                      >
                        {AGENCIES[aId].shortName}
                      </span>
                    ))}
                  </div>
                  {obsText && (
                    <p className="rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600">
                      {obsText}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop & Tablet Table View (md+) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Código / Hora</th>
                  <th className="px-4 py-3">Organismo(s)</th>
                  <th className="px-4 py-3">Emergencia y Sector</th>
                  <th className="px-4 py-3">1ª Respuesta</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">Unidad / Observaciones de Atención</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary?.reports.map((rep) => {
                  const respMin = getFirstResponseMinutes(rep, effectiveScope);
                  const st =
                    effectiveScope === 'all'
                      ? rep.status
                      : rep.agencyStatuses[effectiveScope] || rep.status;
                  const lastUpdate = rep.updates.find((u) =>
                    effectiveScope === 'all' ? true : u.agencyId === effectiveScope
                  );
                  const isHighlighted = selectedReportId === rep.id;
                  return (
                    <tr
                      key={rep.id}
                      onClick={() => setSelectedReportId(rep.id)}
                      className={`cursor-pointer transition ${
                        isHighlighted ? 'bg-amber-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="whitespace-nowrap px-4 py-3">
                        <p className="font-extrabold text-slate-900">{rep.code}</p>
                        <p className="text-[11px] text-slate-400">
                          {new Date(rep.createdAt).toLocaleTimeString('es-VE', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {rep.agencies.map((aId) => (
                            <span
                              key={aId}
                              className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${AGENCIES[aId].badgeClass}`}
                            >
                              {AGENCIES[aId].shortName}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                              PRIORITY_META[rep.priority].color
                            }`}
                          >
                            {rep.priority}
                          </span>
                          <span className="font-bold text-slate-800">{rep.category}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">{rep.sector}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-bold">
                        {respMin !== null ? (
                          <span className="text-emerald-700">{respMin} min</span>
                        ) : (
                          <span className="text-red-600">Sin respuesta</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${STATUS_META[st].color}`}
                        >
                          {STATUS_META[st].label}
                        </span>
                      </td>
                      <td className="max-w-xs px-4 py-3">
                        {rep.agencyObservations &&
                        Object.values(rep.agencyObservations).filter(Boolean).length > 0 ? (
                          <div>
                            {lastUpdate?.unit && (
                              <span className="mr-1.5 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                                {lastUpdate.unit}
                              </span>
                            )}
                            <span className="font-medium text-slate-700">
                              {effectiveScope === 'all'
                                ? Object.values(rep.agencyObservations).filter(Boolean).join(' · ')
                                : rep.agencyObservations[effectiveScope] || lastUpdate?.note}
                            </span>
                          </div>
                        ) : lastUpdate ? (
                          <div>
                            {lastUpdate.unit && (
                              <span className="mr-1.5 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                                {lastUpdate.unit}
                              </span>
                            )}
                            <span className="text-slate-600">{lastUpdate.note}</span>
                          </div>
                        ) : (
                          <span className="italic text-slate-400">Esperando confirmación...</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {summary && summary.reports.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      <CheckCircle2 className="mx-auto mb-1.5 h-6 w-6 text-emerald-500" />
                      No hay registros para este filtro todavía.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
