import { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

type GeoResult = { lat: number; lng: number; displayName: string };

function parseResults(data: Array<{ lat: string; lon: string; display_name: string }>): GeoResult[] {
  return data.flatMap((item) => {
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];
    return [{ lat, lng, displayName: item.display_name }];
  });
}

async function searchAddresses(query: string, signal: AbortSignal, limit = 5): Promise<GeoResult[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=${limit}&q=${encodeURIComponent(query)}`;
  const response = await fetch(url, { headers: { Accept: 'application/json' }, signal });
  if (!response.ok) throw new Error('lookup failed');
  return parseResults(await response.json());
}

const FIELD = 'flex flex-col gap-1.5 text-[13px] font-bold';
const ADDRESS_INPUT =
  'h-[52px] rounded-2xl border-ln bg-s2 px-4 text-[17px] text-tx placeholder:text-[#7d786b] focus-visible:border-gold';

export function SiteCoordinates(props: {
  address: string;
  onAddressChange: (value: string) => void;
  lat: string;
  lng: string;
  onLatChange: (value: string) => void;
  onLngChange: (value: string) => void;
  compact?: boolean;
}) {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [suggestions, setSuggestions] = useState<GeoResult[]>([]);
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(-1);
  const skipNextSearch = useRef(false);
  const userTyped = useRef(false);

  useEffect(() => {
    if (skipNextSearch.current) {
      skipNextSearch.current = false;
      return;
    }
    if (!userTyped.current) return;
    const query = props.address.trim();
    if (query.length < 3) {
      setSuggestions([]);
      setOpen(false);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    setSearching(false);
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setFailed(false);
      setOpen(true);
      try {
        const results = await searchAddresses(query, controller.signal);
        if (controller.signal.aborted) return;
        setSuggestions(results);
        setActive(-1);
      } catch {
        if (controller.signal.aborted) return;
        setSuggestions([]);
        setFailed(true);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [props.address]);

  function pick(result: GeoResult) {
    skipNextSearch.current = true;
    props.onAddressChange(result.displayName);
    props.onLatChange(result.lat.toFixed(6));
    props.onLngChange(result.lng.toFixed(6));
    setSuggestions([]);
    setOpen(false);
    setActive(-1);
    setStatus(`Pin found: ${result.displayName}`);
  }

  async function findPin() {
    if (!props.address.trim()) return;
    setBusy(true);
    setStatus(null);
    try {
      const result = (await searchAddresses(props.address.trim(), new AbortController().signal, 1))[0];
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

  const showList = open && props.address.trim().length >= 3;

  return (
    <div className={cn('flex flex-col gap-3.5 rounded-[20px] border border-ln bg-s2 p-3.5', props.compact && 'p-3')}>
      <div className="flex flex-col gap-1.5 text-[13px] font-bold">
        <Label htmlFor="site-address">Address</Label>
        <Input
          id="site-address"
          className={ADDRESS_INPUT}
          value={props.address}
          onChange={(event) => {
            userTyped.current = true;
            props.onAddressChange(event.target.value);
            setSuggestions([]);
            setOpen(false);
          }}
          onFocus={() => {
            if (suggestions.length > 0) setOpen(true);
          }}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          onKeyDown={(event) => {
            if (!showList) return;
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              if (suggestions.length > 0) setActive((index) => (index + 1) % suggestions.length);
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              if (suggestions.length > 0) setActive((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
            } else if (event.key === 'Enter' && suggestions.length > 0) {
              event.preventDefault();
              pick(suggestions[active >= 0 ? active : 0]!);
            } else if (event.key === 'Escape') {
              setOpen(false);
            }
          }}
          placeholder="Search an address or place…"
          role="combobox"
          aria-expanded={showList}
          aria-controls="site-address-suggestions"
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `site-address-option-${active}` : undefined}
          autoComplete="off"
        />
        {showList && (
          <div
            id="site-address-suggestions"
            role="listbox"
            className="flex max-h-[240px] flex-col overflow-y-auto rounded-2xl border border-ln bg-s1 p-1 text-tx shadow-[0_18px_50px_rgba(0,0,0,0.55)]"
          >
            {searching ? (
              <p className="px-3 py-2.5 text-[13px] font-medium text-mu">Searching…</p>
            ) : failed ? (
              <p className="px-3 py-2.5 text-[13px] font-medium text-mu">Search needs a connection. Add coordinates manually.</p>
            ) : suggestions.length === 0 ? (
              <p className="px-3 py-2.5 text-[13px] font-medium text-mu">No places found. Try a fuller address.</p>
            ) : (
              suggestions.map((result, index) => (
                <button
                  key={`${result.lat}-${result.lng}-${result.displayName}`}
                  id={`site-address-option-${index}`}
                  type="button"
                  role="option"
                  aria-selected={active === index}
                  className={cn(
                    'flex min-h-11 cursor-pointer items-start gap-2.5 rounded-xl border-0 bg-transparent px-3 py-2 text-left text-[13px] font-medium transition-colors hover:bg-s3',
                    active === index && 'bg-s3',
                  )}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => pick(result)}
                >
                  <MapPin className="mt-0.5 size-4 shrink-0 text-gold" strokeWidth={1.8} />
                  <span>{result.displayName}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>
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
