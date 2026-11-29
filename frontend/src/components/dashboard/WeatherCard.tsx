import { Cloud, Droplets, Thermometer, Wind } from 'lucide-react';
import type { NormalizedWeather, UnitSystem } from '../../types/api';
import { formatTimestamp, formatTemperature, formatWindSpeed } from '../../utils/aqi';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/primitives';

export function WeatherCard({
  weather,
  units = 'metric',
}: {
  weather: NormalizedWeather;
  units?: UnitSystem;
}) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Cloud className="h-4 w-4 text-sky-700" aria-hidden="true" />
          Weather Conditions
        </CardTitle>
        {weather.isStale && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
            Stale
          </span>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-baseline justify-between">
          <div className="text-3xl font-bold text-slate-900">
            {formatTemperature(weather.temperatureC, units)}
          </div>
          <div className="text-sm font-medium text-slate-700">{weather.condition}</div>
        </div>

        <dl className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-lg bg-slate-50 p-2.5">
            <dt className="flex items-center gap-1.5 text-slate-600">
              <Droplets className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
              Humidity
            </dt>
            <dd className="mt-0.5 font-semibold text-slate-900">
              {weather.humidity !== null ? `${weather.humidity}%` : 'Unavailable'}
            </dd>
          </div>

          <div className="rounded-lg bg-slate-50 p-2.5">
            <dt className="flex items-center gap-1.5 text-slate-600">
              <Wind className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
              Wind
            </dt>
            <dd className="mt-0.5 font-semibold text-slate-900">
              {formatWindSpeed(weather.windSpeedKmh, units)}
            </dd>
          </div>
        </dl>

        <div className="flex items-center justify-between text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1">
            <Thermometer className="h-3 w-3" aria-hidden="true" />
            {weather.provider}
          </span>
          <span>{formatTimestamp(weather.measuredAt)}</span>
        </div>
      </CardContent>
    </Card>
  );
}
