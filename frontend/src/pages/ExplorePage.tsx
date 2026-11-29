import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { AlertTriangle, Compass, Navigation, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  SuccessBanner,
} from '../components/ui/primitives';
import { useActiveLocation } from '../hooks/useActiveLocation';
import { apiRequest } from '../services/apiClient';
import type { CommunityReport, NormalizedAirQuality } from '../types/api';
import { formatTimestamp } from '../utils/aqi';

interface RoutePlanOption {
  id: string;
  label: string;
  distanceKm: number;
  durationMinutes: number;
  coordinates: Array<[number, number]>;
  estimatedAvgAqi: number | null;
  exposureNote: string;
}

export function ExplorePage() {
  const queryClient = useQueryClient();
  const { activeLocation: activeLoc } = useActiveLocation();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  const [reportType, setReportType] = useState<CommunityReport['type']>('construction_dust');
  const [reportDesc, setReportDesc] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [destQuery, setDestQuery] = useState('');
  const [travelMode, setTravelMode] = useState<'walking' | 'cycling' | 'driving'>('walking');
  const [plannedRoutes, setPlannedRoutes] = useState<RoutePlanOption[]>([]);

  const { data: nearbyData } = useQuery({
    queryKey: ['air-quality', 'nearby', activeLoc?.id],
    enabled: Boolean(activeLoc),
    queryFn: () =>
      apiRequest<{
        current: NormalizedAirQuality;
        stations: Array<{
          id: string;
          name: string;
          latitude: number;
          longitude: number;
          provider: string;
        }>;
      }>(`/air-quality/nearby?locationId=${encodeURIComponent(activeLoc!.id)}`),
  });

  const { data: reportsData } = useQuery({
    queryKey: ['community-reports'],
    queryFn: () => apiRequest<{ reports: CommunityReport[] }>('/community/reports'),
  });

  const submitReport = useMutation({
    mutationFn: () =>
      apiRequest('/community/reports', {
        method: 'POST',
        body: JSON.stringify({
          type: reportType,
          locationName: activeLoc?.name ?? 'Current Area',
          latitude: activeLoc?.latitude ?? 28.6139,
          longitude: activeLoc?.longitude ?? 77.209,
          description: reportDesc,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['community-reports'] });
      setReportDesc('');
      setStatusMsg('Community pollution report submitted.');
    },
  });

  const planRouteMutation = useMutation({
    mutationFn: async () => {
      if (!activeLoc) throw new Error('Select a starting location first.');
      const geo = await apiRequest<{
        results: Array<{ name: string; latitude: number; longitude: number }>;
      }>(`/locations/search?q=${encodeURIComponent(destQuery)}`);
      const dest = geo.results[0];
      if (!dest) throw new Error('Destination not found.');
      return apiRequest<{ routes: RoutePlanOption[] }>('/routes/plan', {
        method: 'POST',
        body: JSON.stringify({
          startName: activeLoc.name,
          endName: dest.name,
          startLat: activeLoc.latitude,
          startLon: activeLoc.longitude,
          endLat: dest.latitude,
          endLon: dest.longitude,
          travelMode,
        }),
      });
    },
    onSuccess: (res) => setPlannedRoutes(res.routes),
  });

  const reports = (reportsData?.reports ?? []).filter(
    (r) => filterType === 'all' || r.type === filterType
  );

  useEffect(() => {
    if (!mapContainerRef.current) return;
    const centerLat = activeLoc?.latitude ?? 28.6139;
    const centerLon = activeLoc?.longitude ?? 77.209;

    if (!mapInstanceRef.current) {
      mapInstanceRef.current = L.map(mapContainerRef.current).setView([centerLat, centerLon], 11);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(mapInstanceRef.current);
    } else {
      mapInstanceRef.current.setView([centerLat, centerLon], 11);
    }

    const map = mapInstanceRef.current;
    map.eachLayer((layer) => {
      if (!(layer instanceof L.TileLayer)) {
        map.removeLayer(layer);
      }
    });

    const buildPopup = (title: string, lines: string[], emphasis?: string): HTMLElement => {
      const container = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = title;
      container.appendChild(strong);
      for (const line of lines) {
        container.appendChild(document.createElement('br'));
        container.appendChild(document.createTextNode(line));
      }
      if (emphasis) {
        container.appendChild(document.createElement('br'));
        const em = document.createElement('em');
        em.textContent = emphasis;
        container.appendChild(em);
      }
      return container;
    };

    if (activeLoc) {
      L.circleMarker([activeLoc.latitude, activeLoc.longitude], {
        radius: 10,
        color: '#0369a1',
        fillColor: '#0369a1',
        fillOpacity: 0.5,
      })
        .bindPopup(
          buildPopup(activeLoc.name, [
            `AQI: ${nearbyData?.current.aqi ?? 'N/A'} (${nearbyData?.current.category ?? 'Unknown'})`,
            `Source: ${nearbyData?.current.provider ?? 'N/A'}`,
          ])
        )
        .addTo(map);
    }

    for (const st of nearbyData?.stations ?? []) {
      L.circleMarker([st.latitude, st.longitude], {
        radius: 7,
        color: '#047857',
        fillColor: '#047857',
        fillOpacity: 0.7,
      })
        .bindPopup(buildPopup(`Station: ${st.name}`, [`Provider: ${st.provider}`]))
        .addTo(map);
    }

    for (const r of reports) {
      L.circleMarker([r.latitude, r.longitude], {
        radius: 7,
        color: '#b45309',
        fillColor: '#b45309',
        fillOpacity: 0.7,
      })
        .bindPopup(
          buildPopup(
            `Community Report (${r.type.replace(/_/g, ' ')})`,
            [r.description],
            'Not a verified scientific measurement'
          )
        )
        .addTo(map);
    }

    if (plannedRoutes[0]?.coordinates?.length) {
      L.polyline(plannedRoutes[0].coordinates, { color: '#0369a1', weight: 4 }).addTo(map);
    }
  }, [activeLoc, nearbyData, reports, plannedRoutes]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Explore &amp; Community Intelligence
        </h1>
        <p className="text-sm text-slate-600">
          Hyperlocal map, community pollution incident reports, and clean-air route comparison.
        </p>
      </div>

      {statusMsg && <SuccessBanner message={statusMsg} />}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-sky-700" aria-hidden="true" />
            Hyperlocal Pollution Map
          </CardTitle>
          <div className="flex items-center gap-2">
            <Label htmlFor="map-filter" className="mb-0">
              Filter
            </Label>
            <Select
              id="map-filter"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="h-8 w-auto text-xs"
            >
              <option value="all">All Reports</option>
              <option value="construction_dust">Construction Dust</option>
              <option value="waste_burning">Waste Burning</option>
              <option value="traffic_congestion">Traffic Congestion</option>
              <option value="industrial_smoke">Industrial Smoke</option>
              <option value="fire">Fire</option>
              <option value="other">Other</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div
            ref={mapContainerRef}
            role="region"
            aria-label={`Hyperlocal air-quality map centered on ${activeLoc?.name ?? 'default location'}`}
            className="h-80 w-full rounded-xl border border-slate-200 bg-slate-100"
          />
          <div className="flex flex-wrap gap-4 text-[11px] text-slate-700">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-700" aria-hidden="true" /> Saved
              Location ({activeLoc ? `${activeLoc.name}: AQI ${nearbyData?.current.aqi ?? 'N/A'}` : 'None'})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-700" aria-hidden="true" />{' '}
              Monitoring Stations ({(nearbyData?.stations ?? []).length})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-700" aria-hidden="true" />{' '}
              Community Reports ({reports.length}, unverified)
            </span>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Navigation className="h-4 w-4 text-sky-700" aria-hidden="true" />
              Clean-Air Route Planner
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                planRouteMutation.mutate();
              }}
              className="grid gap-3 sm:grid-cols-3"
            >
              <div className="sm:col-span-2">
                <Label htmlFor="route-dest" required>
                  Destination City / Place
                </Label>
                <Input
                  id="route-dest"
                  value={destQuery}
                  onChange={(e) => setDestQuery(e.target.value)}
                  placeholder="Enter destination"
                  required
                />
              </div>
              <div>
                <Label htmlFor="route-mode">Mode</Label>
                <Select
                  id="route-mode"
                  value={travelMode}
                  onChange={(e) =>
                    setTravelMode(e.target.value as 'walking' | 'cycling' | 'driving')
                  }
                >
                  <option value="walking">Walking</option>
                  <option value="cycling">Cycling</option>
                  <option value="driving">Driving</option>
                </Select>
              </div>
              <div className="sm:col-span-3">
                <Button type="submit" size="sm" disabled={planRouteMutation.isPending}>
                  {planRouteMutation.isPending ? 'Planning...' : 'Compare Routes'}
                </Button>
              </div>
            </form>

            {planRouteMutation.error && (
              <p role="alert" className="text-xs font-medium text-red-800">
                {planRouteMutation.error instanceof Error
                  ? planRouteMutation.error.message
                  : 'Route planning failed.'}
              </p>
            )}

            <ul className="space-y-2">
              {plannedRoutes.map((r) => (
                <li key={r.id} className="rounded-xl border border-slate-200 p-3 text-xs">
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <span>{r.label}</span>
                    <span>
                      {r.distanceKm} km • {r.durationMinutes} min
                    </span>
                  </div>
                  <div className="mt-1 text-slate-700">
                    Estimated AQI: {r.estimatedAvgAqi ?? 'Unavailable'}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-600">{r.exposureNote}</div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
              Report Local Pollution Incident
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitReport.mutate();
              }}
              className="space-y-3"
            >
              <div>
                <Label htmlFor="rep-type">Incident Category</Label>
                <Select
                  id="rep-type"
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value as CommunityReport['type'])}
                >
                  <option value="construction_dust">Construction Dust</option>
                  <option value="waste_burning">Waste Burning</option>
                  <option value="traffic_congestion">Traffic Congestion</option>
                  <option value="industrial_smoke">Industrial Smoke</option>
                  <option value="fire">Fire</option>
                  <option value="other">Other</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="rep-desc" required>
                  Description
                </Label>
                <Input
                  id="rep-desc"
                  value={reportDesc}
                  onChange={(e) => setReportDesc(e.target.value)}
                  placeholder="Describe what you observe nearby..."
                  minLength={5}
                  required
                />
              </div>
              <Button type="submit" size="sm" disabled={submitReport.isPending}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Submit Report
              </Button>
            </form>

            <ul className="space-y-2 max-h-48 overflow-y-auto pt-2">
              {reports.map((rep) => (
                <li
                  key={rep.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                >
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <span className="capitalize">{rep.type.replace('_', ' ')}</span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                      Community Report • {rep.moderationStatus}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-700">{rep.description}</p>
                  <div className="mt-1 text-[11px] text-slate-600">
                    {rep.locationName} • {formatTimestamp(rep.createdAt)}
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
