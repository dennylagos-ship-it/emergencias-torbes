import express from 'express';
import http from 'http';
import cors from 'cors';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Server } from 'socket.io';
import type {
  AgencyId,
  AgencyMetrics,
  EmergencyPriority,
  EmergencyReport,
  EmergencyStatus,
  SupervisorSummary,
} from '../src/types.ts';

const PORT = Number(process.env.PORT || 3001);
const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'emergencies.json');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const VALID_AGENCIES: AgencyId[] = [
  'proteccion_civil',
  'policia_municipal',
  'policia_estadal',
  'policia_nacional',
];

function normalizeAgencyId(id: string): AgencyId {
  if (VALID_AGENCIES.includes(id as AgencyId)) return id as AgencyId;
  if (id === 'policia') return 'policia_municipal';
  return 'proteccion_civil';
}

function createSeedData(): EmergencyReport[] {
  const now = Date.now();
  return [
    {
      id: 'seed-torbes-1',
      code: 'TRB-1042',
      agencies: ['proteccion_civil', 'policia_nacional'],
      primaryAgency: 'proteccion_civil',
      category: 'Accidente de tránsito',
      priority: 'alta',
      description: 'Colisión entre motocicleta y vehículo liviano cerca de la entrada de San Josecito. Conductor consciente con posible fractura, requiere atención prehospitalaria.',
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
          id: 'upd-1',
          agencyId: 'proteccion_civil',
          status: 'en_camino',
          unit: 'Unidad PC-02',
          note: 'Unidad PC-02 despachada desde sede San Josecito. Tiempo estimado 5 minutos.',
          timestamp: new Date(now - 6 * 60 * 1000).toISOString(),
        },
      ],
      createdAt: new Date(now - 11 * 60 * 1000).toISOString(),
      updatedAt: new Date(now - 6 * 60 * 1000).toISOString(),
    },
    {
      id: 'seed-torbes-2',
      code: 'TRB-1043',
      agencies: ['proteccion_civil'],
      primaryAgency: 'proteccion_civil',
      category: 'Incendio / fuga de gas',
      priority: 'critica',
      description: 'Olor fuerte a gas en bombona de 43 kg en patio trasero. Familia evacuada a la calle.',
      sector: 'San Josecito (Capital)',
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
  ];
}

function loadReports(): EmergencyReport[] {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const seed = createSeedData();
      saveReports(seed);
      return seed;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Migrar reportes antiguos de bomberos/salud hacia proteccion_civil
    let migrated = false;
    const normalized: EmergencyReport[] = parsed.map((rep) => {
      const nextAgencies = Array.from(
        new Set((rep.agencies || []).map((a: string) => normalizeAgencyId(a)))
      ) as AgencyId[];
      const nextPrimary = normalizeAgencyId(rep.primaryAgency || nextAgencies[0] || 'proteccion_civil');
      if (
        JSON.stringify(nextAgencies) !== JSON.stringify(rep.agencies) ||
        nextPrimary !== rep.primaryAgency
      ) {
        migrated = true;
      }
      const nextStatuses: Partial<Record<AgencyId, EmergencyStatus>> = {};
      for (const a of nextAgencies) {
        nextStatuses[a] = rep.agencyStatuses?.[a] || rep.status || 'nueva';
      }
      const nextUnits: Partial<Record<AgencyId, string>> = {};
      for (const a of nextAgencies) {
        if (rep.assignedUnits?.[a]) nextUnits[a] = rep.assignedUnits[a];
      }
      const nextUpdates = (rep.updates || []).map((u: { agencyId: string }) => ({
        ...u,
        agencyId: normalizeAgencyId(u.agencyId),
      }));
      return {
        ...rep,
        agencies: nextAgencies,
        primaryAgency: nextPrimary,
        agencyStatuses: nextStatuses,
        assignedUnits: nextUnits,
        updates: nextUpdates,
      };
    });
    if (migrated) saveReports(normalized);
    return normalized;
  } catch {
    return [];
  }
}

function saveReports(reports: EmergencyReport[]) {
  fs.writeFileSync(DB_FILE, JSON.stringify(reports, null, 2), 'utf-8');
}

let reports: EmergencyReport[] = loadReports();

function computeOverallStatus(report: EmergencyReport): EmergencyStatus {
  const statuses = report.agencies.map((a) => report.agencyStatuses[a] || 'nueva');
  if (statuses.every((s) => s === 'falsa_alarma')) return 'falsa_alarma';
  if (statuses.every((s) => s === 'atendida' || s === 'falsa_alarma')) return 'atendida';
  if (statuses.some((s) => s === 'en_sitio')) return 'en_sitio';
  if (statuses.some((s) => s === 'en_camino')) return 'en_camino';
  if (statuses.some((s) => s === 'recibida')) return 'recibida';
  return 'nueva';
}

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PATCH'],
  },
});

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOADS_DIR));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
});

