import { useEffect, useRef } from 'react';
import { latLngBounds } from 'leaflet';
import {
  CircleMarker,
  LayersControl,
  MapContainer,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet';
import { colorFor } from '../lib/risk';
import type { Point } from '../types';

interface RiskMapProps {
  points: Point[];
  names: Map<string, string>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  fitKey: string;
}

function FitBounds({ points, fitKey }: { points: Point[]; fitKey: string }) {
  const map = useMap();
  const lastFittedKey = useRef<string | null>(null);

  useEffect(() => {
    if (points.length === 0) {
      return;
    }
    if (lastFittedKey.current === fitKey) {
      return;
    }

    const bounds = latLngBounds(
      points.map((p) => [p.latitude, p.longitude] as [number, number])
    );
    map.fitBounds(bounds, { padding: [30, 30], maxZoom: 9 });
    lastFittedKey.current = fitKey;
  }, [fitKey, map, points]);

  return null;
}

export default function RiskMap({
  points,
  names,
  selectedId,
  onSelect,
  fitKey,
}: RiskMapProps) {
  const selectedPoint = selectedId
    ? points.find((p) => p.location_id === selectedId) ?? null
    : null;

  return (
    <MapContainer
      center={[22.5, 79]}
      zoom={5}
      scrollWheelZoom={true}
      className="h-[320px] w-full rounded-lg sm:h-[420px]"
    >
      <LayersControl position="topright">
        <LayersControl.BaseLayer checked name="Street map">
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />
        </LayersControl.BaseLayer>

        <LayersControl.BaseLayer name="Satellite">
          <TileLayer
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            attribution="Tiles &copy; Esri"
          />
        </LayersControl.BaseLayer>
      </LayersControl>

      <FitBounds points={points} fitKey={fitKey} />

      {points.map((point) => (
        <CircleMarker
          key={point.location_id}
          center={[point.latitude, point.longitude]}
          radius={7}
          pathOptions={{
            color: '#ffffff',
            weight: 2,
            fillColor: colorFor(point.label),
            fillOpacity: 0.95,
          }}
          eventHandlers={{
            click: () => onSelect(point.location_id),
          }}
        >
          <Tooltip>
            {names.get(point.location_id) ?? point.location_id} ({point.label})
          </Tooltip>
        </CircleMarker>
      ))}

      {selectedPoint && (
        <CircleMarker
          center={[selectedPoint.latitude, selectedPoint.longitude]}
          radius={13}
          interactive={false}
          pathOptions={{
            color: '#0f1b2d',
            weight: 3,
            fill: false,
          }}
        />
      )}
    </MapContainer>
  );
}