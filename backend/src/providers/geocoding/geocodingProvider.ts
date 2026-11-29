export interface GeocodingResult {
  id: string;
  name: string;
  city: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
  displayName: string;
}

export async function searchLocations(query: string): Promise<GeocodingResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name', trimmed);
  url.searchParams.set('count', '8');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

  const response = await fetch(url.toString(), {
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(`Geocoding provider returned ${response.status}`);
  }

  const data = (await response.json()) as {
    results?: Array<{
      id: number;
      name: string;
      country?: string;
      admin1?: string;
      latitude: number;
      longitude: number;
    }>;
  };

  return (data.results ?? []).map((item) => {
    const parts = [item.name, item.admin1, item.country].filter(Boolean);
    return {
      id: `geo-${item.id}`,
      name: item.name,
      city: item.name,
      country: item.country ?? 'Unknown',
      admin1: item.admin1,
      latitude: item.latitude,
      longitude: item.longitude,
      displayName: parts.join(', '),
    };
  });
}
