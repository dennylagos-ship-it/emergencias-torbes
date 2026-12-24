import { io, Socket } from 'socket.io-client';
import type {
  AgencyId,
  AgencyMetrics,
  CitizenProfile,
  EmergencyPriority,
  EmergencyReport,
  EmergencyStatus,
  SupervisorSummary,
} from '../types';

const VALID_AGENCIES: AgencyId[] = [
  'proteccion_civil',
  'policia_municipal',
  'policia_estadal',
  'policia_nacional',
];

export const IS_DEMO_MODE =
  import.meta.env.VITE_DEMO_MODE === 'true' ||
  (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io'));

const DEMO_DB_KEY = 'torbes_demo_reports_v2';
const DEMO_CHANNEL_NAME = 'emergencias-torbes-demo-live';

function createDemoSeed(): EmergencyReport[] {
  const now = Date.now();
  return [
    {
      id: 'demo-torbes-1',
      code: 'TRB-1042',
      agencies: ['proteccion_civil', 'policia_nacional'],
      primaryAgency: 'proteccion_civil',
      category: 'Accidente de tránsito',
      priority: 'alta',
      description:
        'Colisión entre motocicleta y vehículo liviano cerca de la entrada de San Josecito. Conductor consciente con posible fractura, requiere atención prehospitalaria.',
      sector: 'Troncal 5 (Vía al Llano)',
      addressReference: 'Frente a la estación de servicio, sentido San Cristóbal',
      lat: 7.6501,
      lng: -72.2062,
      citizen: {
        name: 'Carlos Mendoza',
        cedula: 'V-19.452.310',
        phone: '0414-7123456',
      },
      status: 'en_camino',
      agencyStatuses: {
        proteccion_civil: 'en_camino',
        policia_nacional: 'recibida',
      },
      assignedUnits: {
        proteccion_civil: 'Unidad PC-02',
      },
      updates: [
        {
          id: 'demo-upd-1',
          agencyId: 'proteccion_civil',
          status: 'en_camino',
          unit: 'Unidad PC-02',
          note: 'Despacho de unidad PC-02 desde sede San Josecito. Tiempo estimado 4 minutos.',
          timestamp: new Date(now - 5 * 60 * 1000).toISOString(),
        },
      ],
      createdAt: new Date(now - 9 * 60 * 1000).toISOString(),
      updatedAt: new Date(now - 5 * 60 * 1000).toISOString(),
    },
    {
      id: 'demo-torbes-2',
      code: 'TRB-1043',
      agencies: ['proteccion_civil'],
      primaryAgency: 'proteccion_civil',
      category: 'Incendio / fuga de gas',
      priority: 'critica',
      description:
        'Olor fuerte a gas en bombona de 43 kg en patio trasero. Familia evacuada a la calle.',
      sector: 'San Josecito (Casco Central)',
      addressReference: 'Calle 4 con Carrera 2, casa rejas blancas',
      lat: 7.6524,
      lng: -72.2165,
      citizen: {
        name: 'María Fernanda Ruiz',
        cedula: 'V-22.881.904',
        phone: '0424-7654321',
      },
      status: 'nueva',
      agencyStatuses: {
        proteccion_civil: 'nueva',
      },
      assignedUnits: {},
      updates: [],
      createdAt: new Date(now - 3 * 60 * 1000).toISOString(),
      updatedAt: new Date(now - 3 * 60 * 1000).toISOString(),
    },
    {
      id: 'demo-torbes-3',
      code: 'TRB-1040',
      agencies: ['proteccion_civil'],
      primaryAgency: 'proteccion_civil',
      category: 'Emergencia médica / herido',
      priority: 'alta',
      description: 'Adulto mayor con caída en escaleras y herida en cabeza, consciente.',
      sector: 'El Palmar de la Copé (Palmar Viejo / Nuevo)',
      addressReference: 'Cerca de la cancha techada, casa esquina amarilla',
      lat: 7.6462,
      lng: -72.2215,
      citizen: {
        name: 'José Gregorio Ramírez',
        cedula: 'V-14.320.881',
        phone: '0416-7112233',
      },
      status: 'atendida',
      agencyStatuses: {
        proteccion_civil: 'atendida',
      },
      assignedUnits: {
        proteccion_civil: 'Unidad PC-01',
      },
      agencyObservations: {
        proteccion_civil:
          'Paciente estabilizado en el sitio, signos vitales normales, curación de herida superficial y traslado preventivo al ambulatorio de San Josecito.',
      },
      updates: [
        {
          id: 'demo-upd-3c',
          agencyId: 'proteccion_civil',
          status: 'atendida',
          unit: 'Unidad PC-01',
          note: 'Paciente estabilizado y trasladado al ambulatorio de San Josecito. Procedimiento culminado.',
          timestamp: new Date(now - 32 * 60 * 1000).toISOString(),
        },
        {
          id: 'demo-upd-3b',
          agencyId: 'proteccion_civil',
          status: 'en_sitio',
          unit: 'Unidad PC-01',
          note: 'Llegada de unidad PC-01 al sitio.',
          timestamp: new Date(now - 46 * 60 * 1000).toISOString(),
        },
        {
          id: 'demo-upd-3a',
          agencyId: 'proteccion_civil',
          status: 'en_camino',
          unit: 'Unidad PC-01',
          note: 'Despacho de unidad PC-01 hacia El Palmar.',
          timestamp: new Date(now - 51 * 60 * 1000).toISOString(),
        },
      ],
      createdAt: new Date(now - 54 * 60 * 1000).toISOString(),
      updatedAt: new Date(now - 32 * 60 * 1000).toISOString(),
    },
    {
      id: 'demo-torbes-4',
      code: 'TRB-1041',
      agencies: ['policia_municipal'],
      primaryAgency: 'policia_municipal',
      category: 'Alteración del orden público',
      priority: 'media',
      description: 'Riña frente a licorería en vía principal, sin armas visibles.',
      sector: 'Barrio Hugo Chávez Frías',
      addressReference: 'Avenida principal, 50 metros abajo de la parada',
      lat: 7.6471,
      lng: -72.2164,
      citizen: {
        name: 'Luis Alberto Zambrano',
        cedula: 'V-18.904.112',
        phone: '0414-7998877',
      },
      status: 'atendida',
      agencyStatuses: {
        policia_municipal: 'atendida',
      },
      assignedUnits: {
        policia_municipal: 'Patrulla PM-03',
      },
      agencyObservations: {
        policia_municipal:
          'Comisión controló la situación sin lesionados. Se realizó mediación y despeje preventivo del área.',
      },
      updates: [
        {
          id: 'demo-upd-4b',
          agencyId: 'policia_municipal',
          status: 'atendida',
          unit: 'Patrulla PM-03',
          note: 'Situación controlada sin lesionados. Procedimiento culminado.',
          timestamp: new Date(now - 18 * 60 * 1000).toISOString(),
        },
        {
          id: 'demo-upd-4a',
          agencyId: 'policia_municipal',
          status: 'en_camino',
          unit: 'Patrulla PM-03',
          note: 'Patrulla PM-03 despachada al sector.',
          timestamp: new Date(now - 30 * 60 * 1000).toISOString(),
        },
      ],
      createdAt: new Date(now - 34 * 60 * 1000).toISOString(),
      updatedAt: new Date(now - 18 * 60 * 1000).toISOString(),
    },
  ];
}

function loadDemoReports(): EmergencyReport[] {
  try {
    const raw = localStorage.getItem(DEMO_DB_KEY);
    if (!raw) {
      const seed = createDemoSeed();
      localStorage.setItem(DEMO_DB_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : createDemoSeed();
  } catch {
    return createDemoSeed();
  }
}

function saveDemoReports(list: EmergencyReport[]) {
  try {
    localStorage.setItem(DEMO_DB_KEY, JSON.stringify(list));
  } catch {}
}

function computeOverallStatus(report: EmergencyReport): EmergencyStatus {
  const statuses = report.agencies.map((a) => report.agencyStatuses[a] || 'nueva');
  if (statuses.every((s) => s === 'falsa_alarma')) return 'falsa_alarma';
  if (statuses.every((s) => s === 'atendida' || s === 'falsa_alarma')) return 'atendida';
  if (statuses.some((s) => s === 'en_sitio')) return 'en_sitio';
  if (statuses.some((s) => s === 'en_camino')) return 'en_camino';
  if (statuses.some((s) => s === 'recibida')) return 'recibida';
  return 'nueva';
}

// Lightweight BroadcastChannel + in-tab EventEmitter that mimics Socket.IO in Demo Mode
type EventHandler = (data: EmergencyReport) => void;

class DemoSocketBus {
  private listeners = new Map<string, Set<EventHandler>>();
  private channel: BroadcastChannel | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      this.channel = new BroadcastChannel(DEMO_CHANNEL_NAME);
      this.channel.onmessage = (ev) => {
        const { event, payload } = ev.data || {};
        if (event && payload) this.dispatchLocal(event, payload);
      };
    }
  }

  private dispatchLocal(event: string, payload: EmergencyReport) {
    const set = this.listeners.get(event);
    if (!set) return;
    set.forEach((fn) => fn(payload));
  }

  broadcast(event: string, payload: EmergencyReport) {
    this.dispatchLocal(event, payload);
    this.channel?.postMessage({ event, payload });
  }

  on(event: string, fn: EventHandler) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(fn);
  }

  off(event: string, fn: EventHandler) {
    this.listeners.get(event)?.delete(fn);
  }

  emit(_event: string, _arg?: unknown) {
    // Rooms are evaluated client-side in Demo Mode
  }
}

