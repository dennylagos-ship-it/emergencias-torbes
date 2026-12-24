<p align="center">
  <img src="./public/logos/emergencias_torbes_full.jpg" alt="Emergencias Torbes" width="240" />
</p>

# Emergencias Torbes — Sistema de Alerta Temprana y Despacho Directo

> **Demo interactiva en línea (GitHub Pages):** https://dennylagos-ship-it.github.io/emergencias-torbes/
> *(Funciona 100% interactiva y sincronizada en tiempo real entre pestañas del navegador).*

Aplicación Web Progresiva (**PWA**) en tiempo real diseñada para el **Municipio Torbes (Estado Táchira, Venezuela)**, que permite a los ciudadanos reportar emergencias con geolocalización GPS y enviarlas **directamente** al organismo correspondiente, mientras cada cuerpo de respuesta gestiona su despacho y las autoridades supervisan la efectividad operativa en vivo.

---

## Organismos Integrados

| Organismo | Cobertura en Municipio Torbes | PIN Demo (Operador) | PIN Demo (Jefatura) |
| :--- | :--- | :---: | :---: |
| **Protección Civil Torbes** | Emergencias médicas/heridos, incendios y fugas de gas, traslados en ambulancia, accidentes viales, deslizamientos, lluvias y rescates | `1111` | `9111` |
| **Policía Municipal de Torbes** | Seguridad local, robos, violencia doméstica y convivencia ciudadana | `2222` | `9222` |
| **Policía Estadal (Politáchira)** | Patrullaje estadal, delitos y respaldo de seguridad | `3333` | `9333` |
| **Policía Nacional Bolivariana (PNB)** | Seguridad ciudadana, tránsito en Troncal 5 y orden público | `4444` | `9444` |
| **Alcaldía / Primera Autoridad Municipal** | Supervisión global de todos los organismos (Panel Supervisor) | — | `0000` |

---

## Módulos de la Plataforma

### 1. App Ciudadano (PWA instalable en Android, iOS y PC)
* **Enrutamiento directo:** el ciudadano selecciona el organismo correspondiente (o activa *"Varios a la vez"* para emergencias conjuntas).
* **Geolocalización GPS + Mapa de Torbes:** captura coordenadas exactas automáticamente, permite ajustar el pin en el mapa y ofrece el listado agrupado de sectores, urbanizaciones, barrios y aldeas del Municipio Torbes (incluyendo campo libre si el sector no aparece en la lista).
* **Envío seguro:** etiquetas rápidas por organismo, prioridad (*Crítica / Alta / Media*), adjunto de fotografía desde cámara/galería, cuenta regresiva cancelable de 3 segundos para evitar toques accidentales y botón de llamada directa al **911**.
* **Seguimiento en tiempo real:** barra de progreso en vivo (*Enviada → Recepción → Despacho → En sitio → Culminada*), unidad asignada y mensajes directos del operador.

### 2. Panel de Despacho Directo por Organismo (`/#organismo`)
* **Aislamiento por organismo:** cada cuerpo solo visualiza y atiende las alertas dirigidas a su despacho.
* **Notificaciones en tiempo real** vía WebSocket (`Socket.IO`) con alerta sonora activable/silenciable y mapa interactivo.
* **Gestión operativa:** flujo de 4 etapas (**Recepción → Despacho de Unidad → Llegada al Sitio → Culminación del Procedimiento**) más campo dedicado de **Observaciones de la atención**, asignación de unidad, botón de **Enviar por WhatsApp** con coordenadas GPS, enlace a Google Maps y **solicitud de apoyo directo a otro organismo**.

### 3. Panel de Supervisión y Efectividad (`/#supervisor`)
* **Doble nivel de acceso:**
  * **Primera Autoridad Civil y Administrativa (Alcaldía):** vista consolidada municipal de los 4 organismos, comparativa de efectividad y filtro por organismo.
  * **Jefe / Director de Organismo:** métricas y auditoría exclusivas de su cuerpo.
* **Indicadores clave:** porcentaje de efectividad de atención, tiempo promedio de primera respuesta y resolución, mapa situacional, sectores con mayor incidencia, tipos de emergencia frecuentes y **bitácora auditable con exportación a CSV**.

### 4. Sala Situacional en Pantalla Completa (`/#sala-situacional`)
* Vista diseñada para abrirse en una **pestaña aparte, segundo monitor o televisor de centro de monitoreo**.
* Mapa a pantalla completa con reloj en vivo, contadores de alertas, panel lateral ocultable, banner de alerta entrante y soporte para filtrar por organismo (`/#sala-situacional?agency=proteccion_civil`).

---

## Presentación Ejecutiva (Alcaldía del Municipio Torbes)

* **PDF listo para presentación:** [`docs/Propuesta_Emergencias_Torbes.pdf`](./docs/Propuesta_Emergencias_Torbes.pdf) (propuesta técnica, equipamiento mínimo con estaciones de doble monitor, presupuesto referencial y plan de implementación en 8 semanas).

---

## Stack Tecnológico

* **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS 4, Leaflet (OpenStreetMap), Lucide Icons, PWA (`manifest.webmanifest` + Service Worker).
* **Backend:** Node.js, Express, Socket.IO (salas en tiempo real por organismo, reporte y supervisión), Multer (carga de evidencia fotográfica) y persistencia JSON local lista para migrar a PostgreSQL/Supabase.

---

## Instalación y Ejecución Local

### Requisitos
* Node.js 20+ y npm

### Pasos
```bash
# 1. Clonar el repositorio
git clone https://github.com/dennylagos-ship-it/emergencias-torbes.git
cd emergencias-torbes

# 2. Instalar dependencias
npm install

# 3. Iniciar backend (puerto 3001) y frontend (puerto 5173) en simultáneo
npm run dev
```

Una vez iniciado, abre en tu navegador:
* **App Ciudadano:** `http://localhost:5173/#ciudadano`
* **Panel Organismo:** `http://localhost:5173/#organismo`
* **Panel Supervisor / Alcaldía:** `http://localhost:5173/#supervisor`
* **Sala Situacional (Pantalla Completa):** `http://localhost:5173/#sala-situacional`

---

## Próximos Pasos Recomendados para Producción
1. Conectar base de datos en la nube (**Supabase / PostgreSQL**) y almacenamiento de imágenes en bucket.
2. Reemplazar los PINs de demostración por autenticación real de operadores y verificación telefónica (OTP) para ciudadanos.
3. Integrar notificaciones Web Push y respaldo por SMS/WhatsApp para zonas con conectividad limitada.
4. Desplegar en HTTPS (requerido por navegadores móviles para GPS e instalación PWA).
