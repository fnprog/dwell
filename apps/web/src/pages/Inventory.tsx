import { useEffect, useState, type FormEvent } from 'react';
import { Banknote, Box, Download, Pencil, Plus, Search, Upload, Wrench } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { actions } from '../sync';
import { useDwellData } from '../data/derive';
import { cedi, fmtDate, leaseLabel, parseMoneyField, plural, toMoneyField } from '../data/format';
import { fileUrl, sheetPhoto, uploadPhoto } from '../data/files';
import { buildInventoryPdf } from '../data/inventoryPdf';
import type { Item } from '../data/types';
import { useAction } from '../components/ui';

const CONDITIONS: { value: Item['condition']; label: string }[] = [
  { value: 'good', label: 'Good' },
  { value: 'fair', label: 'Fair' },
  { value: 'needs_repair', label: 'Needs repair' },
  { value: 'broken', label: 'Broken' },
  { value: 'disposed', label: 'Disposed' },
];

const CONDITION_TONE: Record<Item['condition'], 'ok' | 'warn' | 'bad' | 'default'> = {
  good: 'ok',
  fair: 'default',
  needs_repair: 'warn',
  broken: 'bad',
  disposed: 'default',
};

const LIGHT_FIELD =
  'h-[52px] rounded-2xl border-ln bg-s2 px-4 text-[17px] text-tx placeholder:text-[#7d786b] focus-visible:border-gold';
const LIGHT_SELECT =
  'h-[52px] rounded-2xl border-ln bg-s2 px-4 text-[17px] text-tx hover:border-[#4b473d] focus-visible:border-gold';
const LIGHT_BUTTON =
  'border-ln bg-transparent text-tx hover:border-[#4b473d] hover:bg-s2';
const FIELD = 'flex flex-col gap-2.5 text-[13px] font-bold';

