import type {
  ActivityRecommendation,
  AIBriefing,
  AIChatMessage,
  AirQualityForecastPoint,
  DashboardConfig,
  IndoorMeasurement,
  NormalizedAirQuality,
  NormalizedWeather,
  SavedLocation,
  UserPreferences,
  UserProfile,
  WindowAdvice,
} from '../../types/api';

const NOW = 1790000000000;

export const mockUserProfile: UserProfile = {
  name: 'Alex Rivera',
  email: 'alex@airwise.test',
  createdAt: NOW - 86400000,
  onboardingCompleted: true,
};

export const mockUserPreferences: UserPreferences = {
  preferredAQIStandard: 'US',
  preferredUnits: 'metric',
  defaultLocationId: 'loc-1',
  outdoorActivities: ['running', 'walking'],
  householdPreferences: {
    hasAirPurifier: true,
    sensitiveGroupInHousehold: false,
  },
};

export const mockLocations: SavedLocation[] = [
  {
    id: 'loc-1',
    name: 'San Francisco',
    city: 'San Francisco',
    country: 'United States',
    latitude: 37.7749,
    longitude: -122.4194,
    isDefault: true,
    createdAt: NOW - 86400000,
  },
  {
    id: 'loc-2',
    name: 'New Delhi',
    city: 'New Delhi',
    country: 'India',
    latitude: 28.6139,
    longitude: 77.209,
    isDefault: false,
    createdAt: NOW - 43200000,
  },
];

export const goodAqiFixture: NormalizedAirQuality = {
  locationName: 'San Francisco',
  latitude: 37.7749,
  longitude: -122.4194,
  aqi: 32,
  aqiStandard: 'US',
  category: 'Good',
  pm25: 7.4,
  pm10: 14.2,
  ozone: 42.0,
  no2: 11.5,
  so2: null,
  co: null,
  dominantPollutant: 'PM2.5',
  measuredAt: NOW,
  provider: 'Open-Meteo Air Quality',
  dataQualityStatus: 'live',
};

export const moderateAqiFixture: NormalizedAirQuality = {
  ...goodAqiFixture,
  aqi: 78,
  category: 'Moderate',
  pm25: 24.5,
  pm10: 45.0,
};

export const poorAqiFixture: NormalizedAirQuality = {
  ...goodAqiFixture,
  aqi: 138,
  category: 'Poor',
  pm25: 50.2,
  pm10: 88.0,
};

export const severeAqiFixture: NormalizedAirQuality = {
  ...goodAqiFixture,
  locationName: 'New Delhi',
  aqi: 285,
  category: 'Severe',
  pm25: 195.0,
  pm10: 290.0,
  dataQualityStatus: 'stale',
};

export const missingAqiFixture: NormalizedAirQuality = {
  ...goodAqiFixture,
  aqi: null,
  category: 'Unknown',
  pm25: null,
  pm10: null,
  ozone: null,
  no2: null,
  dominantPollutant: null,
  dataQualityStatus: 'unavailable',
};

export const mockWeatherFixture: NormalizedWeather = {
  latitude: 37.7749,
  longitude: -122.4194,
  temperatureC: 19.5,
  humidity: 62,
  windSpeedKmh: 16,
  windDirectionDeg: 270,
  condition: 'Partly cloudy',
  measuredAt: NOW,
  provider: 'Open-Meteo Weather',
  isStale: false,
};

export const mockForecastFixture: AirQualityForecastPoint[] = [
  {
    timestamp: NOW + 3600000,
    aqi: 36,
    category: 'Good',
    pm25: 8.5,
    pm10: 16.0,
    ozone: 44,
    no2: 12,
    isForecast: true,
  },
  {
    timestamp: NOW + 7200000,
    aqi: 48,
    category: 'Good',
    pm25: 11.2,
    pm10: 20.4,
    ozone: 49,
    no2: 14,
    isForecast: true,
  },
  {
    timestamp: NOW + 10800000,
    aqi: 64,
    category: 'Moderate',
    pm25: 18.0,
    pm10: 30.1,
    ozone: 55,
    no2: 18,
    isForecast: true,
  },
];

