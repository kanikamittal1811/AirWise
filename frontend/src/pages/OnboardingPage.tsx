import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Search, Wind } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, CardContent, Input, Label, Select } from '../components/ui/primitives';
import { useLocationSearch, type GeoSearchResult } from '../hooks/useLocationSearch';
import { apiRequest } from '../services/apiClient';
import type { AQIStandard, UnitSystem } from '../types/api';

const ACTIVITIES = ['walking', 'running', 'cycling', 'outdoor_gym', 'yoga'];

export function OnboardingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [standard, setStandard] = useState<AQIStandard>('US');
  const [units, setUnits] = useState<UnitSystem>('metric');
  const [activities, setActivities] = useState<string[]>(['walking', 'running']);
  const [hasPurifier, setHasPurifier] = useState(false);
  const [sensitiveGroup, setSensitiveGroup] = useState(false);

  const [cityQuery, setCityQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState<GeoSearchResult | null>(null);
  const { data: results = [], isFetching: searching, refetch: runSearch } = useLocationSearch(cityQuery);

  const searchCity = () => {
    if (cityQuery.trim().length >= 2) void runSearch();
  };

  const completeMutation = useMutation({
    mutationFn: async (skipOptional: boolean) => {
      if (selectedCity) {
        await apiRequest('/locations', {
          method: 'POST',
          body: JSON.stringify({
            name: selectedCity.name,
            city: selectedCity.city,
            country: selectedCity.country,
            latitude: selectedCity.latitude,
            longitude: selectedCity.longitude,
            isDefault: true,
          }),
        });
      }
      await apiRequest('/me/onboarding', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim() || 'AirWise User',
          preferences: skipOptional
            ? { preferredAQIStandard: standard, preferredUnits: units }
            : {
                preferredAQIStandard: standard,
                preferredUnits: units,
                outdoorActivities: activities,
                householdPreferences: {
                  hasAirPurifier: hasPurifier,
                  sensitiveGroupInHousehold: sensitiveGroup,
                },
              },
        }),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      await queryClient.invalidateQueries({ queryKey: ['locations'] });
      navigate('/dashboard');
    },
  });

  const toggleActivity = (act: string) => {
    setActivities((prev) =>
      prev.includes(act) ? prev.filter((a) => a !== act) : [...prev, act]
    );
  };

  return (
    <main id="main-content" className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <Card className="w-full max-w-2xl">
        <CardContent className="pt-6 space-y-6">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-700 text-white"
              aria-hidden="true"
            >
              <Wind className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Welcome to AirWise</h1>
              <p className="text-xs text-slate-600">
                Personalize your air-quality dashboard and daily recommendations.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Label htmlFor="ob-name">Your Name</Label>
              <Input
                id="ob-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
              />
            </div>

            <div>
              <Label htmlFor="ob-standard">Preferred AQI Standard</Label>
              <Select
                id="ob-standard"
                value={standard}
                onChange={(e) => setStandard(e.target.value as AQIStandard)}
              >
                <option value="US">US EPA AQI</option>
                <option value="EU">European AQI</option>
                <option value="IN">India NAQI</option>
              </Select>
            </div>

            <div>
              <Label htmlFor="ob-units">Measurement Units</Label>
              <Select
                id="ob-units"
                value={units}
                onChange={(e) => setUnits(e.target.value as UnitSystem)}
              >
                <option value="metric">Metric (°C, km/h)</option>
                <option value="imperial">Imperial (°F, mph)</option>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="ob-city">Primary Location</Label>
            <div className="flex gap-2">
              <Input
                id="ob-city"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder="Search city (e.g. San Francisco, Delhi, London)"
              />
              <Button type="button" variant="outline" onClick={searchCity} disabled={searching}>
                <Search className="h-4 w-4" aria-hidden="true" />
                {searching ? 'Searching...' : 'Find'}
              </Button>
            </div>
            {selectedCity && (
              <div
                role="status"
                aria-live="polite"
                className="mt-2 flex items-center gap-2 text-xs font-medium text-emerald-800"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                Selected: {selectedCity.displayName}
              </div>
            )}
            {results.length > 0 && !selectedCity && (
              <div className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                {results.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setSelectedCity(r);
                    }}
                    className="flex w-full items-center justify-between rounded-md px-3 py-1.5 text-left text-sm hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                  >
                    <span>{r.displayName}</span>
                    <span className="text-xs font-medium text-sky-700">Select</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <fieldset>
            <legend className="block text-xs font-medium text-slate-800 mb-1.5">
              Outdoor Activity Preferences (Optional)
            </legend>
            <div className="flex flex-wrap gap-2">
              {ACTIVITIES.map((act) => {
                const selected = activities.includes(act);
                return (
                  <button
                    key={act}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleActivity(act)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium capitalize transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-1 ${
                      selected
                        ? 'border-sky-700 bg-sky-50 text-sky-900'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {act.replace('_', ' ')}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <legend className="px-1 text-xs font-semibold text-slate-800">
              Household Context (Optional)
            </legend>
            <label className="flex items-center gap-2 text-sm text-slate-800">
              <input
                type="checkbox"
                checked={hasPurifier}
                onChange={(e) => setHasPurifier(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
              />
              We use an indoor air purifier at home
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-800">
              <input
                type="checkbox"
                checked={sensitiveGroup}
                onChange={(e) => setSensitiveGroup(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
              />
              Household includes individuals sensitive to air pollution (children, seniors, etc.)
            </label>
          </fieldset>

          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => completeMutation.mutate(true)}
              disabled={completeMutation.isPending}
            >
              Skip optional preferences
            </Button>
            <Button
              type="button"
              onClick={() => completeMutation.mutate(false)}
              disabled={completeMutation.isPending}
            >
              {completeMutation.isPending ? 'Saving...' : 'Complete Setup'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
