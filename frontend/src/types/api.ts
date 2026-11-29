export type AQIStandard = 'US' | 'IN' | 'EU';
export type UnitSystem = 'metric' | 'imperial';
export type AQICategory = 'Good' | 'Moderate' | 'Poor' | 'Very Poor' | 'Severe' | 'Unknown';

export interface UserProfile {
  name: string;
  email: string;
  createdAt: number;
  onboardingCompleted?: boolean;
}

export interface UserPreferences {
  preferredAQIStandard: AQIStandard;
  preferredUnits: UnitSystem;
  defaultLocationId: string | null;
  outdoorActivities: string[];
  householdPreferences: {
    hasAirPurifier?: boolean;
    hasIndoorPlants?: boolean;
    naturalVentilationPreferred?: boolean;
    sensitiveGroupInHousehold?: boolean;
  };
}

export interface SavedLocation {
  id: string;
  name: string;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  isDefault: boolean;
  createdAt: number;
}

export interface NormalizedAirQuality {
  locationName: string;
  latitude: number;
  longitude: number;
  aqi: number | null;
  aqiStandard: AQIStandard;
  category: AQICategory;
  pm25: number | null;
  pm10: number | null;
  ozone: number | null;
  no2: number | null;
  so2: number | null;
  co: number | null;
  dominantPollutant: string | null;
  measuredAt: number;
  provider: string;
  dataQualityStatus: 'live' | 'stale' | 'unavailable';
}

export interface AirQualityForecastPoint {
  timestamp: number;
  aqi: number | null;
  category: AQICategory;
  pm25: number | null;
  pm10: number | null;
  ozone: number | null;
  no2: number | null;
  isForecast: true;
}

export interface NormalizedWeather {
  latitude: number;
  longitude: number;
  temperatureC: number | null;
  humidity: number | null;
  windSpeedKmh: number | null;
  windDirectionDeg: number | null;
  condition: string;
  measuredAt: number;
  provider: string;
  isStale: boolean;
}

export type WidgetType =
  | 'aqi-overview'
  | 'aqi-trend'
  | 'pm25-chart'
  | 'pm10-chart'
  | 'weather'
  | 'activity-recommendations'
  | 'indoor-air'
  | 'daily-briefing'
  | 'exposure-history'
  | 'family-summary'
  | 'alerts'
  | 'smart-window';

export interface DashboardWidget {
  id: string;
  type: WidgetType;
  position: number;
  visible: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export interface DashboardConfig {
  widgets: DashboardWidget[];
  updatedAt: number;
}

export interface ActivityRecommendation {
  activity: string;
  label: string;
  status: 'recommended' | 'caution' | 'reduce_intensity' | 'avoid_outdoor';
  currentAqi: number | null;
  forecastAqi: number | null;
  suggestedDurationMinutes: number;
  suggestedIntensity: string;
  explanation: string;
  indoorAlternative: string;
  bestWindow: string | null;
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

export interface IndoorMeasurement {
  id: string;
  room: string;
  pm25: number | null;
  pm10: number | null;
  aqi: number | null;
  temperatureC: number | null;
  humidity: number | null;
  measuredAt: number;
  notes?: string;
}

export interface PurifierRecord {
  id: string;
  brand: string;
  model: string;
  roomSizeSqm: number | null;
  cadrM3h: number | null;
  filterType: string;
  filterReplacedAt: number | null;
  estimatedIntervalDays: number;
  maintenanceEvents: Array<{ id: string; date: number; note: string }>;
}

export interface FamilyMember {
  id: string;
  name: string;
  ageRange: 'child' | 'teen' | 'adult' | 'senior';
  activityPreferences: string[];
  sensitivityPreferences: string[];
  outdoorSchedule?: string;
  createdAt: number;
}

export interface ExposureLog {
  id: string;
  activity: string;
  durationMinutes: number;
  locationName: string;
  aqi: number | null;
  pm25: number | null;
  environment: 'indoor' | 'outdoor';
  notes?: string;
  loggedAt: number;
}

export interface AlertRule {
  id: string;
  name: string;
  locationId: string | null;
  aqiThreshold: number | null;
  pm25Threshold: number | null;
  forecastSpikeAlert: boolean;
  preferredWindowAlert: boolean;
  channels: { inApp: boolean; browser: boolean; email: boolean };
  enabled: boolean;
  createdAt: number;
}

export interface CommunityReport {
  id: string;
  userId: string;
  type: 'construction_dust' | 'waste_burning' | 'traffic_congestion' | 'industrial_smoke' | 'fire' | 'other';
  locationName: string;
  latitude: number;
  longitude: number;
  description: string;
  imageUrl?: string;
  reportedAqi?: number | null;
  observedAt: number;
  createdAt: number;
  moderationStatus: 'pending' | 'approved' | 'flagged';
  isCommunityReport: true;
}

export interface AIBriefing {
  id: string;
  date: string;
  modelId: string;
  createdAt: number;
  dataSnapshot: {
    aqi: number | null;
    category: AQICategory;
    pm25: number | null;
    measuredAt: number;
    provider: string;
  };
  generatedContent: {
    summary: string;
    currentConditions: string;
    activityRecommendation: {
      status: string;
      reason: string;
    };
    bestActivityWindow: string | null;
    indoorRecommendations: string[];
    householdConsiderations?: string[];
    actions: string[];
    dataTimestamp: string;
  };
}

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: string[];
  modelId?: string;
  createdAt: number;
}
