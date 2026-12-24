import { AgencyConfig, AgencyId, EmergencyPriority, EmergencyStatus } from '../types';

export const TORBES_CENTER: [number, number] = [7.6517, -72.2156];

export interface TorbesSector {
  name: string;
  group: 'Capital' | 'Urbanizaciones' | 'Barrios y Sectores' | 'Aldeas y Centros Poblados';
  lat: number;
  lng: number;
}

export const TORBES_SECTORS: TorbesSector[] = [
  // Capital
  { name: 'San Josecito (Casco Central)', group: 'Capital', lat: 7.6517, lng: -72.2156 },
  { name: 'San Josecito I', group: 'Capital', lat: 7.6528, lng: -72.2168 },
  { name: 'San Josecito II', group: 'Capital', lat: 7.6504, lng: -72.2145 },
  { name: 'San Josecito Parte Alta', group: 'Capital', lat: 7.6542, lng: -72.2182 },
  { name: 'San Josecito Parte Baja', group: 'Capital', lat: 7.6488, lng: -72.2124 },

  // Urbanizaciones
  { name: 'Urb. César Morales Carrero (Etapas I–V)', group: 'Urbanizaciones', lat: 7.6534, lng: -72.2138 },
  { name: 'Urb. Luisa Teresa Pacheco', group: 'Urbanizaciones', lat: 7.6511, lng: -72.2185 },
  { name: 'Urb. Juan Pablo II', group: 'Urbanizaciones', lat: 7.6496, lng: -72.2169 },
  { name: 'Urb. Terrazas del Palmar (I y II)', group: 'Urbanizaciones', lat: 7.6458, lng: -72.2208 },
  { name: 'Urb. La Floresta (I y II)', group: 'Urbanizaciones', lat: 7.6552, lng: -72.2148 },
  { name: 'Urb. Fe, Esperanza y Lucha', group: 'Urbanizaciones', lat: 7.6521, lng: -72.2196 },

  // Barrios y Sectores
  { name: 'Sector Pedro Humberto Duque (Sectores A–I)', group: 'Barrios y Sectores', lat: 7.6509, lng: -72.2116 },
  { name: 'Barrio Los Próceres', group: 'Barrios y Sectores', lat: 7.6539, lng: -72.2161 },
  { name: 'Barrio Un Solo Pueblo', group: 'Barrios y Sectores', lat: 7.6476, lng: -72.2152 },
  { name: 'Barrio Walter Márquez', group: 'Barrios y Sectores', lat: 7.6485, lng: -72.2179 },
  { name: 'Barrio Simón Bolívar', group: 'Barrios y Sectores', lat: 7.6525, lng: -72.2122 },
  { name: 'Barrio Hugo Chávez Frías', group: 'Barrios y Sectores', lat: 7.6471, lng: -72.2164 },
  { name: 'Barrio Nuevo', group: 'Barrios y Sectores', lat: 7.6492, lng: -72.2134 },
  { name: 'El Tambo / El Templo', group: 'Barrios y Sectores', lat: 7.6561, lng: -72.2175 },
  { name: 'Sector Las Minas', group: 'Barrios y Sectores', lat: 7.6442, lng: -72.2165 },

  // Aldeas, Centros Poblados y Vías
  { name: 'El Palmar de la Copé (Palmar Viejo / Nuevo)', group: 'Aldeas y Centros Poblados', lat: 7.6462, lng: -72.2215 },
  { name: 'El Palmar Ramireño', group: 'Aldeas y Centros Poblados', lat: 7.6425, lng: -72.2232 },
  { name: 'El Corozo', group: 'Aldeas y Centros Poblados', lat: 7.6745, lng: -72.2268 },
  { name: 'Vega de Aza', group: 'Aldeas y Centros Poblados', lat: 7.6388, lng: -72.2089 },
  { name: 'Agua Dulce', group: 'Aldeas y Centros Poblados', lat: 7.6574, lng: -72.2112 },
  { name: 'La Palmita', group: 'Aldeas y Centros Poblados', lat: 7.6431, lng: -72.2141 },
  { name: 'El Encanto', group: 'Aldeas y Centros Poblados', lat: 7.6408, lng: -72.2176 },
  { name: 'Ventanas', group: 'Aldeas y Centros Poblados', lat: 7.6365, lng: -72.2151 },
  { name: 'Aldea Las Mercedes', group: 'Aldeas y Centros Poblados', lat: 7.6624, lng: -72.2218 },
  { name: 'Troncal 5 (Vía al Llano)', group: 'Aldeas y Centros Poblados', lat: 7.6501, lng: -72.2062 },
  { name: 'Otro sector del Municipio Torbes', group: 'Aldeas y Centros Poblados', lat: 7.6517, lng: -72.2156 },
];

