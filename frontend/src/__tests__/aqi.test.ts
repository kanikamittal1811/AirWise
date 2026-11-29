import { describe, expect, it } from 'vitest';
import { formatTemperature, formatWindSpeed, getAqiBadgeStyle } from '../utils/aqi';

describe('Frontend AQI & unit helpers', () => {
  it('returns distinct badge classes for AQI categories', () => {
    expect(getAqiBadgeStyle('Good').text).toContain('emerald');
    expect(getAqiBadgeStyle('Severe').text).toContain('purple');
  });

  it('formats temperature and wind speed for metric and imperial', () => {
    expect(formatTemperature(20, 'metric')).toBe('20°C');
    expect(formatTemperature(20, 'imperial')).toBe('68°F');
    expect(formatWindSpeed(10, 'metric')).toBe('10 km/h');
    expect(formatWindSpeed(null, 'metric')).toBe('—');
  });
});