io.on('connection', (socket) => {
  socket.on('join:agency', (agencyId: string) => {
    if (VALID_AGENCIES.includes(agencyId as AgencyId)) {
      socket.join(`agency:${agencyId}`);
    }
  });

  socket.on('leave:agency', (agencyId: string) => {
    socket.leave(`agency:${agencyId}`);
  });

  socket.on('join:report', (reportId: string) => {
    if (typeof reportId === 'string' && reportId.length > 0) {
      socket.join(`report:${reportId}`);
    }
  });

  socket.on('leave:report', (reportId: string) => {
    socket.leave(`report:${reportId}`);
  });

  socket.on('join:supervisor', () => {
    socket.join('supervisor:all');
  });

  socket.on('leave:supervisor', () => {
    socket.leave('supervisor:all');
  });
});

function computeAgencyMetrics(agencyId: AgencyId, list: EmergencyReport[]): AgencyMetrics {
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
      const firstMs = new Date(agencyUpdates[0].timestamp).getTime();
      const diffMin = Math.max(0.5, (firstMs - createdMs) / 60000);
      firstResponseMins.push(diffMin);

      const resolvedUpd = agencyUpdates.find((u) => u.status === 'atendida');
      if (resolvedUpd) {
        const resMs = new Date(resolvedUpd.timestamp).getTime();
        resolutionMins.push(Math.max(1, (resMs - createdMs) / 60000));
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

app.get('/api/supervisor/metrics', (req, res) => {
  const agencyParam = req.query.agency as AgencyId | undefined;
  const scope: 'all' | AgencyId =
    agencyParam && VALID_AGENCIES.includes(agencyParam) ? agencyParam : 'all';

  const scopedReports = (
    scope === 'all' ? reports : reports.filter((r) => r.agencies.includes(scope))
  ).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const targetAgencies = scope === 'all' ? VALID_AGENCIES : [scope];
  const byAgency = targetAgencies.map((a) => computeAgencyMetrics(a, reports));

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

  const summary: SupervisorSummary = {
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

  res.json(summary);
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'emergencias-torbes', count: reports.length });
});

app.get('/api/emergencies', (req, res) => {
  const agency = req.query.agency as AgencyId | undefined;
  const ids = typeof req.query.ids === 'string' ? req.query.ids.split(',').filter(Boolean) : null;

  let filtered = reports;
  if (agency && VALID_AGENCIES.includes(agency)) {
    filtered = filtered.filter((r) => r.agencies.includes(agency));
  } else if (ids) {
    filtered = filtered.filter((r) => ids.includes(r.id));
  }

  const sorted = [...filtered].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  res.json(sorted);
});

app.get('/api/emergencies/:id', (req, res) => {
  const report = reports.find((r) => r.id === req.params.id);
  if (!report) {
    res.status(404).json({ error: 'Reporte no encontrado' });
    return;
  }
  res.json(report);
});

app.post('/api/emergencies', upload.single('photo'), (req, res) => {
  try {
    const rawAgencies = req.body.agencies;
    let parsedAgencies: AgencyId[] = [];
    if (Array.isArray(rawAgencies)) {
      parsedAgencies = rawAgencies;
    } else if (typeof rawAgencies === 'string') {
      try {
        parsedAgencies = JSON.parse(rawAgencies);
      } catch {
        parsedAgencies = rawAgencies.split(',') as AgencyId[];
      }
    }

    const agencies = Array.from(
      new Set(parsedAgencies.filter((a): a is AgencyId => VALID_AGENCIES.includes(a)))
    );

    if (agencies.length === 0) {
      res.status(400).json({ error: 'Debes seleccionar al menos un organismo.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const id = crypto.randomUUID();
    const codeNum = 1044 + reports.length;
    const code = `TRB-${codeNum}`;

    const agencyStatuses: Partial<Record<AgencyId, EmergencyStatus>> = {};
    for (const a of agencies) {
      agencyStatuses[a] = 'nueva';
    }

    const lat = Number(req.body.lat) || 7.6517;
    const lng = Number(req.body.lng) || -72.2156;
    const priority = (['critica', 'alta', 'media'].includes(req.body.priority)
      ? req.body.priority
      : 'alta') as EmergencyPriority;

    const newReport: EmergencyReport = {
      id,
      code,
      agencies,
      primaryAgency: agencies[0],
      category: String(req.body.category || 'Emergencia general').trim(),
      priority,
      description: String(req.body.description || '').trim(),
      sector: String(req.body.sector || 'San Josecito (Capital)').trim(),
      addressReference: String(req.body.addressReference || '').trim(),
      lat,
      lng,
      citizen: {
        name: String(req.body.citizenName || 'Ciudadano Anónimo').trim(),
        cedula: String(req.body.citizenCedula || 'No indicada').trim(),
        phone: String(req.body.citizenPhone || 'No indicado').trim(),
        emergencyContact: req.body.citizenEmergencyContact
          ? String(req.body.citizenEmergencyContact).trim()
          : undefined,
      },
      photoUrl: req.file ? `/uploads/${req.file.filename}` : undefined,
      status: 'nueva',
      agencyStatuses,
      assignedUnits: {},
      updates: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    reports.unshift(newReport);
    saveReports(reports);

    // Enrutamiento directo: solo los organismos seleccionados reciben esta alerta
    for (const agencyId of agencies) {
      io.to(`agency:${agencyId}`).emit('emergency:new', newReport);
    }
    io.to('supervisor:all').emit('emergency:new', newReport);

    res.status(201).json(newReport);
  } catch (err) {
    console.error('Error creando emergencia:', err);
    res.status(500).json({ error: 'No se pudo registrar la emergencia.' });
  }
});

app.patch('/api/emergencies/:id/status', (req, res) => {
  const report = reports.find((r) => r.id === req.params.id);
  if (!report) {
    res.status(404).json({ error: 'Reporte no encontrado' });
    return;
  }

  const agencyId = req.body.agencyId as AgencyId;
  const status = req.body.status as EmergencyStatus;
  const note = String(req.body.note || '').trim();
  const observations = typeof req.body.observations === 'string' ? req.body.observations.trim() : undefined;
  const unit = req.body.unit ? String(req.body.unit).trim() : undefined;

  if (!VALID_AGENCIES.includes(agencyId) || !report.agencies.includes(agencyId)) {
    res.status(400).json({ error: 'Organismo no autorizado para este reporte.' });
    return;
  }

  const validStatuses: EmergencyStatus[] = [
    'nueva',
    'recibida',
    'en_camino',
    'en_sitio',
    'atendida',
    'falsa_alarma',
  ];
  if (!validStatuses.includes(status)) {
    res.status(400).json({ error: 'Estado inválido.' });
    return;
  }

  const nowIso = new Date().toISOString();
  report.agencyStatuses[agencyId] = status;
  if (unit) {
    report.assignedUnits[agencyId] = unit;
  }
  if (observations !== undefined && observations.length > 0) {
    if (!report.agencyObservations) report.agencyObservations = {};
    report.agencyObservations[agencyId] = observations;
  }
  report.status = computeOverallStatus(report);
  report.updatedAt = nowIso;

  const defaultNote =
    status === 'recibida'
      ? 'Recepción confirmada por el operador de guardia.'
      : status === 'en_camino'
        ? `Despacho de unidad ${unit || report.assignedUnits[agencyId] || 'de respuesta'} hacia el sitio.`
        : status === 'en_sitio'
          ? `Llegada de unidad ${unit || report.assignedUnits[agencyId] || ''} al sitio de la emergencia.`
          : status === 'atendida'
            ? 'Procedimiento culminado satisfactoriamente.'
            : 'Reporte marcado como falsa alarma.';

  report.updates.unshift({
    id: crypto.randomUUID(),
    agencyId,
    status,
    unit: unit || report.assignedUnits[agencyId],
    note: note || observations || defaultNote,
    timestamp: nowIso,
  });

  saveReports(reports);

  for (const a of report.agencies) {
    io.to(`agency:${a}`).emit('emergency:updated', report);
  }
  io.to(`report:${report.id}`).emit('emergency:updated', report);
  io.to('supervisor:all').emit('emergency:updated', report);

  res.json(report);
});

app.post('/api/emergencies/:id/support', (req, res) => {
  const report = reports.find((r) => r.id === req.params.id);
  if (!report) {
    res.status(404).json({ error: 'Reporte no encontrado' });
    return;
  }

  const fromAgencyId = req.body.fromAgencyId as AgencyId;
  const targetAgencyId = req.body.targetAgencyId as AgencyId;
  const note = String(req.body.note || '').trim();

  if (
    !VALID_AGENCIES.includes(fromAgencyId) ||
    !VALID_AGENCIES.includes(targetAgencyId) ||
    !report.agencies.includes(fromAgencyId)
  ) {
    res.status(400).json({ error: 'Solicitud de apoyo inválida.' });
    return;
  }

  if (report.agencies.includes(targetAgencyId)) {
    res.json(report);
    return;
  }

  const nowIso = new Date().toISOString();
  report.agencies.push(targetAgencyId);
  report.agencyStatuses[targetAgencyId] = 'nueva';
  report.updatedAt = nowIso;
  report.updates.unshift({
    id: crypto.randomUUID(),
    agencyId: fromAgencyId,
    status: report.agencyStatuses[fromAgencyId] || 'recibida',
    note: note || `Se solicitó apoyo directo a otro organismo para este incidente.`,
    timestamp: nowIso,
  });

  saveReports(reports);

  io.to(`agency:${targetAgencyId}`).emit('emergency:new', report);
  for (const a of report.agencies) {
    io.to(`agency:${a}`).emit('emergency:updated', report);
  }
  io.to(`report:${report.id}`).emit('emergency:updated', report);
  io.to('supervisor:all').emit('emergency:updated', report);

  res.json(report);
});

server.listen(PORT, () => {
  console.log(`🚨 Servidor Emergencias Torbes activo en http://localhost:${PORT}`);
});
