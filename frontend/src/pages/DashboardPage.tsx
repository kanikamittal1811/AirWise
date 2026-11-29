import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Eye,
  EyeOff,
  Home,
  SlidersHorizontal,
  Sparkles,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useActiveLocation } from '../hooks/useActiveLocation';
import { AQIOverviewCard } from '../components/dashboard/AQIOverviewCard';
import { AQITrendChart } from '../components/dashboard/AQITrendChart';
import { DailyBriefingCard } from '../components/dashboard/DailyBriefingCard';
import { SmartWindowCard } from '../components/dashboard/SmartWindowCard';
import { WeatherCard } from '../components/dashboard/WeatherCard';
import { LocationSelectorModal } from '../components/forms/LocationSelectorModal';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorBanner,
  Input,
  Label,
  LoadingSpinner,
  SuccessBanner,
} from '../components/ui/primitives';
import { apiRequest } from '../services/apiClient';
import { useUIStore } from '../stores/uiStore';
import type {
  ActivityRecommendation,
  AIBriefing,
  AirQualityForecastPoint,
  AlertRule,
  DashboardConfig,
  DashboardWidget,
  ExposureLog,
  FamilyMember,
  IndoorMeasurement,
  NormalizedAirQuality,
  NormalizedWeather,
  SavedLocation,
  UserPreferences,
  WindowAdvice,
} from '../types/api';

