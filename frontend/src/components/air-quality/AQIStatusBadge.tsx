import { cn } from '../../lib/utils';
import type { AQICategory } from '../../types/api';
import { getAqiBadgeStyle } from '../../utils/aqi';

export function AQIStatusBadge({
  category,
  aqi,
  className,
}: {
  category: AQICategory;
  aqi?: number | null;
  className?: string;
}) {
  const style = getAqiBadgeStyle(category);
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        style.bg,
        style.text,
        style.border,
        className
      )}
    >
      <span className={cn('h-2 w-2 rounded-full', style.dot)} aria-hidden="true" />
      <span>{category}</span>
      {aqi !== undefined && aqi !== null && <span className="opacity-80">({aqi})</span>}
    </span>
  );
}
