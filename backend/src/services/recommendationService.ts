import type {
  AirQualityForecastPoint,
  IndoorMeasurement,
  NormalizedAirQuality,
  NormalizedWeather,
  UserPreferences,
} from '../types/domain.js';

export type ActivityType =
  | 'walking'
  | 'running'
  | 'cycling'
  | 'outdoor_gym'
  | 'yoga'
  | 'general_recreation';

export interface ActivityRecommendation {
  activity: ActivityType;
  label: string;
  status: 'recommended' | 'caution' | 'reduce_intensity' | 'avoid_outdoor';
  currentAqi: number | null;
  forecastAqi: number | null;
  suggestedDurationMinutes: number;
  suggestedIntensity: 'normal' | 'moderate' | 'light' | 'indoor_alternative';
  explanation: string;
  indoorAlternative: string;
  bestWindow: string | null;
}

const ACTIVITY_META: Record<
  ActivityType,
  { label: string; sensitivityFactor: number; indoorAlternative: string; defaultDuration: number }
> = {
  walking: {
    label: 'Walking',
    sensitivityFactor: 0.9,
    indoorAlternative: 'Indoor walking or light stretching in a well-ventilated space.',
    defaultDuration: 45,
  },
  running: {
    label: 'Running',
    sensitivityFactor: 1.35,
    indoorAlternative: 'Indoor treadmill session or low-impact cardio.',
    defaultDuration: 40,
  },
  cycling: {
    label: 'Cycling',
    sensitivityFactor: 1.3,
    indoorAlternative: 'Indoor stationary cycling or strength training.',
    defaultDuration: 45,
  },
  outdoor_gym: {
    label: 'Outdoor Gym',
    sensitivityFactor: 1.2,
    indoorAlternative: 'Indoor bodyweight circuit or gym workout.',
    defaultDuration: 45,
  },
  yoga: {
    label: 'Yoga',
    sensitivityFactor: 0.85,
    indoorAlternative: 'Indoor yoga or mobility session.',
    defaultDuration: 45,
  },
  general_recreation: {
    label: 'General Outdoor Recreation',
    sensitivityFactor: 1.0,
    indoorAlternative: 'Indoor recreational activities or board/social games.',
    defaultDuration: 60,
  },
};

export function findBestActivityWindow(forecast: AirQualityForecastPoint[]): string | null {
  const now = Date.now();
  const next24h = forecast.filter(
    (p) => p.timestamp >= now && p.timestamp <= now + 24 * 3600 * 1000 && p.aqi !== null
  );
  if (next24h.length === 0) return null;

  let best = next24h[0];
  for (const point of next24h) {
    if ((point.aqi ?? 999) < (best.aqi ?? 999)) {
      best = point;
    }
  }
  if ((best.aqi ?? 999) > 150) return null;

  const start = new Date(best.timestamp);
  const end = new Date(best.timestamp + 2 * 3600 * 1000);
  const fmt = (d: Date) =>
    d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

  return `${fmt(start)} – ${fmt(end)} (Forecast AQI ~${best.aqi})`;
}

export function generateActivityRecommendations(
  current: NormalizedAirQuality | null,
  forecast: AirQualityForecastPoint[],
  preferences: UserPreferences | null
): ActivityRecommendation[] {
  const aqi = current?.aqi ?? null;
  const nextForecast = forecast.find((f) => f.timestamp > Date.now() && f.aqi !== null);
  const forecastAqi = nextForecast?.aqi ?? null;
  const sensitive = preferences?.householdPreferences?.sensitiveGroupInHousehold ?? false;
  const bestWindow = findBestActivityWindow(forecast);

  return (Object.keys(ACTIVITY_META) as ActivityType[]).map((activity) => {
    const meta = ACTIVITY_META[activity];
    if (aqi === null) {
      return {
        activity,
        label: meta.label,
        status: 'caution',
        currentAqi: null,
        forecastAqi,
        suggestedDurationMinutes: 30,
        suggestedIntensity: 'light',
        explanation:
          'Current air-quality data is unavailable. Check local conditions before planning strenuous outdoor activity.',
        indoorAlternative: meta.indoorAlternative,
        bestWindow,
      };
    }

    const effectiveAqi = aqi * meta.sensitivityFactor * (sensitive ? 1.15 : 1.0);

    if (effectiveAqi <= 60) {
      return {
        activity,
        label: meta.label,
        status: 'recommended',
        currentAqi: aqi,
        forecastAqi,
        suggestedDurationMinutes: meta.defaultDuration,
        suggestedIntensity: 'normal',
        explanation: `Current AQI (${aqi}) is favorable for ${meta.label.toLowerCase()}.`,
        indoorAlternative: meta.indoorAlternative,
        bestWindow,
      };
    }

    if (effectiveAqi <= 115) {
      return {
        activity,
        label: meta.label,
        status: 'caution',
        currentAqi: aqi,
        forecastAqi,
        suggestedDurationMinutes: Math.round(meta.defaultDuration * 0.75),
        suggestedIntensity: 'moderate',
        explanation: `Current AQI (${aqi}) is moderate. Consider moderate pacing and shorter duration, especially if sensitive to air pollution.`,
        indoorAlternative: meta.indoorAlternative,
        bestWindow,
      };
    }

    if (effectiveAqi <= 170) {
      return {
        activity,
        label: meta.label,
        status: 'reduce_intensity',
        currentAqi: aqi,
        forecastAqi,
        suggestedDurationMinutes: 20,
        suggestedIntensity: 'light',
        explanation: `Air quality is elevated (AQI ${aqi}). Reduce intensity and duration outdoors, or switch to an indoor alternative.`,
        indoorAlternative: meta.indoorAlternative,
        bestWindow,
      };
    }

    return {
      activity,
      label: meta.label,
      status: 'avoid_outdoor',
      currentAqi: aqi,
      forecastAqi,
      suggestedDurationMinutes: 0,
      suggestedIntensity: 'indoor_alternative',
      explanation: `Outdoor ${meta.label.toLowerCase()} is not recommended during this period due to high pollution (AQI ${aqi}).`,
      indoorAlternative: meta.indoorAlternative,
      bestWindow,
    };
  });
}

