import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Fan, Home, Plus, Trash2, Wrench } from 'lucide-react';
import { useState } from 'react';
import { SmartWindowCard } from '../components/dashboard/SmartWindowCard';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  LoadingSpinner,
  SuccessBanner,
} from '../components/ui/primitives';
import { useActiveLocation } from '../hooks/useActiveLocation';
import { apiRequest } from '../services/apiClient';
import type {
  IndoorMeasurement,
  NormalizedAirQuality,
  PurifierRecord,
  WindowAdvice,
} from '../types/api';
import { formatTimestamp } from '../utils/aqi';

export function MyHomePage() {
  const queryClient = useQueryClient();
  const { activeLocation: activeLoc } = useActiveLocation();

  const [room, setRoom] = useState('Living Room');
  const [pm25, setPm25] = useState('');
  const [pm10, setPm10] = useState('');
  const [aqi, setAqi] = useState('');
  const [temp, setTemp] = useState('');
  const [humidity, setHumidity] = useState('');
  const [notes, setNotes] = useState('');

  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [roomSize, setRoomSize] = useState('');
  const [cadr, setCadr] = useState('');
  const [filterType, setFilterType] = useState('HEPA H13');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const { data: indoorData, isLoading } = useQuery({
    queryKey: ['indoor-measurements'],
    queryFn: () => apiRequest<{ measurements: IndoorMeasurement[] }>('/indoor-measurements'),
  });

  const { data: purifiersData } = useQuery({
    queryKey: ['purifiers'],
    queryFn: () => apiRequest<{ purifiers: PurifierRecord[] }>('/indoor-measurements/purifiers'),
  });

  const { data: outdoorData } = useQuery({
    queryKey: ['air-quality', 'current', activeLoc?.id],
    enabled: Boolean(activeLoc),
    queryFn: () =>
      apiRequest<{ current: NormalizedAirQuality }>(`/air-quality/current?locationId=${activeLoc!.id}`),
  });

  const { data: windowData } = useQuery({
    queryKey: ['window-advice', activeLoc?.id],
    enabled: Boolean(activeLoc),
    queryFn: () =>
      apiRequest<{ advice: WindowAdvice }>(`/activities/window-advice?locationId=${activeLoc!.id}`),
  });

  const createReading = useMutation({
    mutationFn: () =>
      apiRequest('/indoor-measurements', {
        method: 'POST',
        body: JSON.stringify({
          room,
          pm25: pm25 ? Number(pm25) : null,
          pm10: pm10 ? Number(pm10) : null,
          aqi: aqi ? Number(aqi) : null,
          temperatureC: temp ? Number(temp) : null,
          humidity: humidity ? Number(humidity) : null,
          notes: notes || undefined,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['indoor-measurements'] });
      queryClient.invalidateQueries({ queryKey: ['window-advice'] });
      setPm25('');
      setPm10('');
      setAqi('');
      setTemp('');
      setHumidity('');
      setNotes('');
      setStatusMsg(`Saved indoor reading for ${room}.`);
    },
  });

  const deleteReading = useMutation({
    mutationFn: (id: string) => apiRequest(`/indoor-measurements/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['indoor-measurements'] });
      queryClient.invalidateQueries({ queryKey: ['window-advice'] });
    },
  });

  const addPurifier = useMutation({
    mutationFn: () =>
      apiRequest('/indoor-measurements/purifiers', {
        method: 'POST',
        body: JSON.stringify({
          brand,
          model,
          roomSizeSqm: roomSize ? Number(roomSize) : null,
          cadrM3h: cadr ? Number(cadr) : null,
          filterType,
          filterReplacedAt: Date.now(),
          estimatedIntervalDays: 180,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purifiers'] });
      setStatusMsg(`Added purifier ${brand} ${model}.`);
      setBrand('');
      setModel('');
      setRoomSize('');
      setCadr('');
    },
  });

  const logMaintenance = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/indoor-measurements/purifiers/${id}/maintenance`, {
        method: 'POST',
        body: JSON.stringify({ note: 'Filter checked / replaced', replacedFilter: true }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purifiers'] });
      setStatusMsg('Logged purifier filter maintenance.');
    },
  });

  const deletePurifier = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/indoor-measurements/purifiers/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['purifiers'] }),
  });

  const measurements = indoorData?.measurements ?? [];
  const latest = measurements[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Home</h1>
        <p className="text-sm text-slate-600">
          Log indoor air-quality readings, compare against outdoor air, and manage air purifiers.
        </p>
      </div>

      {statusMsg && <SuccessBanner message={statusMsg} />}

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Home className="h-4 w-4 text-sky-700" aria-hidden="true" />
                Indoor vs. Outdoor Comparison
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {!latest ? (
                <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-700">
                  Indoor air quality is currently unknown. Log a measurement below to compare with outdoor air.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-xl border border-slate-200 p-4">
                    <div className="text-xs font-medium text-slate-600">
                      Latest Indoor ({latest.room})
                    </div>
                    <div className="mt-1 text-2xl font-bold text-slate-900">
                      {latest.aqi ?? 'N/A'} <span className="text-xs font-normal">AQI</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      PM2.5: {latest.pm25 ?? 'N/A'} µg/m³
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-4">
                    <div className="text-xs font-medium text-slate-600">
                      Outdoor ({outdoorData?.current.locationName ?? 'Unavailable'})
                    </div>
                    <div className="mt-1 text-2xl font-bold text-slate-900">
                      {outdoorData?.current.aqi ?? 'N/A'}{' '}
                      <span className="text-xs font-normal">AQI</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      PM2.5: {outdoorData?.current.pm25 ?? 'N/A'} µg/m³
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-6">
          <SmartWindowCard advice={windowData?.advice} />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Log Indoor Measurement</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createReading.mutate();
              }}
              className="space-y-3"
            >
              <div>
                <Label htmlFor="room" required>
                  Room
                </Label>
                <Input id="room" value={room} onChange={(e) => setRoom(e.target.value)} required />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <Label htmlFor="in-pm25">PM2.5 (µg/m³)</Label>
                  <Input
                    id="in-pm25"
                    type="number"
                    step="0.1"
                    value={pm25}
                    onChange={(e) => setPm25(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="in-pm10">PM10 (µg/m³)</Label>
                  <Input
                    id="in-pm10"
                    type="number"
                    step="0.1"
                    value={pm10}
                    onChange={(e) => setPm10(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="in-aqi">AQI</Label>
                  <Input
                    id="in-aqi"
                    type="number"
                    value={aqi}
                    onChange={(e) => setAqi(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="in-temp">Temp (°C)</Label>
                  <Input
                    id="in-temp"
                    type="number"
                    step="0.1"
                    value={temp}
                    onChange={(e) => setTemp(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="in-hum">Humidity (%)</Label>
                  <Input
                    id="in-hum"
                    type="number"
                    value={humidity}
                    onChange={(e) => setHumidity(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="in-notes">Notes</Label>
                <Input
                  id="in-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional context (e.g. cooking, purifier running)"
                />
              </div>
              <Button type="submit" className="w-full" disabled={createReading.isPending}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Save Reading
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Indoor Measurement History</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <LoadingSpinner />
            ) : measurements.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-600">
                No indoor measurements logged yet.
              </p>
            ) : (
              <ul className="space-y-2 max-h-80 overflow-y-auto">
                {measurements.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">{m.room}</div>
                      <div className="text-slate-600">
                        PM2.5: {m.pm25 ?? '—'} • PM10: {m.pm10 ?? '—'} • AQI: {m.aqi ?? '—'} •{' '}
                        {formatTimestamp(m.measuredAt)}
                      </div>
                      {m.notes && <div className="mt-0.5 text-slate-600">{m.notes}</div>}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete reading for ${m.room}`}
                      onClick={() => deleteReading.mutate(m.id)}
                    >
                      <Trash2 className="h-4 w-4 text-slate-600 hover:text-red-700" aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Fan className="h-4 w-4 text-sky-700" aria-hidden="true" />
            Air Purifier Intelligence &amp; Maintenance
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-6 lg:grid-cols-12">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addPurifier.mutate();
            }}
            className="space-y-3 lg:col-span-5"
          >
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="purifier-brand" required>
                  Brand
                </Label>
                <Input
                  id="purifier-brand"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="purifier-model" required>
                  Model
                </Label>
                <Input
                  id="purifier-model"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label htmlFor="purifier-room">Room (m²)</Label>
                <Input
                  id="purifier-room"
                  type="number"
                  value={roomSize}
                  onChange={(e) => setRoomSize(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="purifier-cadr">CADR (m³/h)</Label>
                <Input
                  id="purifier-cadr"
                  type="number"
                  value={cadr}
                  onChange={(e) => setCadr(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="purifier-filter" required>
                  Filter
                </Label>
                <Input
                  id="purifier-filter"
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  required
                />
              </div>
            </div>
            <Button type="submit" variant="outline" disabled={addPurifier.isPending}>
              Add Air Purifier
            </Button>
          </form>

          <div className="space-y-2 lg:col-span-7">
            {(purifiersData?.purifiers ?? []).length === 0 ? (
              <p className="text-sm text-slate-600">
                No air purifiers recorded. Add your purifier specifications to track filter maintenance.
              </p>
            ) : (
              (purifiersData?.purifiers ?? []).map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {p.brand} {p.model} ({p.filterType})
                    </div>
                    <div className="text-slate-600">
                      Room: {p.roomSizeSqm ? `${p.roomSizeSqm} m²` : 'Unspecified'} • CADR:{' '}
                      {p.cadrM3h ? `${p.cadrM3h} m³/h` : 'Unspecified'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => logMaintenance.mutate(p.id)}
                    >
                      <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                      Log Filter Reset
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete ${p.brand} ${p.model}`}
                      onClick={() => deletePurifier.mutate(p.id)}
                    >
                      <Trash2 className="h-4 w-4 text-slate-600 hover:text-red-700" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
