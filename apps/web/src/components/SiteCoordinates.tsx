import { useState } from 'react';
import { MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

async function geocodeAddress(address: string): Promise<{ lat: number; lng: number; displayName: string } | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(address)}`;
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) return null;
  const results = (await response.json()) as Array<{ lat: string; lon: string; display_name: string }>;
  const first = results[0];
  if (!first) return null;
  const lat = Number(first.lat);
  const lng = Number(first.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {
    lat,
    lng,
    displayName: first.display_name,
  };
}

const FIELD = 'flex flex-col gap-1.5 text-[13px] font-bold';

export function SiteCoordinates(props: {
  address: string;
  lat: string;
  lng: string;
  onLatChange: (value: string) => void;
  onLngChange: (value: string) => void;
  compact?: boolean;
}) {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function findPin() {
    if (!props.address.trim()) return;
    setBusy(true);
    setStatus(null);
    try {
      const result = await geocodeAddress(props.address);
      if (!result) {
        setStatus('No match found. Add latitude and longitude manually, or try a fuller address.');
        return;
      }
      props.onLatChange(result.lat.toFixed(6));
      props.onLngChange(result.lng.toFixed(6));
      setStatus(`Pin found: ${result.displayName}`);
    } catch {
      setStatus('Map lookup needs a connection. Add latitude and longitude manually.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn('flex flex-col gap-3.5 rounded-[20px] border border-ln bg-s2 p-3.5', props.compact && 'p-3')}>
      <div className="grid grid-cols-2 gap-3">
        <div className={FIELD}>
          <Label htmlFor="site-lat">Latitude</Label>
          <Input
            id="site-lat"
            value={props.lat}
            onChange={(event) => props.onLatChange(event.target.value)}
            inputMode="decimal"
            placeholder="5.603700"
          />
        </div>
        <div className={FIELD}>
          <Label htmlFor="site-lng">Longitude</Label>
          <Input
            id="site-lng"
            value={props.lng}
            onChange={(event) => props.onLngChange(event.target.value)}
            inputMode="decimal"
            placeholder="-0.187000"
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3.5">
        <Button
          type="button"
          size="sm"
          onClick={findPin}
          disabled={busy || !props.address.trim()}
        >
          <MapPin className="size-4" strokeWidth={1.8} /> {busy ? 'Finding…' : 'Find pin from address'}
        </Button>
        <span className="flex-1 text-xs text-mu" style={{ flexBasis: 180 }}>
          Latitude/longitude fixes the map pin. Without it, the site has no pin.
        </span>
      </div>
      {status && (
        <p className="mt-2 text-xs text-mu" role="status">
          {status}
        </p>
      )}
    </div>
  );
}