export interface WindowAdvice {
  recommendation:
    | 'open_windows'
    | 'keep_closed'
    | 'ventilate_briefly'
    | 'wait_for_better'
    | 'check_indoor_first';
  headline: string;
  explanation: string;
  indoorDataAvailable: boolean;
  outdoorAqi: number | null;
  indoorAqi: number | null;
}

export function generateSmartWindowAdvice(
  outdoor: NormalizedAirQuality | null,
  weather: NormalizedWeather | null,
  latestIndoor: IndoorMeasurement | null,
  forecast: AirQualityForecastPoint[]
): WindowAdvice {
  const outdoorAqi = outdoor?.aqi ?? null;
  const indoorAqi = latestIndoor?.aqi ?? null;
  const indoorDataAvailable = latestIndoor !== null && (latestIndoor.pm25 !== null || latestIndoor.aqi !== null);

  if (outdoorAqi === null) {
    return {
      recommendation: 'check_indoor_first',
      headline: 'Outdoor air-quality data unavailable',
      explanation:
        'Cannot compare outdoor conditions right now. Log an indoor reading or wait for outdoor sensor updates before ventilating.',
      indoorDataAvailable,
      outdoorAqi: null,
      indoorAqi,
    };
  }

  if (!indoorDataAvailable) {
    if (outdoorAqi <= 50) {
      return {
        recommendation: 'ventilate_briefly',
        headline: 'Outdoor air is good — brief ventilation is reasonable',
        explanation: `Outdoor AQI is ${outdoorAqi} (${outdoor?.category}). Because no indoor measurement is logged, we cannot confirm indoor air quality, but outdoor air is clean.`,
        indoorDataAvailable: false,
        outdoorAqi,
        indoorAqi: null,
      };
    }
    return {
      recommendation: 'check_indoor_first',
      headline: 'Check indoor air quality before opening windows',
      explanation: `Outdoor AQI is ${outdoorAqi} (${outdoor?.category}). No indoor air-quality measurement is available to compare against outdoor air.`,
      indoorDataAvailable: false,
      outdoorAqi,
      indoorAqi: null,
    };
  }

  const effectiveIndoorAqi = indoorAqi ?? (latestIndoor?.pm25 !== null ? Math.round((latestIndoor.pm25 / 35.4) * 100) : null);
  const windNote =
    weather?.windSpeedKmh && weather.windSpeedKmh > 12
      ? ' Moderate breeze will speed up air exchange.'
      : '';

  if (outdoorAqi <= 50 && (effectiveIndoorAqi === null || outdoorAqi <= effectiveIndoorAqi)) {
    return {
      recommendation: 'open_windows',
      headline: 'Open windows for fresh air',
      explanation: `Outdoor AQI (${outdoorAqi}) is good and cleaner than or comparable to your indoor reading.${windNote}`,
      indoorDataAvailable: true,
      outdoorAqi,
      indoorAqi: effectiveIndoorAqi,
    };
  }

  if (outdoorAqi > 120) {
    const betterLater = findBestActivityWindow(forecast);
    return {
      recommendation: betterLater ? 'wait_for_better' : 'keep_closed',
      headline: 'Keep windows closed',
      explanation: `Outdoor AQI is elevated at ${outdoorAqi}.${betterLater ? ` Better outdoor window expected around ${betterLater}.` : ' Keep windows closed and run indoor filtration if available.'}`,
      indoorDataAvailable: true,
      outdoorAqi,
      indoorAqi: effectiveIndoorAqi,
    };
  }

  return {
    recommendation: 'ventilate_briefly',
    headline: 'Ventilate briefly if needed',
    explanation: `Outdoor AQI is ${outdoorAqi} (${outdoor?.category}). Short 10–15 minute cross-ventilation can refresh indoor air without prolonged outdoor pollutant entry.${windNote}`,
    indoorDataAvailable: true,
    outdoorAqi,
    indoorAqi: effectiveIndoorAqi,
  };
}
