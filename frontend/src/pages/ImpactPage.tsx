import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HeartHandshake, Plus, Table2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  LoadingSpinner,
  Select,
  SuccessBanner,
} from '../components/ui/primitives';
import { apiRequest } from '../services/apiClient';
import type { ExposureLog } from '../types/api';
import { formatTimestamp } from '../utils/aqi';

export function ImpactPage() {
  const queryClient = useQueryClient();
  const [activity, setActivity] = useState('Morning Walk');
  const [duration, setDuration] = useState('30');
  const [locationName, setLocationName] = useState('');
  const [aqi, setAqi] = useState('');
  const [environment, setEnvironment] = useState<'outdoor' | 'indoor'>('outdoor');
  const [notes, setNotes] = useState('');
  const [showTable, setShowTable] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['exposure'],
    queryFn: () => apiRequest<{ logs: ExposureLog[] }>('/exposure'),
  });

  const addMutation = useMutation({
    mutationFn: () =>
      apiRequest('/exposure', {
        method: 'POST',
        body: JSON.stringify({
          activity,
          durationMinutes: Number(duration) || 30,
          locationName: locationName || 'Primary Location',
          aqi: aqi ? Number(aqi) : null,
          environment,
          notes: notes || undefined,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exposure'] });
      setNotes('');
      setStatusMsg(`Logged exposure session: ${activity}.`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/exposure/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['exposure'] }),
  });

  const logs = data?.logs ?? [];
  const chartData = [...logs]
    .slice(0, 12)
    .reverse()
    .map((l) => ({
      date: new Date(l.loggedAt).toLocaleDateString([], { month: 'short', day: 'numeric' }),
      minutes: l.durationMinutes,
      aqi: l.aqi ?? 0,
    }));

  const totalMinutes = chartData.reduce((sum, item) => sum + item.minutes, 0);
  const chartSummary =
    chartData.length > 0
      ? `${chartData.length} recent session(s) totaling ${totalMinutes} minutes.`
      : 'No exposure sessions logged yet.';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Exposure Journal</h1>
        <p className="text-sm text-slate-600">
          Track outdoor and indoor routines alongside air-quality conditions over time.
        </p>
      </div>

      {statusMsg && <SuccessBanner message={statusMsg} />}

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Log Exposure Session</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addMutation.mutate();
              }}
              className="space-y-3"
            >
              <div>
                <Label htmlFor="exp-activity" required>
                  Activity
                </Label>
                <Input
                  id="exp-activity"
                  value={activity}
                  onChange={(e) => setActivity(e.target.value)}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="exp-duration" required>
                    Duration (min)
                  </Label>
                  <Input
                    id="exp-duration"
                    type="number"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="exp-env">Environment</Label>
                  <Select
                    id="exp-env"
                    value={environment}
                    onChange={(e) => setEnvironment(e.target.value as 'indoor' | 'outdoor')}
                  >
                    <option value="outdoor">Outdoor</option>
                    <option value="indoor">Indoor</option>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="exp-loc" required>
                    Location
                  </Label>
                  <Input
                    id="exp-loc"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    placeholder="City / Park"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="exp-aqi">AQI (optional)</Label>
                  <Input
                    id="exp-aqi"
                    type="number"
                    value={aqi}
                    onChange={(e) => setAqi(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="exp-notes">Notes</Label>
                <Input
                  id="exp-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full" disabled={addMutation.isPending}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Save Entry
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HeartHandshake className="h-4 w-4 text-sky-700" aria-hidden="true" />
              Exposure Duration Trend
            </CardTitle>
            {chartData.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                aria-expanded={showTable}
                onClick={() => setShowTable((prev) => !prev)}
              >
                <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                {showTable ? 'Show Chart' : 'Data Table'}
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
              {chartSummary}
            </p>
            {chartData.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-600">
                Log your first session to visualize exposure history.
              </p>
            ) : showTable ? (
              <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <caption className="sr-only">Exposure Duration Trend</caption>
                  <thead className="sticky top-0 bg-slate-100 text-slate-800">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-semibold">
                        Date
                      </th>
                      <th scope="col" className="px-3 py-2 font-semibold">
                        Duration (min)
                      </th>
                      <th scope="col" className="px-3 py-2 font-semibold">
                        AQI
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {chartData.map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-1.5 text-slate-800">{row.date}</td>
                        <td className="px-3 py-1.5 font-medium text-slate-900">{row.minutes}</td>
                        <td className="px-3 py-1.5 text-slate-700">{row.aqi || 'N/A'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div
                className="h-56 w-full"
                role="img"
                aria-label={`Exposure Duration Trend. ${chartSummary}`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip />
                    <Bar
                      dataKey="minutes"
                      name="Duration (min)"
                      fill="#0369a1"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Exposure Logs</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <LoadingSpinner />
          ) : logs.length === 0 ? (
            <p className="text-sm text-slate-600">No entries yet.</p>
          ) : (
            <ul className="space-y-2">
              {logs.map((log) => (
                <li
                  key={log.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {log.activity} ({log.durationMinutes} min • {log.environment})
                    </div>
                    <div className="text-slate-600">
                      {log.locationName} • AQI: {log.aqi ?? 'N/A'} • {formatTimestamp(log.loggedAt)}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Delete ${log.activity} log`}
                    onClick={() => deleteMutation.mutate(log.id)}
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
  );
}
