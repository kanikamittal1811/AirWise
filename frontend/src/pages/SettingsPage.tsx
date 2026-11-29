import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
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
import { apiRequest } from '../services/apiClient';
import type { AlertRule, AQIStandard, UnitSystem, UserPreferences } from '../types/api';

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { signOut } = useAuth();

  const { data: meData } = useQuery({
    queryKey: ['me'],
    queryFn: () => apiRequest<{ preferences: UserPreferences }>('/me'),
  });

  const { data: alertsData } = useQuery({
    queryKey: ['alerts'],
    queryFn: () => apiRequest<{ alerts: AlertRule[] }>('/alerts'),
  });

  const [standard, setStandard] = useState<AQIStandard>('US');
  const [units, setUnits] = useState<UnitSystem>('metric');
  const [sensitive, setSensitive] = useState(false);

  const [alertName, setAlertName] = useState('High AQI Warning');
  const [aqiThreshold, setAqiThreshold] = useState('150');
  const [browserNotif, setBrowserNotif] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (meData?.preferences) {
      setStandard(meData.preferences.preferredAQIStandard);
      setUnits(meData.preferences.preferredUnits);
      setSensitive(Boolean(meData.preferences.householdPreferences?.sensitiveGroupInHousehold));
    }
  }, [meData]);

  const savePrefs = useMutation({
    mutationFn: () =>
      apiRequest('/preferences', {
        method: 'PUT',
        body: JSON.stringify({
          preferredAQIStandard: standard,
          preferredUnits: units,
          householdPreferences: { sensitiveGroupInHousehold: sensitive },
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] });
      queryClient.invalidateQueries({ queryKey: ['air-quality'] });
      setStatusMsg('Preferences saved.');
    },
  });

  const createAlert = useMutation({
    mutationFn: async () => {
      if (browserNotif && 'Notification' in window && Notification.permission === 'default') {
        await Notification.requestPermission();
      }
      return apiRequest('/alerts', {
        method: 'POST',
        body: JSON.stringify({
          name: alertName,
          aqiThreshold: aqiThreshold ? Number(aqiThreshold) : null,
          forecastSpikeAlert: true,
          channels: { inApp: true, browser: browserNotif, email: false },
          enabled: true,
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
      setStatusMsg(`Created alert "${alertName}".`);
    },
  });

  const deleteAlert = useMutation({
    mutationFn: (id: string) => apiRequest(`/alerts/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['alerts'] }),
  });

  const deleteAccount = useMutation({
    mutationFn: () => apiRequest('/me', { method: 'DELETE' }),
    onSuccess: () => signOut(),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings &amp; Alerts</h1>
        <p className="text-sm text-slate-600">
          Manage your AQI standard, units, personalized alert rules, and account data.
        </p>
      </div>

      {statusMsg && <SuccessBanner message={statusMsg} />}

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Display &amp; Household Preferences</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="pref-standard">Preferred AQI Standard</Label>
              <Select
                id="pref-standard"
                value={standard}
                onChange={(e) => setStandard(e.target.value as AQIStandard)}
              >
                <option value="US">US EPA AQI</option>
                <option value="EU">European AQI</option>
                <option value="IN">India NAQI</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="pref-units">Measurement Units</Label>
              <Select
                id="pref-units"
                value={units}
                onChange={(e) => setUnits(e.target.value as UnitSystem)}
              >
                <option value="metric">Metric (°C, km/h)</option>
                <option value="imperial">Imperial (°F, mph)</option>
              </Select>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-800">
              <input
                type="checkbox"
                checked={sensitive}
                onChange={(e) => setSensitive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
              />
              Apply conservative thresholds for sensitive household members
            </label>
            <Button onClick={() => savePrefs.mutate()} disabled={savePrefs.isPending}>
              {savePrefs.isPending ? 'Saving...' : 'Save Preferences'}
            </Button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-sky-700" aria-hidden="true" />
              Personalized Alerts
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createAlert.mutate();
              }}
              className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3"
            >
              <div>
                <Label htmlFor="alert-name" required>
                  Alert Name
                </Label>
                <Input
                  id="alert-name"
                  value={alertName}
                  onChange={(e) => setAlertName(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="alert-threshold">AQI Threshold</Label>
                <Input
                  id="alert-threshold"
                  type="number"
                  value={aqiThreshold}
                  onChange={(e) => setAqiThreshold(e.target.value)}
                />
              </div>
              <div className="flex flex-col justify-end gap-2">
                <label className="flex items-center gap-1.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={browserNotif}
                    onChange={(e) => setBrowserNotif(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
                  />
                  Browser notifications
                </label>
                <Button type="submit" size="sm" disabled={createAlert.isPending}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Alert
                </Button>
              </div>
            </form>

            <ul className="space-y-2">
              {(alertsData?.alerts ?? []).map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900">{a.name}</div>
                    <div className="text-slate-600">
                      Threshold: AQI {a.aqiThreshold ?? 'Any'} • Channels: In-App
                      {a.channels.browser ? ', Browser' : ''}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Delete alert ${a.name}`}
                    onClick={() => deleteAlert.mutate(a.id)}
                  >
                    <Trash2 className="h-4 w-4 text-slate-600 hover:text-red-700" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card className="border-red-300">
        <CardHeader>
          <CardTitle className="text-red-800">Delete Account Data</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-slate-700">
            Permanently remove your profile, locations, indoor measurements, family profiles, and exposure logs from Firebase Realtime Database.
          </p>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              if (window.confirm('Delete all your personal AirWise data? This cannot be undone.')) {
                deleteAccount.mutate();
              }
            }}
          >
            Delete My Data
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
