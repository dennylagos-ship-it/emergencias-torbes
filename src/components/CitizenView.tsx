import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Crosshair,
  History,
  MapPin,
  PhoneCall,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Siren,
  UserCheck,
  X,
} from 'lucide-react';
import {
  AGENCIES,
  AGENCY_LIST,
  PRIORITY_META,
  STATUS_META,
  TORBES_CENTER,
  TORBES_SECTORS,
} from '../data/torbes';
import {
  createEmergency,
  fetchReportsByIds,
  getSocket,
} from '../services/api';
import type {
  AgencyId,
  CitizenProfile,
  EmergencyPriority,
  EmergencyReport,
} from '../types';
import { MapView } from './MapView';
import { ProfileModal } from './ProfileModal';

const PROFILE_KEY = 'torbes_citizen_profile_v1';
const MY_REPORTS_KEY = 'torbes_my_report_ids_v1';

const AGENCY_ICONS: Record<AgencyId, React.ReactNode> = {
  proteccion_civil: <ShieldAlert className="h-7 w-7" />,
  policia_municipal: <Shield className="h-7 w-7" />,
  policia_estadal: <ShieldCheck className="h-7 w-7" />,
  policia_nacional: <Siren className="h-7 w-7" />,
};

export const CitizenView: React.FC = () => {
  const [profile, setProfile] = useState<CitizenProfile>(() => {
    try {
      const saved = localStorage.getItem(PROFILE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return { name: '', cedula: '', phone: '' };
  });

  const [showProfileModal, setShowProfileModal] = useState(false);
  const [selectedAgencies, setSelectedAgencies] = useState<AgencyId[]>(['proteccion_civil']);
  const [multiAgencyMode, setMultiAgencyMode] = useState(false);

  const [category, setCategory] = useState<string>('');
  const [priority, setPriority] = useState<EmergencyPriority>('alta');
  const [sector, setSector] = useState<string>(TORBES_SECTORS[0].name);
  const [customSector, setCustomSector] = useState<string>('');
  const [addressReference, setAddressReference] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [lat, setLat] = useState<number>(TORBES_CENTER[0]);
  const [lng, setLng] = useState<number>(TORBES_CENTER[1]);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'ok' | 'error'>('idle');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [myReports, setMyReports] = useState<EmergencyReport[]>([]);
  const [activeReport, setActiveReport] = useState<EmergencyReport | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const countdownRef = useRef<number | null>(null);
  const sendingRef = useRef<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const primaryAgency = selectedAgencies[0] || 'proteccion_civil';
  const primaryAgencyConfig = AGENCIES[primaryAgency];

  // Load citizen's own reports from server
  useEffect(() => {
    const loadMine = async () => {
      try {
        const rawIds = localStorage.getItem(MY_REPORTS_KEY);
        const ids: string[] = rawIds ? JSON.parse(rawIds) : [];
        if (ids.length > 0) {
          const list = await fetchReportsByIds(ids);
          setMyReports(list);
          const openReport = list.find(
            (r) => r.status !== 'atendida' && r.status !== 'falsa_alarma'
          );
          if (openReport) {
            setActiveReport(openReport);
          }
        }
      } catch {}
    };
    loadMine();
  }, []);

  // Subscribe to live updates for citizen reports
  useEffect(() => {
    const socket = getSocket();
    const ids = new Set<string>(myReports.map((r) => r.id));
    if (activeReport) ids.add(activeReport.id);

    ids.forEach((id) => socket.emit('join:report', id));

    const handleUpdated = (updated: EmergencyReport) => {
      setMyReports((prev) => {
        const exists = prev.some((r) => r.id === updated.id);
        return exists ? prev.map((r) => (r.id === updated.id ? updated : r)) : [updated, ...prev];
      });
      setActiveReport((curr) => (curr && curr.id === updated.id ? updated : curr));
    };

    socket.on('emergency:updated', handleUpdated);
    return () => {
      socket.off('emergency:updated', handleUpdated);
    };
  }, [myReports.length, activeReport?.id]);

  // Set default category when agency changes
  useEffect(() => {
    if (!category || !primaryAgencyConfig.quickCategories.includes(category)) {
      setCategory(primaryAgencyConfig.quickCategories[0]);
    }
  }, [primaryAgency]);

  const saveProfile = (next: CitizenProfile) => {
    setProfile(next);
    localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
  };

  const toggleAgency = (id: AgencyId) => {
    if (!multiAgencyMode) {
      setSelectedAgencies([id]);
      return;
    }
    setSelectedAgencies((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const locateUser = () => {
    if (!navigator.geolocation) {
      setGpsStatus('error');
      return;
    }
    setGpsStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(6)));
        setLng(Number(pos.coords.longitude.toFixed(6)));
        setGpsStatus('ok');
      },
      () => {
        setGpsStatus('error');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSectorChange = (sectorName: string) => {
    setSector(sectorName);
    const found = TORBES_SECTORS.find((s) => s.name === sectorName);
    if (found && gpsStatus !== 'ok') {
      setLat(found.lat);
      setLng(found.lng);
    }
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setPhotoFile(file);
    if (file) {
      const reader = new FileReader();
      reader.onload = () => setPhotoPreview(String(reader.result));
      reader.readAsDataURL(file);
    } else {
      setPhotoPreview(null);
    }
  };

  const executeSend = async () => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const finalSector =
        sector === 'Otro sector del Municipio Torbes' && customSector.trim()
          ? customSector.trim()
          : sector;
      const created = await createEmergency({
        agencies: selectedAgencies,
        category: category || primaryAgencyConfig.quickCategories[0],
        priority,
        description,
        sector: finalSector,
        addressReference,
        lat,
        lng,
        citizen: {
          name: profile.name || 'Ciudadano en Torbes',
          cedula: profile.cedula || 'Sin registrar',
          phone: profile.phone || 'Sin registrar',
          emergencyContact: profile.emergencyContact,
        },
        photo: photoFile,
      });

      const rawIds = localStorage.getItem(MY_REPORTS_KEY);
      const ids: string[] = rawIds ? JSON.parse(rawIds) : [];
      const nextIds = [created.id, ...ids.filter((id) => id !== created.id)].slice(0, 20);
      localStorage.setItem(MY_REPORTS_KEY, JSON.stringify(nextIds));

      getSocket().emit('join:report', created.id);
      setMyReports((prev) => [created, ...prev]);
      setActiveReport(created);
      setDescription('');
      setAddressReference('');
      setCustomSector('');
      setPhotoFile(null);
      setPhotoPreview(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al enviar la alerta');
    } finally {
      sendingRef.current = false;
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      void executeSend();
      return;
    }
    const timer = window.setTimeout(() => {
      setCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    countdownRef.current = timer;
    return () => {
      window.clearTimeout(timer);
    };
  }, [countdown]);

  const startSosCountdown = () => {
    if (submitting || countdown !== null) return;
    setErrorMsg(null);
    setCountdown(3);
  };

  const cancelCountdown = () => {
    if (countdownRef.current) {
      window.clearTimeout(countdownRef.current);
      countdownRef.current = null;
    }
    setCountdown(null);
  };

  const hasProfile = Boolean(profile.name && profile.phone);

  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 pt-4">
      {/* Top status bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-3.5 shadow-xs ring-1 ring-slate-200/80">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-white shadow-xs">
            <MapPin className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Municipio Torbes, Táchira</p>
            <p className="text-xs text-slate-500">Alerta directa al organismo seleccionado</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <History className="h-3.5 w-3.5" />
            Mis reportes ({myReports.length})
          </button>
          <button
            type="button"
            onClick={() => setShowProfileModal(true)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              hasProfile
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                : 'border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            {hasProfile ? profile.name.split(' ')[0] : 'Mis datos'}
          </button>
        </div>
      </div>

      {/* Live tracking card if there's an active report */}
      {activeReport && (
        <div className="mb-5 overflow-hidden rounded-2xl border-2 border-slate-900 bg-white shadow-lg">
          <div className="flex items-center justify-between bg-slate-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
              <span className="text-sm font-bold">
                Reporte Activo · {activeReport.code}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveReport(null)}
              className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-medium hover:bg-white/20"
            >
              Nuevo reporte
            </button>
          </div>

          <div className="space-y-4 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-base font-bold text-slate-900">{activeReport.category}</p>
                <p className="text-xs text-slate-500">
                  {activeReport.sector} · {new Date(activeReport.createdAt).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-bold ${
                  STATUS_META[activeReport.status].color
                }`}
              >
                {STATUS_META[activeReport.status].label}
              </span>
            </div>

            {/* Step progress */}
            <div className="grid grid-cols-5 gap-1.5">
              {[
                { step: 1, label: 'Enviada' },
                { step: 2, label: 'Recepción' },
                { step: 3, label: 'Despacho' },
                { step: 4, label: 'En sitio' },
                { step: 5, label: 'Culminada' },
              ].map((item) => {
                const currentStep = STATUS_META[activeReport.status].step;
                const done = currentStep >= item.step;
                return (
                  <div key={item.step} className="space-y-1">
                    <div
                      className={`h-2 rounded-full transition-all ${
                        done ? 'bg-emerald-500' : 'bg-slate-200'
                      }`}
                    />
                    <p
                      className={`text-center text-[10px] font-semibold ${
                        done ? 'text-slate-800' : 'text-slate-400'
                      }`}
                    >
                      {item.label}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Per-agency live status */}
            <div className="space-y-2 rounded-xl bg-slate-50 p-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Estado por organismo notificado
              </p>
              {activeReport.agencies.map((aId) => {
                const ag = AGENCIES[aId];
                const st = activeReport.agencyStatuses[aId] || 'nueva';
                const unit = activeReport.assignedUnits[aId];
                return (
                  <div
                    key={aId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs shadow-2xs ring-1 ring-slate-200/70"
                  >
                    <div className="flex items-center gap-2 font-semibold text-slate-800">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: ag.colorHex }}
                      />
                      {ag.name}
                      {unit && (
                        <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[11px] text-blue-700">
                          {unit}
                        </span>
                      )}
                    </div>
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${STATUS_META[st].color}`}>
                      {STATUS_META[st].label}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Updates feed */}
            {activeReport.updates.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Mensajes del organismo en tiempo real
                </p>
                <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
                  {activeReport.updates.map((u) => (
                    <div
                      key={u.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 text-xs"
                    >
                      <div className="mb-1 flex items-center justify-between">
                        <span className="font-bold text-slate-800">
                          {AGENCIES[u.agencyId]?.shortName}
                          {u.unit ? ` · ${u.unit}` : ''}
                        </span>
                        <span className="text-slate-400">
                          {new Date(u.timestamp).toLocaleTimeString('es-VE', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="text-slate-700">{u.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-100 pt-3">
              <p className="text-xs text-slate-500">¿Sin señal o empeoró la situación?</p>
              <a
                href="tel:911"
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                Llamar 911
              </a>
            </div>
          </div>
        </div>
      )}

      {/* History drawer */}
      {showHistory && (
        <div className="mb-5 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Historial de tus reportes</h3>
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {myReports.length === 0 ? (
            <p className="text-xs text-slate-500">Aún no has enviado reportes desde este dispositivo.</p>
          ) : (
            <div className="space-y-2">
              {myReports.map((rep) => (
                <button
                  key={rep.id}
                  type="button"
                  onClick={() => {
                    setActiveReport(rep);
                    setShowHistory(false);
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 p-3 text-left transition hover:bg-slate-50"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      {rep.code} · {rep.category}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {rep.agencies.map((a) => AGENCIES[a].shortName).join(', ')} · {rep.sector}
                    </p>
                  </div>
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${STATUS_META[rep.status].color}`}>
                    {STATUS_META[rep.status].label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Emergency Reporting Form */}
      <div className="space-y-5">
        {/* Step 1: Select Agency */}
        <section className="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200/80">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                1. ¿A qué organismo deseas notificar?
              </h2>
              <p className="text-xs text-slate-500">
                La alerta llega directo al panel del organismo seleccionado
              </p>
            </div>
            <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                checked={multiAgencyMode}
                onChange={(e) => {
                  setMultiAgencyMode(e.target.checked);
                  if (!e.target.checked && selectedAgencies.length > 1) {
                    setSelectedAgencies([selectedAgencies[0]]);
                  }
                }}
                className="h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
              />
              Varios a la vez
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {AGENCY_LIST.map((ag) => {
              const isSelected = selectedAgencies.includes(ag.id);
              return (
                <button
                  key={ag.id}
                  type="button"
                  onClick={() => toggleAgency(ag.id)}
                  className={`relative flex flex-col items-start rounded-2xl border-2 p-3 text-left transition-all sm:p-3.5 ${
                    isSelected
                      ? `${ag.borderClass} bg-slate-900 text-white shadow-md`
                      : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:border-slate-300 hover:bg-white'
                  }`}
                >
                  {isSelected && (
                    <CheckCircle2 className="absolute right-2.5 top-2.5 h-4 w-4 text-emerald-400 sm:right-3 sm:top-3 sm:h-5 sm:w-5" />
                  )}
                  <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-white p-1 shadow-sm ring-1 ring-slate-200/80 sm:mb-2.5 sm:h-14 sm:w-14 sm:p-1.5">
                    <img
                      src={ag.logoUrl}
                      alt={`Logo ${ag.name}`}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <span className="text-xs font-bold leading-tight sm:text-sm">{ag.shortName}</span>
                  <span
                    className={`mt-1 text-[10px] leading-snug sm:text-[11px] ${
                      isSelected ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {ag.subtitle}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 2: Type & Priority */}
        <section className="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200/80">
          <h2 className="mb-2.5 text-sm font-bold text-slate-900">
            2. Tipo de emergencia y gravedad
          </h2>

          <div className="mb-3 flex flex-wrap gap-2">
            {primaryAgencyConfig.quickCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  category === cat
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(['critica', 'alta', 'media'] as EmergencyPriority[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                className={`rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                  priority === p
                    ? `${PRIORITY_META[p].color} ring-2 ring-slate-900 ring-offset-1`
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {PRIORITY_META[p].label.split(' ')[0]}
              </button>
            ))}
          </div>
        </section>

        {/* Step 3: Location in Torbes */}
        <section className="space-y-3 rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200/80">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">3. Ubicación en Torbes</h2>
              <p className="text-xs text-slate-500">Usa tu GPS o mueve el pin rojo en el mapa</p>
            </div>
            <button
              type="button"
              onClick={locateUser}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              <Crosshair className="h-3.5 w-3.5" />
              {gpsStatus === 'locating' ? 'Ubicando...' : 'Usar mi GPS'}
            </button>
          </div>

          {gpsStatus === 'ok' && (
            <p className="text-xs font-medium text-emerald-700">
              ✓ Ubicación GPS capturada ({lat.toFixed(5)}, {lng.toFixed(5)})
            </p>
          )}
          {gpsStatus === 'error' && (
            <p className="text-xs font-medium text-amber-700">
              No se pudo leer el GPS automáticamente. Selecciona tu sector o toca el mapa.
            </p>
          )}

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Sector / Barrio / Urbanización
              </label>
              <select
                value={sector}
                onChange={(e) => handleSectorChange(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-red-500"
              >
                {(
                  [
                    'Capital',
                    'Urbanizaciones',
                    'Barrios y Sectores',
                    'Aldeas y Centros Poblados',
                  ] as const
                ).map((groupName) => (
                  <optgroup key={groupName} label={groupName}>
                    {TORBES_SECTORS.filter((s) => s.group === groupName).map((s) => (
                      <option key={s.name} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              {sector === 'Otro sector del Municipio Torbes' && (
                <input
                  type="text"
                  value={customSector}
                  onChange={(e) => setCustomSector(e.target.value)}
                  placeholder="Escribe el nombre de tu sector o barrio..."
                  className="mt-2 w-full rounded-xl border border-amber-400 bg-amber-50/40 px-3 py-2 text-sm outline-none focus:border-red-500"
                />
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Punto de referencia
              </label>
              <input
                type="text"
                value={addressReference}
                onChange={(e) => setAddressReference(e.target.value)}
                placeholder="Ej. Frente a la plaza, casa azul"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-red-500"
              />
            </div>
          </div>

          <MapView
            mode="picker"
            lat={lat}
            lng={lng}
            onChange={(newLat, newLng) => {
              setLat(newLat);
              setLng(newLng);
            }}
            heightClass="h-52"
          />
        </section>

        {/* Step 4: Details & Photo */}
        <section className="space-y-3 rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200/80">
          <h2 className="text-sm font-bold text-slate-900">
            4. Detalles rápidos y foto (opcional)
          </h2>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe brevemente qué ocurre, cuántas personas están afectadas o si hay heridos..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-red-500"
          />

          <div className="flex items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Camera className="h-4 w-4" />
              {photoFile ? 'Cambiar foto' : 'Adjuntar foto'}
            </button>
            {photoPreview && (
              <div className="relative flex items-center gap-2">
                <img
                  src={photoPreview}
                  alt="Vista previa"
                  className="h-11 w-11 rounded-lg object-cover ring-1 ring-slate-200"
                />
                <button
                  type="button"
                  onClick={() => {
                    setPhotoFile(null);
                    setPhotoPreview(null);
                  }}
                  className="rounded-full bg-slate-200 p-1 text-slate-600 hover:bg-slate-300"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>
        </section>

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </div>
        )}

        {/* SOS Trigger Button */}
        <div className="sticky bottom-2 z-20 space-y-2 rounded-2xl bg-white/95 p-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] shadow-xl ring-1 ring-slate-200 backdrop-blur-sm sm:bottom-3 sm:p-3">
          {countdown !== null ? (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-red-600 px-3.5 py-3 text-white sm:px-4">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <Clock className="h-5 w-5 shrink-0 animate-spin sm:h-6 sm:w-6" />
                <div>
                  <p className="text-xs font-bold sm:text-sm">
                    Enviando alerta en {countdown}...
                  </p>
                  <p className="text-[11px] text-red-100 sm:text-xs">
                    Destino: {selectedAgencies.map((a) => AGENCIES[a].shortName).join(' + ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={cancelCountdown}
                className="shrink-0 rounded-xl bg-white px-3.5 py-2 text-xs font-extrabold text-red-700 hover:bg-red-50 sm:px-4"
              >
                CANCELAR
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 sm:gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={startSosCountdown}
                className="sos-pulse flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-3.5 py-3.5 text-xs font-extrabold text-white shadow-lg transition hover:bg-red-700 disabled:opacity-60 sm:gap-2.5 sm:px-5 sm:py-4 sm:text-base"
              >
                <Send className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
                <span className="line-clamp-2 text-center leading-tight">
                  {submitting
                    ? 'ENVIANDO ALERTA...'
                    : `ENVIAR ALERTA A ${selectedAgencies
                        .map((a) => AGENCIES[a].shortName.toUpperCase())
                        .join(' + ')}`}
                </span>
              </button>
              <a
                href="tel:911"
                title="Llamada directa de respaldo 911"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-slate-900 text-white hover:bg-slate-800 sm:h-14 sm:w-14"
              >
                <PhoneCall className="h-5 w-5" />
              </a>
            </div>
          )}
        </div>
      </div>

      {showProfileModal && (
        <ProfileModal
          profile={profile}
          onSave={saveProfile}
          onClose={() => setShowProfileModal(false)}
        />
      )}
    </div>
  );
};
