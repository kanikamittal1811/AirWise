export interface RouteOption {
  id: string;
  label: string;
  distanceKm: number;
  durationMinutes: number;
  coordinates: Array<[number, number]>; // [lat, lon]
  provider: string;
  isEstimate: boolean;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function fetchRoutes(
  startLat: number,
  startLon: number,
  endLat: number,
  endLon: number,
  travelMode: 'walking' | 'cycling' | 'driving'
): Promise<RouteOption[]> {
  const profile =
    travelMode === 'walking' ? 'foot' : travelMode === 'cycling' ? 'bike' : 'driving';

  try {
    const url = `https://router.project-osrm.org/route/v1/${profile}/${startLon},${startLat};${endLon},${endLat}?alternatives=true&overview=full&geometries=geojson`;
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });

    if (response.ok) {
      const json = (await response.json()) as {
        routes?: Array<{
          distance: number;
          duration: number;
          geometry?: { coordinates?: Array<[number, number]> };
        }>;
      };

      if (json.routes && json.routes.length > 0) {
        return json.routes.slice(0, 3).map((r, idx) => ({
          id: `route-${idx + 1}`,
          label: idx === 0 ? 'Primary Route' : `Alternative Route ${idx}`,
          distanceKm: Math.round((r.distance / 1000) * 100) / 100,
          durationMinutes: Math.max(1, Math.round(r.duration / 60)),
          coordinates: (r.geometry?.coordinates ?? []).map(([lon, lat]) => [lat, lon]),
          provider: 'OSRM',
          isEstimate: true,
        }));
      }
    }
  } catch {
    // Fall through to geometric estimate if routing service is unavailable
  }

  const dist = Math.max(0.2, Math.round(haversineKm(startLat, startLon, endLat, endLon) * 1.25 * 100) / 100);
  const speedKmh = travelMode === 'walking' ? 4.8 : travelMode === 'cycling' ? 15 : 35;

  return [
    {
      id: 'route-estimate-1',
      label: 'Direct Estimate (Routing service unavailable)',
      distanceKm: dist,
      durationMinutes: Math.max(1, Math.round((dist / speedKmh) * 60)),
      coordinates: [
        [startLat, startLon],
        [endLat, endLon],
      ],
      provider: 'Geometric Estimate',
      isEstimate: true,
    },
  ];
}
