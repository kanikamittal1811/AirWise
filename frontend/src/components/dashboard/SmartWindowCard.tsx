import { DoorOpen } from 'lucide-react';
import type { WindowAdvice } from '../../types/api';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/primitives';

export function SmartWindowCard({ advice }: { advice?: WindowAdvice | null }) {
  if (!advice) return null;

  const badgeColors: Record<WindowAdvice['recommendation'], string> = {
    open_windows: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    ventilate_briefly: 'bg-sky-50 text-sky-800 border-sky-200',
    wait_for_better: 'bg-amber-50 text-amber-800 border-amber-200',
    keep_closed: 'bg-red-50 text-red-800 border-red-200',
    check_indoor_first: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <DoorOpen className="h-4 w-4 text-sky-600" />
          Smart Window Advisor
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div
          className={`inline-block rounded-lg border px-3 py-1.5 text-xs font-semibold ${
            badgeColors[advice.recommendation]
          }`}
        >
          {advice.headline}
        </div>
        <p className="text-xs leading-relaxed text-slate-600">{advice.explanation}</p>
        {!advice.indoorDataAvailable && (
          <p className="text-[11px] text-amber-700">
            Indoor air quality is currently unknown — log a reading in My Home for a direct indoor vs. outdoor comparison.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