export const AGENCIES: Record<AgencyId, AgencyConfig> = {
  proteccion_civil: {
    id: 'proteccion_civil',
    name: 'Protección Civil Torbes',
    shortName: 'Protección Civil',
    subtitle: 'Emergencias médicas, incendios, rescates, lluvias y vialidad',
    logoUrl: `${import.meta.env.BASE_URL}logos/proteccion_civil.png`,
    phone: '911',
    pin: '1111',
    colorHex: '#EA580C',
    bgClass: 'bg-orange-600 hover:bg-orange-700',
    borderClass: 'border-orange-500',
    textClass: 'text-orange-600',
    badgeClass: 'bg-orange-100 text-orange-800 border-orange-200',
    quickCategories: [
      'Emergencia médica / herido',
      'Incendio / fuga de gas',
      'Accidente de tránsito',
      'Deslizamiento / derrumbe',
      'Inundación / crecida de quebrada',
      'Árbol o poste caído',
      'Traslado urgente / ambulancia',
      'Persona atrapada / rescate',
    ],
    defaultUnitPrefix: 'Unidad PC-',
  },
  policia_municipal: {
    id: 'policia_municipal',
    name: 'Policía Municipal de Torbes',
    shortName: 'Policía Municipal',
    subtitle: 'Seguridad local, robos, violencia y convivencia en Torbes',
    logoUrl: `${import.meta.env.BASE_URL}logos/policia_municipal.jpg`,
    phone: '911',
    pin: '2222',
    colorHex: '#0284C7',
    bgClass: 'bg-sky-600 hover:bg-sky-700',
    borderClass: 'border-sky-500',
    textClass: 'text-sky-600',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
    quickCategories: [
      'Robo en curso',
      'Violencia doméstica',
      'Alteración del orden público',
      'Persona sospechosa / amenaza',
      'Riña / agresión en vía pública',
    ],
    defaultUnitPrefix: 'Patrulla PM-',
  },
  policia_estadal: {
    id: 'policia_estadal',
    name: 'Policía Estadal (Politáchira)',
    shortName: 'Policía Estadal',
    subtitle: 'Patrullaje estadal, delitos y respaldo de seguridad',
    logoUrl: `${import.meta.env.BASE_URL}logos/policia_estadal.jpg`,
    phone: '911',
    pin: '3333',
    colorHex: '#1D4ED8',
    bgClass: 'bg-blue-700 hover:bg-blue-800',
    borderClass: 'border-blue-600',
    textClass: 'text-blue-700',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
    quickCategories: [
      'Robo / atraco armado',
      'Violencia o amenaza grave',
      'Hurto en vivienda o comercio',
      'Persona desaparecida / auxilio',
      'Alteración del orden público',
    ],
    defaultUnitPrefix: 'Patrulla PE-',
  },
  policia_nacional: {
    id: 'policia_nacional',
    name: 'Policía Nacional Bolivariana (PNB)',
    shortName: 'Policía Nacional',
    subtitle: 'Seguridad ciudadana, tránsito en Troncal 5 y orden público',
    logoUrl: `${import.meta.env.BASE_URL}logos/policia_nacional.png`,
    phone: '911',
    pin: '4444',
    colorHex: '#4338CA',
    bgClass: 'bg-indigo-700 hover:bg-indigo-800',
    borderClass: 'border-indigo-600',
    textClass: 'text-indigo-700',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    quickCategories: [
      'Accidente vial / Tránsito (Troncal 5)',
      'Robo en curso',
      'Vehículo sospechoso / fuga',
      'Violencia doméstica',
      'Alteración del orden público',
    ],
    defaultUnitPrefix: 'Patrulla PNB-',
  },
};

export const AGENCY_LIST: AgencyConfig[] = [
  AGENCIES.proteccion_civil,
  AGENCIES.policia_municipal,
  AGENCIES.policia_estadal,
  AGENCIES.policia_nacional,
];

export const STATUS_META: Record<
  EmergencyStatus,
  { label: string; color: string; dotColor: string; step: number }
> = {
  nueva: {
    label: 'Alerta Enviada',
    color: 'bg-red-100 text-red-800 border-red-200',
    dotColor: 'bg-red-500',
    step: 1,
  },
  recibida: {
    label: 'Recepción',
    color: 'bg-amber-100 text-amber-800 border-amber-200',
    dotColor: 'bg-amber-500',
    step: 2,
  },
  en_camino: {
    label: 'Despacho de Unidad',
    color: 'bg-blue-100 text-blue-800 border-blue-200',
    dotColor: 'bg-blue-500',
    step: 3,
  },
  en_sitio: {
    label: 'Llegada al Sitio',
    color: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    dotColor: 'bg-indigo-500',
    step: 4,
  },
  atendida: {
    label: 'Procedimiento Culminado',
    color: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    dotColor: 'bg-emerald-500',
    step: 5,
  },
  falsa_alarma: {
    label: 'Falsa Alarma',
    color: 'bg-slate-200 text-slate-700 border-slate-300',
    dotColor: 'bg-slate-500',
    step: 5,
  },
};

export const PRIORITY_META: Record<
  EmergencyPriority,
  { label: string; color: string }
> = {
  critica: {
    label: 'Crítica (Riesgo vital)',
    color: 'bg-red-600 text-white',
  },
  alta: {
    label: 'Alta (Urgente)',
    color: 'bg-amber-500 text-slate-950',
  },
  media: {
    label: 'Media (Asistencia)',
    color: 'bg-sky-600 text-white',
  },
};