let socketInstance: Socket | null = null;
let demoBus: DemoSocketBus | null = null;

function getDemoBus(): DemoSocketBus {
  if (!demoBus) demoBus = new DemoSocketBus();
  return demoBus;
}

export function getSocket(): Socket {
  if (IS_DEMO_MODE) {
    return getDemoBus() as unknown as Socket;
  }
  if (!socketInstance) {
    socketInstance = io('/', {
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
  }
  return socketInstance;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
    reader.readAsDataURL(file);
  });
}

function computeDemoAgencyMetrics(agencyId: AgencyId, list: EmergencyReport[]): AgencyMetrics {
  const agencyReports = list.filter((r) => r.agencies.includes(agencyId));
  let nuevas = 0;
  let recibidas = 0;
  let enCamino = 0;
  let atendidas = 0;
  let falsasAlarmas = 0;
  const firstResponseMins: number[] = [];
  const resolutionMins: number[] = [];

  for (const rep of agencyReports) {
    const st = rep.agencyStatuses[agencyId] || rep.status;
    if (st === 'nueva') nuevas++;
    else if (st === 'recibida') recibidas++;
    else if (st === 'en_camino' || st === 'en_sitio') enCamino++;
    else if (st === 'atendida') atendidas++;
    else if (st === 'falsa_alarma') falsasAlarmas++;

    const createdMs = new Date(rep.createdAt).getTime();
    const agencyUpdates = [...rep.updates]
      .filter((u) => u.agencyId === agencyId)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    if (agencyUpdates.length > 0) {
      firstResponseMins.push(
        Math.max(0.5, (new Date(agencyUpdates[0].timestamp).getTime() - createdMs) / 60000)
      );
      const resUpd = agencyUpdates.find((u) => u.status === 'atendida');
      if (resUpd) {
        resolutionMins.push(
          Math.max(1, (new Date(resUpd.timestamp).getTime() - createdMs) / 60000)
        );
      }
    }
  }

  const validTotal = agencyReports.length - falsasAlarmas;
  const efectividadPct = validTotal > 0 ? Math.round((atendidas / validTotal) * 100) : 0;
  const avg = (arr: number[]) =>
    arr.length > 0 ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : null;

  return {
    agencyId,
    total: agencyReports.length,
    nuevas,
    recibidas,
    enCamino,
    atendidas,
    falsasAlarmas,
    efectividadPct,
    avgFirstResponseMin: avg(firstResponseMins),
    avgResolutionMin: avg(resolutionMins),
  };
}

