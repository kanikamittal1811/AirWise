import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, MapPin, Search, Star, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocationSearch, type GeoSearchResult } from '../../hooks/useLocationSearch';
import { apiRequest } from '../../services/apiClient';
import { useUIStore } from '../../stores/uiStore';
import type { SavedLocation } from '../../types/api';
import { Button, Input, Label } from '../ui/primitives';

export function LocationSelectorModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const { setSelectedLocationId } = useUIStore();
  const [query, setQuery] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const { data: searchResults = [], isFetching: searching, refetch: runSearch } = useLocationSearch(query);

  useEffect(() => {
    searchInputRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const { data: locData } = useQuery({
    queryKey: ['locations'],
    queryFn: () => apiRequest<{ locations: SavedLocation[] }>('/locations'),
  });

  const addMutation = useMutation({
    mutationFn: (geo: GeoSearchResult) =>
      apiRequest<{ location: SavedLocation }>('/locations', {
        method: 'POST',
        body: JSON.stringify({
          name: geo.name,
          city: geo.city,
          country: geo.country,
          latitude: geo.latitude,
          longitude: geo.longitude,
        }),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['locations'] });
      setSelectedLocationId(res.location.id);
      setQuery('');
      setStatusMessage(`Saved ${res.location.name} to your locations.`);
    },
  });

  const setDefaultMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/locations/${id}/default`, { method: 'POST' }),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['locations'] });
      setSelectedLocationId(id);
      setStatusMessage('Updated default location.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/locations/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['locations'] });
      setStatusMessage('Location removed.');
    },
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length >= 2) {
      void runSearch();
    }
  };

  const dialog = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="location-modal-title" className="text-lg font-semibold text-slate-900">
            Manage Locations
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Manage Locations dialog"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-6">
          <form onSubmit={handleSearch} className="mt-4">
          <Label htmlFor="location-search-input">Search city or region</Label>
          <div className="flex gap-2">
            <Input
              ref={searchInputRef}
              id="location-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. New Delhi, London, Tokyo"
            />
            <Button type="submit" disabled={searching}>
              <Search className="h-4 w-4" aria-hidden="true" />
              {searching ? 'Searching...' : 'Search'}
            </Button>
          </div>
        </form>

        {statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900"
          >
            {statusMessage}
          </div>
        )}

        {searchResults.length > 0 && (
          <div
            aria-label="Search results"
            className="mt-3 max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2"
          >
            {searchResults.map((geo) => (
              <div
                key={geo.id}
                className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-sm shadow-sm"
              >
                <div>
                  <div className="font-medium text-slate-900">{geo.displayName}</div>
                  <div className="text-xs text-slate-600">
                    {geo.latitude.toFixed(3)}, {geo.longitude.toFixed(3)}
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={() => addMutation.mutate(geo)}
                  disabled={addMutation.isPending}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Save {geo.name}
                </Button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Saved Locations
          </h3>
          <ul className="mt-2 space-y-2">
            {(locData?.locations ?? []).map((loc) => (
              <li
                key={loc.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 text-sky-700" aria-hidden="true" />
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      {loc.name}, {loc.country}
                    </div>
                    <div className="text-xs text-slate-600">
                      {loc.latitude.toFixed(2)}, {loc.longitude.toFixed(2)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant={loc.isDefault ? 'secondary' : 'outline'}
                    size="sm"
                    onClick={() => setDefaultMutation.mutate(loc.id)}
                    disabled={loc.isDefault}
                  >
                    <Star className="h-3.5 w-3.5" aria-hidden="true" />
                    {loc.isDefault ? 'Default' : 'Set Default'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Delete ${loc.name}`}
                    onClick={() => deleteMutation.mutate(loc.id)}
                  >
                    <Trash2 className="h-4 w-4 text-slate-600 hover:text-red-700" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
            {(locData?.locations ?? []).length === 0 && (
              <li className="py-4 text-center text-sm text-slate-600">
                No saved locations yet. Search above to add your primary location.
              </li>
            )}
          </ul>
        </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(dialog, document.body) : dialog;
}