export const mockDashboardConfig: DashboardConfig = {
  widgets: [
    { id: 'aqi-overview', type: 'aqi-overview', position: 0, visible: true, size: 'lg' },
    { id: 'daily-briefing', type: 'daily-briefing', position: 1, visible: true, size: 'md' },
    { id: 'weather', type: 'weather', position: 2, visible: true, size: 'sm' },
    { id: 'aqi-trend', type: 'aqi-trend', position: 3, visible: true, size: 'lg' },
    { id: 'smart-window', type: 'smart-window', position: 4, visible: true, size: 'md' },
  ],
  updatedAt: NOW,
};

export const mockIndoorMeasurements: IndoorMeasurement[] = [
  {
    id: 'ind-1',
    room: 'Living Room',
    pm25: 9.2,
    pm10: 15.0,
    aqi: 38,
    temperatureC: 21.5,
    humidity: 48,
    measuredAt: NOW - 1800000,
    notes: 'Purifier on auto mode',
  },
];

export const mockActivityRecommendations: ActivityRecommendation[] = [
  {
    activity: 'running',
    label: 'Running',
    status: 'recommended',
    currentAqi: 32,
    forecastAqi: 36,
    suggestedDurationMinutes: 40,
    suggestedIntensity: 'normal',
    explanation: 'Current AQI (32) is favorable for running.',
    indoorAlternative: 'Indoor treadmill session or low-impact cardio.',
    bestWindow: '7:00 AM – 9:00 AM (Forecast AQI ~32)',
  },
  {
    activity: 'walking',
    label: 'Walking',
    status: 'recommended',
    currentAqi: 32,
    forecastAqi: 36,
    suggestedDurationMinutes: 45,
    suggestedIntensity: 'normal',
    explanation: 'Current AQI (32) is favorable for walking.',
    indoorAlternative: 'Indoor walking or light stretching.',
    bestWindow: '7:00 AM – 9:00 AM (Forecast AQI ~32)',
  },
];

export const mockWindowAdvice: WindowAdvice = {
  recommendation: 'open_windows',
  headline: 'Open windows for fresh air',
  explanation: 'Outdoor AQI (32) is good and cleaner than or comparable to your indoor reading.',
  indoorDataAvailable: true,
  outdoorAqi: 32,
  indoorAqi: 38,
};

export const mockAiBriefing: AIBriefing = {
  id: 'loc-1_2026-11-28',
  date: '2026-11-28',
  modelId: 'gemini-3.1-flash-lite',
  createdAt: NOW,
  dataSnapshot: {
    aqi: 32,
    category: 'Good',
    pm25: 7.4,
    measuredAt: NOW,
    provider: 'Open-Meteo Air Quality',
  },
  generatedContent: {
    summary: 'Air quality is good in San Francisco today.',
    currentConditions: 'PM2.5 is low at 7.4 µg/m³.',
    activityRecommendation: {
      status: 'recommended',
      reason: 'Low particulate pollution.',
    },
    bestActivityWindow: '7:00 AM – 9:00 AM',
    indoorRecommendations: ['Natural ventilation is favorable today.'],
    actions: ['Enjoy outdoor activities as planned.'],
    dataTimestamp: new Date(NOW).toISOString(),
  },
};

export const mockChatMessages: AIChatMessage[] = [
  {
    id: 'msg-1',
    role: 'user',
    content: 'Should I run this evening?',
    createdAt: NOW - 60000,
  },
  {
    id: 'msg-2',
    role: 'assistant',
    content: 'Based on current AQI (32, Good), evening running conditions are favorable.',
    sources: ['Open-Meteo Air Quality'],
    modelId: 'gemini-3.1-flash-lite',
    createdAt: NOW - 50000,
  },
];
