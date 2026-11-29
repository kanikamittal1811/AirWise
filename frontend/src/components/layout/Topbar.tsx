import { LogOut, MapPin, Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { useActiveLocation } from '../../hooks/useActiveLocation';
import { useAuth } from '../../hooks/useAuth';
import { LocationSelectorModal } from '../forms/LocationSelectorModal';
import { Button } from '../ui/primitives';

export function Topbar() {
  const { user, signOut } = useAuth();
  const { locations, activeLocation, setSelectedLocationId } = useActiveLocation();
  const [modalOpen, setModalOpen] = useState(false);
  const manageBtnRef = useRef<HTMLButtonElement | null>(null);

  const handleCloseModal = () => {
    setModalOpen(false);
    manageBtnRef.current?.focus();
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-6 backdrop-blur">
      <div className="flex items-center gap-3">
        <MapPin className="h-4 w-4 text-sky-700" aria-hidden="true" />
        {locations.length > 0 ? (
          <select
            aria-label="Select saved location"
            value={activeLocation?.id ?? ''}
            onChange={(e) => setSelectedLocationId(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
          >
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name} ({loc.country}){loc.isDefault ? ' • Default' : ''}
              </option>
            ))}
          </select>
        ) : (
          <span className="text-sm text-slate-600">No location selected</span>
        )}
        <Button
          ref={manageBtnRef}
          variant="outline"
          size="sm"
          onClick={() => setModalOpen(true)}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Manage Locations
        </Button>
      </div>

      <div className="flex items-center gap-4">
        <div className="text-right">
          <div className="text-xs font-semibold text-slate-900">
            {user?.displayName || user?.email || 'User'}
          </div>
          <div className="text-[11px] text-slate-600">{user?.email}</div>
        </div>
        <Button variant="ghost" size="sm" onClick={signOut} title="Sign out" aria-label="Sign out">
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only md:not-sr-only">Sign out</span>
        </Button>
      </div>

      {modalOpen && <LocationSelectorModal onClose={handleCloseModal} />}
    </header>
  );
}