export function InventoryPage() {
  const data = useDwellData();
  const [roomId, setRoomId] = useState('');
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<{ item: Item | null } | null>(null);
  const [exporting, setExporting] = useState(false);

  if (!data) return <p className="p-4 text-sm text-mu">Loading…</p>;
  const multiLeaseSites = new Set(
    (data.siteInfos ?? []).filter((info) => info.activeLeases.length > 1).map((info) => info.site.id),
  );
  const roomTag = (room: (typeof data.rooms)[number]) => {
    if (!room.lease || !multiLeaseSites.has(room.site.id)) return '';
    return ` · ${leaseLabel(room.lease, data.landlords.find((l) => l.id === room.lease.landlordId))}`;
  };
  const needle = query.trim().toLowerCase();
  const items = data.items
    .filter((item) => (!roomId || item.unitId === roomId) && (!needle || item.name.toLowerCase().includes(needle)))
    .sort((a, b) => a.name.localeCompare(b.name));
  const total = data.items.reduce((sum, item) => sum + item.cost, 0);
  const needRepair = data.items.filter((item) => item.condition === 'needs_repair' || item.condition === 'broken').length;
  const roomOptions = [
    { label: 'All rooms', value: 'all' },
    ...data.rooms.map((room) => ({ label: `${room.unit.name} · ${room.site.name}${roomTag(room)}`, value: room.unit.id })),
  ];
  const formRooms = data.rooms.map((room) => ({ id: room.unit.id, name: `${room.site.name} · ${room.unit.name}${roomTag(room)}` }));

  async function downloadSheet() {
    if (!data) return;
    setExporting(true);
    try {
      const sheetItems = await Promise.all(
        data.items
          .slice()
          .sort((a, b) => a.name.localeCompare(b.name))
          .map(async (item) => {
            const room = data.rooms.find((candidate) => candidate.unit.id === item.unitId);
            const photo = item.photoFileKey ? await sheetPhoto(item.photoFileKey) : null;
            return {
              name: item.name,
              serialNumber: item.serialNumber,
              room: room ? `${room.unit.name} - ${room.site.name}${roomTag(room)}` : null,
              category: item.category,
              photo,
            };
          }),
      );
      const pdf = buildInventoryPdf(sheetItems, `Generated ${fmtDate(data.today)}`);
      const pdfBuffer = pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength) as ArrayBuffer;
      const url = URL.createObjectURL(new Blob([pdfBuffer], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `inventory-sheet-${data.today}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (error) {
      console.error(error);
      window.alert('Could not make the inventory sheet. Please try again.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <header className="relative z-10 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-display text-[52px] leading-[1.02] font-extrabold tracking-[-0.035em] max-[900px]:text-[34px]">
            Inventory
          </h1>
          <p className="mt-1 text-sm text-mu">Everything you have put into the rooms.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 max-[900px]:w-full">
          <Button
            onClick={downloadSheet}
            disabled={exporting || data.items.length === 0}
            className="max-[900px]:flex-1"
          >
            <Download className="size-[17px]" strokeWidth={1.8} />
            {exporting ? 'Making sheet…' : 'Download sheet'}
          </Button>
          <Button variant="gold" onClick={() => setForm({ item: null })} className="max-[900px]:flex-1">
            <Plus className="size-[18px]" strokeWidth={2.4} />
            Add an item
          </Button>
        </div>
      </header>

      <section className="grid grid-cols-3 gap-4 max-[900px]:gap-2.5">
        <Card className="flex-row items-center gap-4 p-5 max-[900px]:flex-col max-[900px]:items-start max-[900px]:gap-2.5 max-[900px]:p-4">
          <span className="flex size-[52px] shrink-0 items-center justify-center rounded-[18px] bg-gold text-ink">
            <Box className="size-6" strokeWidth={1.8} />
          </span>
          <span className="flex flex-col">
            <b className="font-display text-[34px] leading-none font-extrabold tabular-nums max-[900px]:text-[28px]">
              {data.items.length}
            </b>
            <span className="text-sm text-mu">Items</span>
          </span>
        </Card>
        <Card className="flex-row items-center gap-4 p-5 max-[900px]:flex-col max-[900px]:items-start max-[900px]:gap-2.5 max-[900px]:p-4">
          <span className="flex size-[52px] shrink-0 items-center justify-center rounded-[18px] bg-mint text-ink">
            <Banknote className="size-6" strokeWidth={1.8} />
          </span>
          <span className="flex flex-col">
            <b className="font-display text-[34px] leading-none font-extrabold tabular-nums max-[900px]:text-[28px]">
              {cedi(total)}
            </b>
            <span className="text-sm text-mu">Replace value</span>
          </span>
        </Card>
        <Card className="flex-row items-center gap-4 p-5 max-[900px]:flex-col max-[900px]:items-start max-[900px]:gap-2.5 max-[900px]:p-4">
          <span className="flex size-[52px] shrink-0 items-center justify-center rounded-[18px] bg-coral text-ink">
            <Wrench className="size-6" strokeWidth={1.8} />
          </span>
          <span className="flex flex-col">
            <b className="font-display text-[34px] leading-none font-extrabold tabular-nums max-[900px]:text-[28px]">
              {needRepair}
            </b>
            <span className="text-sm text-mu">Need attention</span>
          </span>
        </Card>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3.5 max-[900px]:flex-col max-[900px]:items-stretch">
        <div className="relative w-[min(360px,100%)] max-[900px]:w-full">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 size-[17px] -translate-y-1/2 text-mu"
            strokeWidth={1.8}
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search items"
            aria-label="Search items"
            className="h-[46px] rounded-full border-ln bg-s2 pr-4 pl-11 text-sm font-medium text-tx placeholder:text-mu focus-visible:border-gold"
          />
        </div>
        <Select
          value={roomId || 'all'}
          onValueChange={(value) => setRoomId(!value || value === 'all' ? '' : value)}
          items={roomOptions}
        >
          <SelectTrigger
            aria-label="Filter by room"
            className="h-[46px] w-auto min-w-[220px] rounded-full border-ln bg-s2 px-[18px] pr-10 text-sm font-medium text-tx hover:border-[#4b473d] focus-visible:border-gold max-[900px]:w-full"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {roomOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[28px] border-[1.5px] border-dashed border-ln px-6 py-11 text-center text-mu">
          <span className="flex size-[52px] items-center justify-center rounded-[18px] bg-s2 text-tx">
            <Box className="size-7" strokeWidth={1.8} />
          </span>
          <b className="font-display text-[26px] font-bold text-tx">
            {data.items.length === 0 ? 'Nothing logged yet' : 'No items match'}
          </b>
          <span>Add beds, fridges, fans, and anything else that would cost money to replace.</span>
          <Button variant="gold" onClick={() => setForm({ item: null })}>
            Add an item
          </Button>
        </div>
      ) : (
        <section
          className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4 max-[900px]:grid-cols-1"
          aria-label="Inventory"
        >
          {items.map((item) => {
            const room = data.rooms.find((candidate) => candidate.unit.id === item.unitId);
            return (
              <Card key={item.id} className="min-h-[210px] gap-1.5 p-6">
                {item.photoFileKey && <ItemPhoto fileKey={item.photoFileKey} />}
                <div className="flex items-center justify-between gap-3.5">
                  <Badge tone={CONDITION_TONE[item.condition]}>
                    {CONDITIONS.find((condition) => condition.value === item.condition)?.label ?? item.condition}
                  </Badge>
                  <span className="inline-flex items-center gap-2">
                    <span className="text-xs text-mu">{item.category ?? 'Item'}</span>
                    <button
                      type="button"
                      className="inline-flex size-[30px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-ln bg-s2 text-mu transition-colors hover:border-[#4b473d] hover:text-tx focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                      aria-label={`Edit ${item.name}`}
                      onClick={() => setForm({ item })}
                    >
                      <Pencil className="size-[15px]" strokeWidth={1.8} />
                    </button>
                  </span>
                </div>
                <h3 className="mt-2.5 font-display text-[26px] font-extrabold tracking-[-0.025em]">{item.name}</h3>
                <span className="text-[13px] text-mu">
                  {room ? `${room.unit.name} · ${room.site.name}${roomTag(room)}` : 'Room not found'}
                </span>
                {item.serialNumber && <span className="text-[13px] text-mu">Serial: {item.serialNumber}</span>}
                <div className="mt-auto flex items-center justify-between gap-3.5 pt-3.5">
                  <span className="text-[13px] text-mu">
                    {item.purchaseDate ? `Bought ${fmtDate(item.purchaseDate)}` : 'No purchase date'}
                  </span>
                  <b className="font-semibold tabular-nums">{cedi(item.cost)}</b>
                </div>
              </Card>
            );
          })}
        </section>
      )}

      <p className="text-[13px] text-mu">
        {plural(data.rooms.length, 'room')} covered. Items are tied to a room so an issue always has an owner.
      </p>

      {form && (
        <ItemDialog
          key={form.item?.id ?? 'new'}
          item={form.item}
          rooms={formRooms}
          onClose={() => setForm(null)}
        />
      )}
    </div>
  );
}

function ItemPhoto({ fileKey }: { fileKey: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setUrl(null);
    fileUrl(fileKey)
      .then((next) => {
        if (alive) setUrl(next);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [fileKey]);
  return (
    <div className="mb-2.5 h-[148px] w-full shrink-0 overflow-hidden rounded-[18px] bg-s2">
      {url && <img src={url} alt="" loading="lazy" className="block size-full object-cover" />}
    </div>
  );
}

function ItemDialog({
  item,
  rooms,
  onClose,
}: {
  item: Item | null;
  rooms: { id: string; name: string }[];
  onClose: () => void;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>{item ? 'Edit item' : 'Add an item'}</DialogTitle>
            <DialogDescription>
              {item ? 'Update the details or picture.' : 'What did you put in the room?'}
            </DialogDescription>
          </div>
          <DialogClose aria-label="Close" />
        </div>
        <ItemForm item={item} rooms={rooms} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function ItemForm({ rooms, item, onDone }: { rooms: { id: string; name: string }[]; item?: Item | null; onDone: () => void }) {
  const [roomId, setRoomId] = useState(item?.unitId ?? rooms[0]?.id ?? '');
  const [name, setName] = useState(item?.name ?? '');
  const [category, setCategory] = useState(item?.category ?? '');
  const [cost, setCost] = useState(item ? toMoneyField(item.cost) : '');
  const [condition, setCondition] = useState<Item['condition']>(item?.condition ?? 'good');
  const [serial, setSerial] = useState(item?.serialNumber ?? '');
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [existingKey, setExistingKey] = useState<string | null>(item?.photoFileKey ?? null);
  const [existingUrl, setExistingUrl] = useState<string | null>(null);
  const { error, busy, run } = useAction();

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  useEffect(() => {
    if (!existingKey) {
      setExistingUrl(null);
      return;
    }
    let alive = true;
    fileUrl(existingKey)
      .then((url) => {
        if (alive) setExistingUrl(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [existingKey]);

  function pickPhoto(file: File | null) {
    if (preview) URL.revokeObjectURL(preview);
    setPhoto(file);
    setPreview(file ? URL.createObjectURL(file) : null);
    if (!file) setExistingKey(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const saved = await run(async () => {
      const photoFileKey = photo ? await uploadPhoto(photo) : existingKey;
      return actions.saveItem(
        {
          unitId: roomId,
          name,
          category,
          cost: parseMoneyField(cost) ?? 0,
          condition,
          serialNumber: serial,
          photoFileKey,
        },
        item?.id,
      );
    });
    if (saved) onDone();
  }

  const shownPhoto = preview ?? (existingKey ? existingUrl : null);
  const conditionOptions = CONDITIONS.map((option) => ({ label: option.label, value: option.value }));
  const roomItems = rooms.map((room) => ({ label: room.name, value: room.id }));

  if (rooms.length === 0) {
    return (
      <>
        <p className="text-mu">Add a site, lease, and room before logging inventory.</p>
        <div className="mt-auto flex flex-col gap-2.5 min-[901px]:flex-row min-[901px]:justify-end">
          <Button variant="outline" className={cn('h-14', LIGHT_BUTTON, 'min-[901px]:h-12 min-[901px]:min-w-[130px]')} onClick={onDone}>
            Close
          </Button>
        </div>
      </>
    );
  }

  return (
    <form className="flex flex-1 flex-col gap-4" onSubmit={submit}>
      <div className="grid grid-cols-2 gap-3">
        <div className={FIELD}>
          <Label htmlFor="item-room">Which room?</Label>
          <Select
            value={roomId}
            onValueChange={(value) => {
              if (value) setRoomId(value);
            }}
            items={roomItems}
          >
            <SelectTrigger id="item-room" className={LIGHT_SELECT}>
              <SelectValue placeholder="Choose a room" />
            </SelectTrigger>
            <SelectContent>
              {rooms.map((room) => (
                <SelectItem key={room.id} value={room.id}>
                  {room.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className={FIELD}>
          <Label htmlFor="item-name">Item name</Label>
          <Input
            id="item-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Double bed"
            required
            className={LIGHT_FIELD}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className={FIELD}>
          <Label htmlFor="item-category">Category</Label>
          <Input
            id="item-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            placeholder="Furniture, appliance…"
            className={LIGHT_FIELD}
          />
        </div>
        <div className={FIELD}>
          <Label htmlFor="item-cost">Cost (GHS)</Label>
          <Input
            id="item-cost"
            value={cost}
            onChange={(event) => setCost(event.target.value)}
            inputMode="decimal"
            placeholder="0"
            className={LIGHT_FIELD}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className={FIELD}>
          <Label htmlFor="item-condition">Condition</Label>
          <Select
            value={condition}
            onValueChange={(value) => {
              if (value) setCondition(value as Item['condition']);
            }}
            items={conditionOptions}
          >
            <SelectTrigger id="item-condition" className={LIGHT_SELECT}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CONDITIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className={FIELD}>
          <Label htmlFor="item-serial">Serial number</Label>
          <Input
            id="item-serial"
            value={serial}
            onChange={(event) => setSerial(event.target.value)}
            placeholder="Optional"
            className={LIGHT_FIELD}
          />
        </div>
      </div>
      <div className={FIELD}>
        <Label htmlFor="item-photo">Picture</Label>
        {shownPhoto && (
          <img
            className="max-h-[220px] w-full rounded-[18px] border border-ln bg-s2 object-cover"
            src={shownPhoto}
            alt="Item preview"
          />
        )}
        <div className="flex flex-wrap gap-2">
          <Label
            htmlFor="item-photo"
            className={cn(
              buttonVariants({ variant: 'outline', size: 'sm' }),
              'cursor-pointer font-semibold focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold',
            )}
          >
            <Upload className="size-[15px]" strokeWidth={1.8} />
            {photo || existingKey ? 'Change photo' : 'Choose photo'}
            <input
              id="item-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic"
              className="sr-only"
              onChange={(event) => pickPhoto(event.target.files?.[0] ?? null)}
            />
          </Label>
          {(photo || existingKey) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={LIGHT_BUTTON}
              onClick={() => pickPhoto(null)}
            >
              Remove
            </Button>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}
      <div className="mt-auto flex flex-col gap-2.5 min-[901px]:flex-row min-[901px]:justify-end">
        <Button
          type="button"
          variant="outline"
          className={cn('min-h-14', LIGHT_BUTTON, 'min-[901px]:mr-auto min-[901px]:min-h-12 min-[901px]:min-w-[130px]')}
          onClick={onDone}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="gold"
          disabled={busy}
          className="min-h-14 min-[901px]:min-h-12 min-[901px]:min-w-[130px]"
        >
          {busy ? 'Saving…' : item ? 'Save changes' : 'Add item'}
        </Button>
      </div>
    </form>
  );
}
