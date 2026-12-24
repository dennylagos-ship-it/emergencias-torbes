export type AgencyId =
  | 'proteccion_civil'
  | 'policia_municipal'
  | 'policia_estadal'
  | 'policia_nacional';

export type EmergencyStatus =
  | 'nueva'
  | 'recibida'
  | 'en_camino'
  | 'en_sitio'
  | 'atendida'
  | 'falsa_alarma';

export type EmergencyPriority = 'critica' | 'alta' | 'media';

export interface CitizenProfile {
  name: string;
  cedula: string;
  phone: string;
  emergencyContact?: string;
}

export interface AgencyUpdate {
  id: string;
  agencyId: AgencyId;
  status: EmergencyStatus;
  note: string;
  unit?: string;
  timestamp: string;
}

export interface EmergencyReport {
  id: string;
  code: string;
  agencies: AgencyId[];
  primaryAgency: AgencyId;
  category: string;
  priority: EmergencyPriority;
  description: string;
  sector: string;
  addressReference: string;
  lat: number;
  lng: number;
  citizen: CitizenProfile;
  photoUrl?: string;
  status: EmergencyStatus;
  agencyStatuses: Partial<Record<AgencyId, EmergencyStatus>>;
  assignedUnits: Partial<Record<AgencyId, string>>;
  agencyObservations?: Partial<Record<AgencyId, string>>;
  updates: AgencyUpdate[];
  createdAt: string;
  updatedAt: string;
}

export interface AgencyConfig {
  id: AgencyId;
  name: string;
  shortName: string;
  subtitle: string;
  logoUrl: string;
  phone: string;
  pin: string;
  colorHex: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
  badgeClass: string;
  quickCategories: string[];
  defaultUnitPrefix: string;
}

export interface AgencyMetrics {
  agencyId: AgencyId;
  total: number;
  nuevas: number;
  recibidas: number;
  enCamino: number;
  atendidas: number;
  falsasAlarmas: number;
  efectividadPct: number;
  avgFirstResponseMin: number | null;
  avgResolutionMin: number | null;
}

export interface SupervisorSummary {
  scope: 'all' | AgencyId;
  generatedAt: string;
  totals: {
    total: number;
    activas: number;
    nuevas: number;
    enCamino: number;
    atendidas: number;
    falsasAlarmas: number;
    efectividadPct: number;
    avgFirstResponseMin: number | null;
    avgResolutionMin: number | null;
  };
  byAgency: AgencyMetrics[];
  bySector: Array<{ sector: string; count: number; active: number }>;
  byCategory: Array<{ category: string; count: number }>;
  reports: EmergencyReport[];
}
