import { useState } from 'react';
import { Table2 } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AirQualityForecastPoint } from '../../types/api';
import { Button, Card, CardContent, CardHeader, CardTitle } from '../ui/primitives';

export function AQITrendChart({
  forecast,
  metric = 'aqi',
  title = 'Hourly AQI Forecast (Next 24h)',
}: {
  forecast: AirQualityForecastPoint[];
  metric?: 'aqi' | 'pm25' | 'pm10';
  title?: string;
}) {
  const [showTable, setShowTable] = useState(false);

  const chartData = forecast.slice(0, 24).map((pt) => ({
    time: new Date(pt.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    value: metric === 'aqi' ? pt.aqi : metric === 'pm25' ? pt.pm25 : pt.pm10,
    category: pt.category,
  }));

  const validPoints = chartData.filter((d) => d.value !== null && d.value !== undefined);
  const firstPt = validPoints[0];
  const lastPt = validPoints[validPoints.length - 1];
  const minVal = validPoints.length
    ? Math.min(...validPoints.map((d) => Number(d.value)))
    : null;
  const maxVal = validPoints.length
    ? Math.max(...validPoints.map((d) => Number(d.value)))
    : null;

  const summaryText =
    validPoints.length > 1 && firstPt && lastPt
      ? `${metric.toUpperCase()} forecast ranges from ${minVal} to ${maxVal} over the next 24 hours (${firstPt.value} at ${firstPt.time} to ${lastPt.value} at ${lastPt.time}).`
      : 'Forecast data is currently unavailable.';

  const strokeColor = metric === 'aqi' ? '#0369a1' : metric === 'pm25' ? '#b45309' : '#6d28d9';

  return (
    <Card className="h-full">
      <CardHeader>
        <div>
          <CardTitle>{title}</CardTitle>
          <p className="text-[11px] text-slate-600">
            Forecast values — subject to atmospheric changes
          </p>
        </div>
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
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">{summaryText}</p>

        {chartData.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-600">
            Forecast data is currently unavailable.
          </div>
        ) : showTable ? (
          <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <caption className="sr-only">{title}</caption>
              <thead className="sticky top-0 bg-slate-100 text-slate-800">
                <tr>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Time
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    {metric.toUpperCase()}
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Category
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {chartData.map((row, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-1.5 text-slate-800">{row.time}</td>
                    <td className="px-3 py-1.5 font-medium text-slate-900">
                      {row.value ?? 'N/A'}
                    </td>
                    <td className="px-3 py-1.5 text-slate-700">{row.category}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="h-56 w-full" role="img" aria-label={`${title}. ${summaryText}`}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id={`grad-${metric}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={strokeColor} stopOpacity={0.25} />
                    <stop offset="95%" stopColor={strokeColor} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#475569' }} interval={3} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '0.75rem',
                    borderColor: '#cbd5e1',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  name={metric.toUpperCase()}
                  stroke={strokeColor}
                  strokeWidth={2}
                  fill={`url(#grad-${metric})`}
                  connectNulls
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
