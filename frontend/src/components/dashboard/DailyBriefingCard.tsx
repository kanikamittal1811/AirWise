import { RefreshCw, Sparkles } from 'lucide-react';
import type { AIBriefing } from '../../types/api';
import { Button, Card, CardContent, CardHeader, CardTitle } from '../ui/primitives';

export function DailyBriefingCard({
  briefing,
  loading,
  onRegenerate,
}: {
  briefing?: AIBriefing | null;
  loading?: boolean;
  onRegenerate: () => void;
}) {
  const c = briefing?.generatedContent;

  return (
    <Card className="h-full border-sky-200 bg-gradient-to-br from-white to-sky-50/40">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-sky-700" aria-hidden="true" />
          AI Daily Briefing
        </CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={onRegenerate}
          disabled={loading}
          aria-label="Refresh AI Daily Briefing"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          {loading ? 'Generating...' : 'Refresh'}
        </Button>
      </CardHeader>
      <CardContent aria-live="polite">
        {!c ? (
          <div className="py-6 text-sm text-slate-600">
            Click Refresh to generate today&apos;s personalized air-quality briefing.
          </div>
        ) : (
          <div className="space-y-3 text-sm">
            <p className="font-medium text-slate-900">{c.summary}</p>
            <p className="text-xs text-slate-700">{c.currentConditions}</p>

            {c.bestActivityWindow && (
              <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                <span className="font-semibold">Best Outdoor Window:</span> {c.bestActivityWindow}
              </div>
            )}

            <div>
              <div className="text-xs font-semibold text-slate-800">Suggested Actions</div>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-slate-700">
                {c.actions.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-[11px] text-slate-600">
              <span>Model: {briefing.modelId}</span>
              <span>Data: {new Date(c.dataTimestamp).toLocaleTimeString()}</span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
