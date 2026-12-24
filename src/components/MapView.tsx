import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { AGENCIES, TORBES_CENTER } from '../data/torbes';
import type { EmergencyReport } from '../types';

interface PickerMapProps {
  mode: 'picker';
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number) => void;
  heightClass?: string;
}

interface DispatchMapProps {
  mode: 'dispatch';
  reports: EmergencyReport[];
  selectedId?: string | null;
  onSelect: (report: EmergencyReport) => void;
  heightClass?: string;
}

type MapViewProps = PickerMapProps | DispatchMapProps;

function createPinIcon(color: string, pulse = false, selected = false) {
  const size = selected ? 32 : 24;
  return L.divIcon({
    className: 'custom-torbes-pin',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `
      <div style="
        width: ${size}px;
        height: ${size}px;
        border-radius: 9999px;
        background: ${color};
        border: 3px solid #ffffff;
        box-shadow: 0 4px 12px rgba(15, 23, 42, 0.45);
        display: flex;
        align-items: center;
        justify-content: center;
        ${pulse ? 'animation: pulse-ring 1.8s infinite;' : ''}
      ">
        <div style="width: 7px; height: 7px; border-radius: 9999px; background: #ffffff;"></div>
      </div>
    `,
  });
}

export const MapView: React.FC<MapViewProps> = (props) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      props.mode === 'picker' ? [props.lat, props.lng] : TORBES_CENTER;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: props.mode === 'picker' ? 15 : 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Picker mode sync
  useEffect(() => {
    if (props.mode !== 'picker' || !mapRef.current || !layerGroupRef.current) return;
    const map = mapRef.current;
    const group = layerGroupRef.current;

    group.clearLayers();
    const marker = L.marker([props.lat, props.lng], {
      draggable: true,
      icon: createPinIcon('#DC2626', true, true),
    }).addTo(group);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      props.onChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
    });

    const handleClick = (e: L.LeafletMouseEvent) => {
      props.onChange(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    };
    map.on('click', handleClick);
    map.panTo([props.lat, props.lng], { animate: true });

    return () => {
      map.off('click', handleClick);
    };
  }, [props.mode === 'picker' ? props.lat : null, props.mode === 'picker' ? props.lng : null]);

  // Dispatch mode sync
  useEffect(() => {
    if (props.mode !== 'dispatch' || !mapRef.current || !layerGroupRef.current) return;
    const map = mapRef.current;
    const group = layerGroupRef.current;
    group.clearLayers();

    props.reports.forEach((report) => {
      const agencyColor = AGENCIES[report.primaryAgency]?.colorHex || '#DC2626';
      const isSelected = report.id === props.selectedId;
      const isActive = report.status === 'nueva' || report.status === 'recibida';
      const marker = L.marker([report.lat, report.lng], {
        icon: createPinIcon(agencyColor, isActive, isSelected),
      }).addTo(group);

      marker.bindTooltip(
        `<strong>${report.code}</strong> · ${report.category}<br/>${report.sector}`,
        { direction: 'top', offset: [0, -12] }
      );

      marker.on('click', () => {
        props.onSelect(report);
      });

      if (isSelected) {
        map.panTo([report.lat, report.lng], { animate: true });
      }
    });
  }, [
    props.mode === 'dispatch' ? props.reports : null,
    props.mode === 'dispatch' ? props.selectedId : null,
  ]);

  return (
    <div
      ref={containerRef}
      className={`w-full rounded-xl overflow-hidden border border-slate-200/80 ${
        props.heightClass || 'h-64'
      }`}
    />
  );
};
