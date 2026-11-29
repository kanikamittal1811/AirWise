import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Label,
  Select,
  SuccessBanner,
} from '../components/ui/primitives';
import { apiRequest } from '../services/apiClient';
import type { AQIStandard, UnitSystem, UserPreferences } from '../types/api';

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { signOut } = useAuth();

  const { data: meData } = useQuery({
    queryKey: ['me'],
    queryFn: () => apiRequest<{ preferences: UserPreferences }>('/me'),
  });

  const [standard, setStandard] = useState<AQIStandard>('US');
  const [units, setUnits] = useState<UnitSystem>('metric');
  const [sensitive, setSensitive] = useState(false);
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

  const deleteAccount = useMutation({
    mutationFn: () => apiRequest('/me', { method: 'DELETE' }),
    onSuccess: () => signOut(),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings</h1>
        <p className="text-sm text-slate-600">
          Manage your AQI standard, units, household preferences, and account data.
        </p>
      </div>

      {statusMsg && <SuccessBanner message={statusMsg} />}

      <Card>
        <CardHeader>
          <CardTitle>Display &amp; Household Preferences</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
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
