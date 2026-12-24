import { io, Socket } from 'socket.io-client';
import type {
  AgencyId,
  CitizenProfile,
  EmergencyPriority,
  EmergencyReport,
  EmergencyStatus,
  SupervisorSummary,
} from '../types';

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io('/', {
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
  }
  return socketInstance;
}

export async function fetchAgencyEmergencies(agencyId: AgencyId): Promise<EmergencyReport[]> {
  const res = await fetch(`/api/emergencies?agency=${encodeURIComponent(agencyId)}`);
  if (!res.ok) throw new Error('Error al cargar emergencias');
  return res.json();
}

export async function fetchReportsByIds(ids: string[]): Promise<EmergencyReport[]> {
  if (ids.length === 0) return [];
  const res = await fetch(`/api/emergencies?ids=${encodeURIComponent(ids.join(','))}`);
  if (!res.ok) throw new Error('Error al cargar historial');
  return res.json();
}

export async function fetchReportById(id: string): Promise<EmergencyReport> {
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
  const query = agencyId ? `?agency=${encodeURIComponent(agencyId)}` : '';
  const res = await fetch(`/api/supervisor/metrics${query}`);
  if (!res.ok) throw new Error('Error al cargar métricas de supervisión');
  return res.json();
}
