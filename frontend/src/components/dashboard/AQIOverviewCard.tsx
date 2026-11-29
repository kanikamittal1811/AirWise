import { Clock, Info } from 'lucide-react';
import type { NormalizedAirQuality } from '../../types/api';
import { formatTimestamp, getAqiBadgeStyle } from '../../utils/aqi';
import { AQIStatusBadge } from '../air-quality/AQIStatusBadge';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/primitives';

export function AQIOverviewCard({
  airQuality,
  interpretation,
}: {
  airQuality: NormalizedAirQuality;
  interpretation: string;
}) {
  const style = getAqiBadgeStyle(airQuality.category);

  const pollutants = [
    { label: 'PM2.5', value: airQuality.pm25, unit: 'µg/m³' },
    { label: 'PM10', value: airQuality.pm10, unit: 'µg/m³' },
    { label: 'Ozone (O₃)', value: airQuality.ozone, unit: 'µg/m³' },
    { label: 'NO₂', value: airQuality.no2, unit: 'µg/m³' },
  ].filter((p) => p.value !== null);

  const accessibleSummary = `Current AQI in ${airQuality.locationName}: ${
    airQuality.aqi !== null ? airQuality.aqi : 'Unavailable'
  }. Category: ${airQuality.category}. ${
    airQuality.dominantPollutant ? `Dominant pollutant: ${airQuality.dominantPollutant}. ` : ''
  }Last updated at ${formatTimestamp(airQuality.measuredAt)}.`;

  return (
    <section aria-label={accessibleSummary} className="h-full">
      <Card className="h-full">
        <CardHeader>
          <div>
            <CardTitle>Current Air Quality — {airQuality.locationName}</CardTitle>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {formatTimestamp(airQuality.measuredAt)}
              </span>
              <span aria-hidden="true">•</span>
              <span>Source: {airQuality.provider}</span>
              <span aria-hidden="true">•</span>
              <span
                className={
                  airQuality.dataQualityStatus === 'live'
                    ? 'font-semibold text-emerald-700'
                    : 'font-semibold text-amber-800'
                }
              >
                {airQuality.dataQualityStatus === 'live'
                  ? 'Live'
                  : airQuality.dataQualityStatus === 'stale'
                    ? 'Stale Data'
                    : 'Unavailable'}
              </span>
            </div>
          </div>
          <AQIStatusBadge category={airQuality.category} />
        </CardHeader>

        <CardContent className="space-y-4">
          <p className="sr-only">{accessibleSummary}</p>
          <div className="flex flex-wrap items-center gap-6">
            <div
              className={`flex h-24 w-28 flex-col items-center justify-center rounded-2xl border ${style.bg} ${style.border}`}
            >
              <span className={`text-3xl font-bold tracking-tight ${style.text}`}>
                {airQuality.aqi !== null ? airQuality.aqi : 'N/A'}
              </span>
              <span className={`text-[11px] font-semibold uppercase ${style.text}`}>
                {airQuality.aqiStandard} AQI
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-800">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
                <p>{interpretation}</p>
              </div>
              {airQuality.dominantPollutant && (
                <div className="text-xs text-slate-600">
                  Dominant pollutant:{' '}
                  <span className="font-semibold text-slate-900">
                    {airQuality.dominantPollutant}
                  </span>
                </div>
              )}
            </div>
          </div>

          {pollutants.length > 0 ? (
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {pollutants.map((p) => (
                <div key={p.label} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <dt className="text-xs font-medium text-slate-600">{p.label}</dt>
                  <dd className="mt-1 text-lg font-semibold text-slate-900">
                    {p.value} <span className="text-xs font-normal text-slate-600">{p.unit}</span>
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-xs text-slate-600">
              Detailed pollutant concentrations are unavailable.
            </p>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
