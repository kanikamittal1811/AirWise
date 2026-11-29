import { useQuery } from '@tanstack/react-query';
import { Calendar, Clock, Footprints } from 'lucide-react';
import { AQIStatusBadge } from '../components/air-quality/AQIStatusBadge';
import { useActiveLocation } from '../hooks/useActiveLocation';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
} from '../components/ui/primitives';
import { apiRequest } from '../services/apiClient';
import type {
  ActivityRecommendation,
  AirQualityForecastPoint,
  NormalizedAirQuality,
} from '../types/api';

export function ActivitiesPage() {
  const { activeLocation: activeLoc } = useActiveLocation();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['activities', activeLoc?.id],
    enabled: Boolean(activeLoc),
    queryFn: () =>
      apiRequest<{
        current: NormalizedAirQuality;
        recommendations: ActivityRecommendation[];
      }>(`/activities/recommendations?locationId=${activeLoc!.id}`),
  });

  const { data: forecastData } = useQuery({
    queryKey: ['air-quality', 'forecast', activeLoc?.id],
    enabled: Boolean(activeLoc),
    queryFn: () =>
      apiRequest<{ forecast: AirQualityForecastPoint[] }>(
        `/air-quality/forecast?locationId=${activeLoc!.id}`
      ),
  });

  if (!activeLoc) {
    return (
      <EmptyState
        title="Select a location first"
        description="Choose or add a location in the top bar to view personalized outdoor activity guidance."
      />
    );
  }

  const dailyForecast = Object.values(
    (forecastData?.forecast ?? []).reduce<
      Record<string, { date: string; maxAqi: number; minAqi: number; count: number }>
    >((acc, pt) => {
      const dateKey = new Date(pt.timestamp).toLocaleDateString([], {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
      if (pt.aqi === null) return acc;
      if (!acc[dateKey]) {
        acc[dateKey] = { date: dateKey, maxAqi: pt.aqi, minAqi: pt.aqi, count: 1 };
      } else {
        acc[dateKey].maxAqi = Math.max(acc[dateKey].maxAqi, pt.aqi);
        acc[dateKey].minAqi = Math.min(acc[dateKey].minAqi, pt.aqi);
        acc[dateKey].count += 1;
      }
      return acc;
    }, {})
  );

  const statusBadge = (status: ActivityRecommendation['status']) => {
    switch (status) {
      case 'recommended':
        return 'bg-emerald-50 text-emerald-900 border-emerald-300';
      case 'caution':
        return 'bg-amber-50 text-amber-900 border-amber-300';
      case 'reduce_intensity':
        return 'bg-orange-50 text-orange-900 border-orange-300';
      case 'avoid_outdoor':
        return 'bg-red-50 text-red-900 border-red-300';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Outdoor Activity Intelligence
          </h1>
          <p className="text-sm text-slate-600">
            Activity-specific guidance for {activeLoc.name} based on live and forecast air quality.
          </p>
        </div>
        {data?.current && <AQIStatusBadge category={data.current.category} aqi={data.current.aqi} />}
      </div>

      {error && (
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Failed to load activity recommendations.'}
          onRetry={() => refetch()}
        />
      )}

      {isLoading ? (
        <LoadingSpinner label="Analyzing outdoor activity conditions..." />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {(data?.recommendations ?? []).map((rec) => (
              <Card key={rec.activity}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Footprints className="h-4 w-4 text-sky-700" aria-hidden="true" />
                    {rec.label}
                  </CardTitle>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${statusBadge(
                      rec.status
                    )}`}
                  >
                    {rec.status.replace('_', ' ')}
                  </span>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <p className="text-slate-800 leading-relaxed">{rec.explanation}</p>
                  <dl className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5">
                    <div>
                      <dt className="text-slate-600">Suggested Duration</dt>
                      <dd className="font-semibold text-slate-900">
                        {rec.suggestedDurationMinutes > 0
                          ? `${rec.suggestedDurationMinutes} min`
                          : 'Move indoors'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-600">Intensity</dt>
                      <dd className="font-semibold capitalize text-slate-900">
                        {rec.suggestedIntensity.replace('_', ' ')}
                      </dd>
                    </div>
                  </dl>
                  {rec.bestWindow && (
                    <div className="flex items-center gap-1.5 text-emerald-800">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Best window: {rec.bestWindow}</span>
                    </div>
                  )}
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-slate-700">
                    <span className="font-semibold text-slate-900">Indoor alternative: </span>
                    {rec.indoorAlternative}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-sky-700" aria-hidden="true" />
                Air-Quality Forecast Calendar (Forecast Data)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {dailyForecast.length === 0 ? (
                <p className="text-sm text-slate-600">Multi-day forecast is currently unavailable.</p>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {dailyForecast.map((day) => (
                    <li
                      key={day.date}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                    >
                      <div className="text-xs font-semibold text-slate-900">{day.date}</div>
                      <div className="mt-2 text-xs text-slate-700">
                        Forecast Range:{' '}
                        <span className="font-semibold text-slate-900">
                          {day.minAqi} – {day.maxAqi} AQI
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-600">
                        {day.maxAqi > 150
                          ? 'Plan indoor activities during peak hours'
                          : 'Look for lower-AQI morning/evening windows'}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