export function DashboardPage() {
  const queryClient = useQueryClient();
  const isEditingDashboard = useUIStore((s) => s.isEditingDashboard);
  const setIsEditingDashboard = useUIStore((s) => s.setIsEditingDashboard);
  const [aiPrompt, setAiPrompt] = useState('');
  const [locModalOpen, setLocModalOpen] = useState(false);

  const { data: meData } = useQuery({
    queryKey: ['me'],
    queryFn: () => apiRequest<{ preferences: UserPreferences }>('/me'),
  });

  const { activeLocation: activeLoc, isLoading: locLoading } = useActiveLocation();

  const standard = meData?.preferences?.preferredAQIStandard ?? 'US';
  const units = meData?.preferences?.preferredUnits ?? 'metric';

  const { data: dashData } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => apiRequest<{ dashboard: DashboardConfig }>('/dashboard'),
  });

  const {
    data: aqData,
    isLoading: aqLoading,
    error: aqError,
    refetch: refetchAq,
  } = useQuery({
    queryKey: ['air-quality', 'current', activeLoc?.id, standard],
    enabled: Boolean(activeLoc),
    queryFn: () =>
      apiRequest<{ current: NormalizedAirQuality; interpretation: string }>(
        `/air-quality/current?locationId=${activeLoc!.id}&standard=${standard}`
      ),
  });

  const { data: forecastData } = useQuery({
    queryKey: ['air-quality', 'forecast', activeLoc?.id, standard],
    enabled: Boolean(activeLoc),
    queryFn: () =>
      apiRequest<{ forecast: AirQualityForecastPoint[] }>(
        `/air-quality/forecast?locationId=${activeLoc!.id}&standard=${standard}`
      ),
  });

  const { data: weatherData } = useQuery({
    queryKey: ['weather', 'current', activeLoc?.id],
    enabled: Boolean(activeLoc),
    queryFn: () =>
      apiRequest<{ current: NormalizedWeather }>(`/weather/current?locationId=${activeLoc!.id}`),
  });

  const { data: windowData } = useQuery({
    queryKey: ['window-advice', activeLoc?.id],
    enabled: Boolean(activeLoc),
    queryFn: () =>
      apiRequest<{ advice: WindowAdvice }>(`/activities/window-advice?locationId=${activeLoc!.id}`),
  });

  const { data: actData } = useQuery({
    queryKey: ['activities', activeLoc?.id],
    enabled: Boolean(activeLoc),
    queryFn: () =>
      apiRequest<{ recommendations: ActivityRecommendation[] }>(
        `/activities/recommendations?locationId=${activeLoc!.id}`
      ),
  });

  const { data: indoorData } = useQuery({
    queryKey: ['indoor-measurements'],
    queryFn: () => apiRequest<{ measurements: IndoorMeasurement[] }>('/indoor-measurements'),
  });

  const { data: familyData } = useQuery({
    queryKey: ['family'],
    queryFn: () => apiRequest<{ members: FamilyMember[] }>('/family'),
  });

  const { data: alertsData } = useQuery({
    queryKey: ['alerts'],
    queryFn: () => apiRequest<{ alerts: AlertRule[] }>('/alerts'),
  });

  const { data: exposureData } = useQuery({
    queryKey: ['exposure'],
    queryFn: () => apiRequest<{ logs: ExposureLog[] }>('/exposure'),
  });

  const briefingMutation = useMutation({
    mutationFn: (forceRegenerate: boolean) =>
      apiRequest<{ briefing: AIBriefing }>('/ai/briefing', {
        method: 'POST',
        body: JSON.stringify({ locationId: activeLoc?.id, forceRegenerate }),
      }),
  });

  const saveLayoutMutation = useMutation({
    mutationFn: (widgets: DashboardWidget[]) =>
      apiRequest<{ dashboard: DashboardConfig }>('/dashboard/layout', {
        method: 'PUT',
        body: JSON.stringify({ widgets }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
  });

  const aiBuilderMutation = useMutation({
    mutationFn: (prompt: string) =>
      apiRequest<{ dashboard: DashboardConfig; rationale: string }>('/ai/dashboard-builder', {
        method: 'POST',
        body: JSON.stringify({ prompt }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setAiPrompt('');
    },
  });

  const widgets = useMemo(
    () => [...(dashData?.dashboard.widgets ?? [])].sort((a, b) => a.position - b.position),
    [dashData?.dashboard.widgets]
  );

  if (locLoading) return <LoadingSpinner label="Loading your locations..." />;

  if (!activeLoc) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Air Quality Dashboard
        </h1>
        <EmptyState
          title="No location selected yet"
          description="Add a city or neighborhood to start tracking live air quality, weather, and personalized daily briefings."
          action={<Button onClick={() => setLocModalOpen(true)}>Add Location</Button>}
        />
        {locModalOpen && <LocationSelectorModal onClose={() => setLocModalOpen(false)} />}
      </div>
    );
  }

  const moveWidget = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= widgets.length) return;
    const copy = [...widgets];
    const temp = copy[index];
    copy[index] = copy[target];
    copy[target] = temp;
    const reindexed = copy.map((w, i) => ({ ...w, position: i }));
    saveLayoutMutation.mutate(reindexed);
  };

  const toggleWidget = (id: string) => {
    const updated = widgets.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w));
    saveLayoutMutation.mutate(updated);
  };

  const renderWidget = (widget: DashboardWidget) => {
    switch (widget.type) {
      case 'aqi-overview':
        return aqData ? (
          <AQIOverviewCard airQuality={aqData.current} interpretation={aqData.interpretation} />
        ) : null;
      case 'aqi-trend':
        return <AQITrendChart forecast={forecastData?.forecast ?? []} metric="aqi" />;
      case 'pm25-chart':
        return (
          <AQITrendChart
            forecast={forecastData?.forecast ?? []}
            metric="pm25"
            title="Hourly PM2.5 Forecast (µg/m³)"
          />
        );
      case 'pm10-chart':
        return (
          <AQITrendChart
            forecast={forecastData?.forecast ?? []}
            metric="pm10"
            title="Hourly PM10 Forecast (µg/m³)"
          />
        );
      case 'weather':
        return weatherData ? <WeatherCard weather={weatherData.current} units={units} /> : null;
      case 'daily-briefing':
        return (
          <DailyBriefingCard
            briefing={briefingMutation.data?.briefing}
            loading={briefingMutation.isPending}
            onRegenerate={() => briefingMutation.mutate(true)}
          />
        );
      case 'smart-window':
        return <SmartWindowCard advice={windowData?.advice} />;
      case 'activity-recommendations':
        return (
          <Card className="h-full">
            <CardHeader>
              <CardTitle>Outdoor Activity Highlights</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {(actData?.recommendations ?? []).slice(0, 4).map((rec) => (
                <div
                  key={rec.activity}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900">{rec.label}</div>
                    <div className="text-slate-600">{rec.explanation}</div>
                  </div>
                  <span className="ml-2 shrink-0 rounded-full border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium capitalize text-slate-800">
                    {rec.status.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        );
      case 'indoor-air': {
        const latest = indoorData?.measurements?.[0];
        return (
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Home className="h-4 w-4 text-sky-700" aria-hidden="true" />
                Indoor Air Status
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!latest ? (
                <p className="text-sm text-slate-600">Indoor air quality is currently unknown.</p>
              ) : (
                <div className="space-y-2 text-sm">
                  <div className="font-semibold text-slate-900">{latest.room}</div>
                  <div className="flex gap-4 text-xs text-slate-700">
                    <span>PM2.5: {latest.pm25 ?? 'N/A'} µg/m³</span>
                    <span>AQI: {latest.aqi ?? 'N/A'}</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        );
      }
      case 'family-summary':
        return (
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-4 w-4 text-sky-700" aria-hidden="true" />
                Household Profiles
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-700">
                {(familyData?.members ?? []).length} household profile(s) configured.
              </p>
            </CardContent>
          </Card>
        );
      case 'alerts':
        return (
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-sky-700" aria-hidden="true" />
                Active Alerts
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-700">
                {(alertsData?.alerts ?? []).filter((a) => a.enabled).length} active alert rule(s).
              </p>
            </CardContent>
          </Card>
        );
      case 'exposure-history':
        return (
          <Card className="h-full">
            <CardHeader>
              <CardTitle>Exposure Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-700">
                {(exposureData?.logs ?? []).length} exposure session(s) logged.
              </p>
            </CardContent>
          </Card>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Air Quality Dashboard
          </h1>
          <p className="text-sm text-slate-600">
            Real-time environmental intelligence and personalized guidance for {activeLoc.name}.
          </p>
        </div>

        <Button
          variant={isEditingDashboard ? 'primary' : 'outline'}
          size="sm"
          aria-expanded={isEditingDashboard}
          onClick={() => setIsEditingDashboard(!isEditingDashboard)}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          {isEditingDashboard ? 'Done Customizing' : 'Customize Dashboard'}
        </Button>
      </div>

      {isEditingDashboard && (
        <Card className="border-sky-200 bg-sky-50/40">
          <CardContent className="pt-5 space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (aiPrompt.trim().length >= 3) aiBuilderMutation.mutate(aiPrompt);
              }}
              className="space-y-2"
            >
              <Label htmlFor="ai-dashboard-prompt">
                AI Dashboard Builder — Describe your routine or priorities
              </Label>
              <div className="flex flex-wrap items-center gap-2">
                <Sparkles className="h-4 w-4 text-sky-700" aria-hidden="true" />
                <Input
                  id="ai-dashboard-prompt"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder='e.g. "I run in the morning and monitor indoor PM2.5"'
                  className="flex-1 min-w-[260px]"
                />
                <Button type="submit" disabled={aiBuilderMutation.isPending}>
                  {aiBuilderMutation.isPending ? 'Building...' : 'Build with AI'}
                </Button>
              </div>
            </form>
            {aiBuilderMutation.data?.rationale && (
              <SuccessBanner message={aiBuilderMutation.data.rationale} />
            )}

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {widgets.map((w, idx) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                >
                  <span className="font-medium capitalize text-slate-900">
                    {w.type.replace(/-/g, ' ')}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveWidget(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Move ${w.type.replace(/-/g, ' ')} up`}
                      className="rounded p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveWidget(idx, 1)}
                      disabled={idx === widgets.length - 1}
                      aria-label={`Move ${w.type.replace(/-/g, ' ')} down`}
                      className="rounded p-1 text-slate-700 hover:bg-slate-100 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWidget(w.id)}
                      aria-pressed={w.visible}
                      aria-label={`${w.visible ? 'Hide' : 'Show'} ${w.type.replace(/-/g, ' ')}`}
                      className="rounded p-1 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                    >
                      {w.visible ? (
                        <Eye className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {aqError && (
        <ErrorBanner
          message={aqError instanceof Error ? aqError.message : 'Failed to load air quality data.'}
          onRetry={() => refetchAq()}
        />
      )}

      {aqLoading ? (
        <LoadingSpinner label="Fetching latest air-quality and weather data..." />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {widgets
            .filter((w) => w.visible)
            .map((w) => {
              const spanClass =
                w.size === 'lg'
                  ? 'lg:col-span-8'
                  : w.size === 'sm'
                    ? 'lg:col-span-4'
                    : 'lg:col-span-6';
              const content = renderWidget(w);
              if (!content) return null;
              return (
                <div key={w.id} className={spanClass}>
                  {content}
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
}
