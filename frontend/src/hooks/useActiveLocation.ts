import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { apiRequest } from '../services/apiClient';
import { useUIStore } from '../stores/uiStore';
import type { SavedLocation } from '../types/api';

export function useActiveLocation() {
  const selectedLocationId = useUIStore((s) => s.selectedLocationId);
  const setSelectedLocationId = useUIStore((s) => s.setSelectedLocationId);

  const query = useQuery({
    queryKey: ['locations'],
    queryFn: () => apiRequest<{ locations: SavedLocation[] }>('/locations'),
  });

  const locations = query.data?.locations ?? [];

  const activeLocation = useMemo(
    () =>
      locations.find((l) => l.id === selectedLocationId) ??
      locations.find((l) => l.isDefault) ??
      locations[0] ??
      null,
    [locations, selectedLocationId]
  );

  return {
    locations,
    activeLocation,
    setSelectedLocationId,
    isLoading: query.isLoading,
    error: query.error,
  };
}
