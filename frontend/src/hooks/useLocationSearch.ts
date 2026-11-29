import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { apiRequest } from '../services/apiClient';

export interface GeoSearchResult {
  id: string;
  name: string;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  displayName: string;
}

export function useLocationSearch(rawQuery: string, delayMs = 300) {
  const [debounced, setDebounced] = useState(rawQuery.trim());

  useEffect(() => {
    const trimmed = rawQuery.trim();
    const timer = setTimeout(() => setDebounced(trimmed), delayMs);
    return () => clearTimeout(timer);
  }, [rawQuery, delayMs]);

  return useQuery({
    queryKey: ['locations', 'search', debounced],
    enabled: debounced.length >= 2,
    staleTime: 5 * 60 * 1000,
    queryFn: () =>
      apiRequest<{ results: GeoSearchResult[] }>(
        `/locations/search?q=${encodeURIComponent(debounced)}`
      ).then((res) => res.results),
  });
}