export async function fetchAgencyEmergencies(agencyId: AgencyId): Promise<EmergencyReport[]> {
  if (IS_DEMO_MODE) {
    return loadDemoReports()
      .filter((r) => r.agencies.includes(agencyId))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  const res = await fetch(`/api/emergencies?agency=${encodeURIComponent(agencyId)}`);
  if (!res.ok) throw new Error('Error al cargar emergencias');
  return res.json();
}

export async function fetchReportsByIds(ids: string[]): Promise<EmergencyReport[]> {
  if (ids.length === 0) return [];
  if (IS_DEMO_MODE) {
    return loadDemoReports()
      .filter((r) => ids.includes(r.id))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
  const res = await fetch(`/api/emergencies?ids=${encodeURIComponent(ids.join(','))}`);
  if (!res.ok) throw new Error('Error al cargar historial');
  return res.json();
}

export async function fetchReportById(id: string): Promise<EmergencyReport> {
  if (IS_DEMO_MODE) {
    const found = loadDemoReports().find((r) => r.id === id);
    if (!found) throw new Error('Reporte no encontrado');
    return found;
  }
  const res = await fetch(`/api/emergencies/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error('Reporte no encontrado');
  return res.json();
}

export interface CreateEmergencyPayload {
  agencies: AgencyId[];
  category: string;
  priority: EmergencyPriority;
  description: string;
  sector: string;
  addressReference: string;
  lat: number;
  lng: number;
  citizen: CitizenProfile;
  photo?: File | null;
}

export async function createEmergency(payload: CreateEmergencyPayload): Promise<EmergencyReport> {
  if (IS_DEMO_MODE) {
    const reports = loadDemoReports();
    const nowIso = new Date().toISOString();
    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `demo-${Date.now()}`;
    const code = `TRB-${1044 + reports.length}`;
    const agencyStatuses: Partial<Record<AgencyId, EmergencyStatus>> = {};
    for (const a of payload.agencies) agencyStatuses[a] = 'nueva';

    let photoUrl: string | undefined;
    if (payload.photo) {
      try {
        photoUrl = await fileToDataUrl(payload.photo);
      } catch {}
    }

    const created: EmergencyReport = {
      id,
      code,
      agencies: payload.agencies,
      primaryAgency: payload.agencies[0],
      category: payload.category,
      priority: payload.priority,
      description: payload.description,
      sector: payload.sector,
      addressReference: payload.addressReference,
      lat: payload.lat,
      lng: payload.lng,
      citizen: payload.citizen,
      photoUrl,
      status: 'nueva',
      agencyStatuses,
      assignedUnits: {},
      updates: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    reports.unshift(created);
    saveDemoReports(reports);
    getDemoBus().broadcast('emergency:new', created);
    return created;
  }

  const formData = new FormData();
  formData.append('agencies', JSON.stringify(payload.agencies));
  formData.append('category', payload.category);
  formData.append('priority', payload.priority);
  formData.append('description', payload.description);
  formData.append('sector', payload.sector);
  formData.append('addressReference', payload.addressReference);
  formData.append('lat', String(payload.lat));
  formData.append('lng', String(payload.lng));
  formData.append('citizenName', payload.citizen.name);
  formData.append('citizenCedula', payload.citizen.cedula);
  formData.append('citizenPhone', payload.citizen.phone);
  if (payload.citizen.emergencyContact) {
    formData.append('citizenEmergencyContact', payload.citizen.emergencyContact);
  }
  if (payload.photo) {
    formData.append('photo', payload.photo);
  }

  const res = await fetch('/api/emergencies', {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'No se pudo enviar la alerta');
  }
  return res.json();
}

export async function updateEmergencyStatus(params: {
  id: string;
  agencyId: AgencyId;
  status: EmergencyStatus;
  unit?: string;
  note?: string;
  observations?: string;
}): Promise<EmergencyReport> {
  if (IS_DEMO_MODE) {
    const reports = loadDemoReports();
    const report = reports.find((r) => r.id === params.id);
    if (!report) throw new Error('Reporte no encontrado');

    const nowIso = new Date().toISOString();
    report.agencyStatuses[params.agencyId] = params.status;
    if (params.unit) report.assignedUnits[params.agencyId] = params.unit;
    if (params.observations && params.observations.trim()) {
      if (!report.agencyObservations) report.agencyObservations = {};
      report.agencyObservations[params.agencyId] = params.observations.trim();
    }
    report.status = computeOverallStatus(report);
    report.updatedAt = nowIso;

    const defaultNote =
      params.status === 'recibida'
        ? 'Recepción confirmada por el operador de guardia.'
        : params.status === 'en_camino'
          ? `Despacho de unidad ${params.unit || report.assignedUnits[params.agencyId] || 'de respuesta'} hacia el sitio.`
          : params.status === 'en_sitio'
            ? `Llegada de unidad ${params.unit || report.assignedUnits[params.agencyId] || ''} al sitio de la emergencia.`
            : params.status === 'atendida'
              ? 'Procedimiento culminado satisfactoriamente.'
              : 'Reporte marcado como falsa alarma.';

    report.updates.unshift({
      id: `upd-${Date.now()}`,
      agencyId: params.agencyId,
      status: params.status,
      unit: params.unit || report.assignedUnits[params.agencyId],
      note: params.note?.trim() || params.observations?.trim() || defaultNote,
      timestamp: nowIso,
    });

    saveDemoReports(reports);
    getDemoBus().broadcast('emergency:updated', report);
    return report;
  }

  const res = await fetch(`/api/emergencies/${encodeURIComponent(params.id)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agencyId: params.agencyId,
      status: params.status,
      unit: params.unit,
      note: params.note,
      observations: params.observations,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Error al actualizar estado');
  }
  return res.json();
}

export async function requestAgencySupport(params: {
  id: string;
  fromAgencyId: AgencyId;
  targetAgencyId: AgencyId;
  note?: string;
}): Promise<EmergencyReport> {
  if (IS_DEMO_MODE) {
    const reports = loadDemoReports();
    const report = reports.find((r) => r.id === params.id);
    if (!report) throw new Error('Reporte no encontrado');
    if (!report.agencies.includes(params.targetAgencyId)) {
      const nowIso = new Date().toISOString();
      report.agencies.push(params.targetAgencyId);
      report.agencyStatuses[params.targetAgencyId] = 'nueva';
      report.updatedAt = nowIso;
      report.updates.unshift({
        id: `sup-${Date.now()}`,
        agencyId: params.fromAgencyId,
        status: report.agencyStatuses[params.fromAgencyId] || 'recibida',
        note: params.note || 'Se solicitó apoyo directo a otro organismo.',
        timestamp: nowIso,
      });
      saveDemoReports(reports);
      getDemoBus().broadcast('emergency:new', report);
      getDemoBus().broadcast('emergency:updated', report);
    }
    return report;
  }

  const res = await fetch(`/api/emergencies/${encodeURIComponent(params.id)}/support`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fromAgencyId: params.fromAgencyId,
      targetAgencyId: params.targetAgencyId,
      note: params.note,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Error al solicitar apoyo');
  }
  return res.json();
}

export async function fetchSupervisorMetrics(
  agencyId?: AgencyId
): Promise<SupervisorSummary> {
  if (IS_DEMO_MODE) {
    const allReports = loadDemoReports();
    const scope: 'all' | AgencyId = agencyId || 'all';
    const scopedReports = (
      scope === 'all' ? allReports : allReports.filter((r) => r.agencies.includes(scope))
    ).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const targetAgencies = scope === 'all' ? VALID_AGENCIES : [scope];
    const byAgency = targetAgencies.map((a) => computeDemoAgencyMetrics(a, allReports));

    let nuevas = 0;
    let enCamino = 0;
    let atendidas = 0;
    let falsasAlarmas = 0;
    let activas = 0;
    const firstResponseMins: number[] = [];
    const resolutionMins: number[] = [];
    const sectorMap = new Map<string, { count: number; active: number }>();
    const categoryMap = new Map<string, number>();

    for (const rep of scopedReports) {
      const st = scope === 'all' ? rep.status : rep.agencyStatuses[scope] || rep.status;
      if (st === 'nueva') nuevas++;
      if (st === 'en_camino' || st === 'en_sitio') enCamino++;
      if (st === 'atendida') atendidas++;
      if (st === 'falsa_alarma') falsasAlarmas++;
      if (st !== 'atendida' && st !== 'falsa_alarma') activas++;

      const sec = sectorMap.get(rep.sector) || { count: 0, active: 0 };
      sec.count++;
      if (st !== 'atendida' && st !== 'falsa_alarma') sec.active++;
      sectorMap.set(rep.sector, sec);

      categoryMap.set(rep.category, (categoryMap.get(rep.category) || 0) + 1);

      const createdMs = new Date(rep.createdAt).getTime();
      const relevantUpdates = [...rep.updates]
        .filter((u) => (scope === 'all' ? true : u.agencyId === scope))
        .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

      if (relevantUpdates.length > 0) {
        firstResponseMins.push(
          Math.max(0.5, (new Date(relevantUpdates[0].timestamp).getTime() - createdMs) / 60000)
        );
        const resUpd = relevantUpdates.find((u) => u.status === 'atendida');
        if (resUpd) {
          resolutionMins.push(
            Math.max(1, (new Date(resUpd.timestamp).getTime() - createdMs) / 60000)
          );
        }
      }
    }

    const validTotal = scopedReports.length - falsasAlarmas;
    const efectividadPct = validTotal > 0 ? Math.round((atendidas / validTotal) * 100) : 0;
    const avg = (arr: number[]) =>
      arr.length > 0 ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : null;

    return {
      scope,
      generatedAt: new Date().toISOString(),
      totals: {
        total: scopedReports.length,
        activas,
        nuevas,
        enCamino,
        atendidas,
        falsasAlarmas,
        efectividadPct,
        avgFirstResponseMin: avg(firstResponseMins),
        avgResolutionMin: avg(resolutionMins),
      },
      byAgency,
      bySector: Array.from(sectorMap.entries())
        .map(([sector, v]) => ({ sector, count: v.count, active: v.active }))
        .sort((a, b) => b.count - a.count),
      byCategory: Array.from(categoryMap.entries())
        .map(([category, count]) => ({ category, count }))
        .sort((a, b) => b.count - a.count),
      reports: scopedReports,
    };
  }

  const query = agencyId ? `?agency=${encodeURIComponent(agencyId)}` : '';
  const res = await fetch(`/api/supervisor/metrics${query}`);
  if (!res.ok) throw new Error('Error al cargar métricas de supervisión');
  return res.json();
}
