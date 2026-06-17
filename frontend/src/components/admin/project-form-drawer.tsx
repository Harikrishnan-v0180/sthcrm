'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type {
  BulkCreateUnitsRequest,
  CreateProjectRequest,
  ProjectResponse,
  ProjectStatus,
  UnitType,
  UpdateProjectRequest,
} from '@/lib/api/types';

const PROJECT_STATUSES: { value: ProjectStatus; label: string }[] = [
  { value: 'planning', label: 'Planning' },
  { value: 'launched', label: 'Launched' },
  { value: 'construction', label: 'Construction' },
  { value: 'ready_to_move', label: 'Ready to Move' },
  { value: 'completed', label: 'Completed' },
];

const UNIT_TYPES: { value: UnitType; label: string }[] = [
  { value: 'PLOT', label: 'Plot' },
  { value: '1BHK', label: '1 BHK' },
  { value: '2BHK', label: '2 BHK' },
  { value: '3BHK', label: '3 BHK' },
  { value: '4BHK', label: '4 BHK' },
  { value: '5BHK', label: '5 BHK' },
  { value: 'STUDIO', label: 'Studio' },
  { value: 'DUPLEX', label: 'Duplex' },
  { value: 'PENTHOUSE', label: 'Penthouse' },
  { value: 'VILLA', label: 'Villa' },
  { value: 'SHOP', label: 'Shop' },
  { value: 'OFFICE', label: 'Office' },
];

const schema = z.object({
  name: z.string().min(1, 'Project name is required'),
  code: z.string().min(1, 'Project code is required'),
  reraNumber: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  status: z.string().optional(),
  launchDate: z.string().optional(),
  possessionDate: z.string().optional(),
  pricePerSqftMin: z.string().optional(),
  pricePerSqftMax: z.string().optional(),
  // Inventory block — only used in create mode. The page chains
  // the bulk-create call after the project is created.
  seedInventory: z.boolean().optional(),
  inventoryCount: z.string().optional(),
  inventoryPrefix: z.string().optional(),
  inventoryStartNumber: z.string().optional(),
  inventoryDefaultType: z.string().optional(),
  inventoryBasePrice: z.string().optional(),
  inventoryLayoutCols: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface ProjectFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (
    data: CreateProjectRequest | UpdateProjectRequest,
    opts?: { inventory?: BulkCreateUnitsRequest },
  ) => Promise<void>;
  /** Pass an existing project to switch the drawer to edit mode. */
  editData?: ProjectResponse | null;
}

export function ProjectFormDrawer({
  open,
  onOpenChange,
  onSubmit,
  editData,
}: ProjectFormDrawerProps) {
  const isEdit = Boolean(editData);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      code: '',
      reraNumber: '',
      address: '',
      city: '',
      state: '',
      status: 'planning',
      launchDate: '',
      possessionDate: '',
      pricePerSqftMin: '',
      pricePerSqftMax: '',
      seedInventory: false,
      inventoryCount: '120',
      inventoryPrefix: 'P-',
      inventoryStartNumber: '1',
      inventoryDefaultType: 'PLOT',
      inventoryBasePrice: '',
      inventoryLayoutCols: '10',
    },
  });

  // Rehydrate when the drawer re-opens in edit mode (or on data change).
  useEffect(() => {
    if (!open) return;
    if (editData) {
      form.reset({
        name: editData.name ?? '',
        code: editData.code ?? '',
        reraNumber: editData.reraNumber ?? '',
        address: editData.address ?? '',
        city: editData.city ?? '',
        state: editData.state ?? '',
        status: editData.status ?? 'planning',
        launchDate: editData.launchDate ?? '',
        possessionDate: editData.possessionDate ?? '',
        pricePerSqftMin:
          editData.pricePerSqftMin != null ? String(editData.pricePerSqftMin) : '',
        pricePerSqftMax:
          editData.pricePerSqftMax != null ? String(editData.pricePerSqftMax) : '',
      });
    } else {
      form.reset();
    }
  }, [open, editData, form]);

  const isSubmitting = form.formState.isSubmitting;

  async function handleSubmit(data: FormValues) {
    if (isEdit) {
      // PATCH — code is intentionally not in the request (backend rejects sending it anyway).
      const patch: UpdateProjectRequest = {};
      if (data.name) patch.name = data.name;
      patch.reraNumber = data.reraNumber || undefined;
      patch.address = data.address || undefined;
      patch.city = data.city || undefined;
      patch.state = data.state || undefined;
      if (data.status) patch.status = data.status as ProjectStatus;
      patch.launchDate = data.launchDate || undefined;
      patch.possessionDate = data.possessionDate || undefined;
      patch.pricePerSqftMin = data.pricePerSqftMin ? Number(data.pricePerSqftMin) : undefined;
      patch.pricePerSqftMax = data.pricePerSqftMax ? Number(data.pricePerSqftMax) : undefined;
      await onSubmit(patch);
    } else {
      const request: CreateProjectRequest = {
        name: data.name,
        code: data.code,
      };
      if (data.reraNumber) request.reraNumber = data.reraNumber;
      if (data.address) request.address = data.address;
      if (data.city) request.city = data.city;
      if (data.state) request.state = data.state;
      if (data.status) request.status = data.status as ProjectStatus;
      if (data.launchDate) request.launchDate = data.launchDate;
      if (data.possessionDate) request.possessionDate = data.possessionDate;
      if (data.pricePerSqftMin) request.pricePerSqftMin = Number(data.pricePerSqftMin);
      if (data.pricePerSqftMax) request.pricePerSqftMax = Number(data.pricePerSqftMax);

      let inventory: BulkCreateUnitsRequest | undefined;
      const rawCount = Number(data.inventoryCount);
      if (data.seedInventory && Number.isFinite(rawCount) && rawCount > 0) {
        inventory = {
          count: Math.min(2000, Math.trunc(rawCount)),
          defaultType: (data.inventoryDefaultType as UnitType) ?? 'PLOT',
        };
        if (data.inventoryPrefix) inventory.unitNumberPrefix = data.inventoryPrefix;
        if (data.inventoryStartNumber) {
          const start = Number(data.inventoryStartNumber);
          if (Number.isFinite(start)) inventory.startNumber = Math.trunc(start);
        }
        if (data.inventoryBasePrice) {
          const price = Number(data.inventoryBasePrice);
          if (Number.isFinite(price) && price > 0) inventory.defaultBasePrice = price;
        }
        if (data.inventoryLayoutCols) {
          const cols = Number(data.inventoryLayoutCols);
          if (Number.isFinite(cols) && cols >= 1 && cols <= 50) {
            inventory.layoutCols = Math.trunc(cols);
          }
        }
      }

      await onSubmit(request, inventory ? { inventory } : undefined);
    }
    form.reset();
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      form.reset();
    }
    onOpenChange(nextOpen);
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{isEdit ? 'Edit Project' : 'Add Project'}</SheetTitle>
          <SheetDescription>
            {isEdit ? 'Update project details.' : 'Create a new real estate project.'}
          </SheetDescription>
        </SheetHeader>
        <form
          onSubmit={form.handleSubmit(handleSubmit)}
          className="flex flex-1 flex-col gap-4 overflow-y-auto p-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="name">Project Name</Label>
            <Input id="name" {...form.register('name')} />
            {form.formState.errors.name && (
              <p className="text-destructive text-xs">{form.formState.errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="code">Project Code</Label>
            <Input
              id="code"
              placeholder="e.g. STH-PALM"
              disabled={isEdit}
              {...form.register('code')}
            />
            {isEdit && (
              <p className="text-xs text-neutral-500">
                Code can&apos;t be changed — it&apos;s the stable identifier for leads and units.
              </p>
            )}
            {form.formState.errors.code && !isEdit && (
              <p className="text-destructive text-xs">{form.formState.errors.code.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reraNumber">RERA Number</Label>
            <Input id="reraNumber" {...form.register('reraNumber')} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="address">Address</Label>
            <Input id="address" {...form.register('address')} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="city">City</Label>
              <Input id="city" {...form.register('city')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="state">State</Label>
              <Input id="state" {...form.register('state')} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select
              value={form.watch('status') ?? 'planning'}
              onValueChange={(val) => {
                if (val) form.setValue('status', val);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                {PROJECT_STATUSES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="launchDate">Launch Date</Label>
              <Input id="launchDate" type="date" {...form.register('launchDate')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="possessionDate">Possession Date</Label>
              <Input id="possessionDate" type="date" {...form.register('possessionDate')} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pricePerSqftMin">Price/sqft Min</Label>
              <Input
                id="pricePerSqftMin"
                type="number"
                placeholder="e.g. 5000"
                {...form.register('pricePerSqftMin')}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pricePerSqftMax">Price/sqft Max</Label>
              <Input
                id="pricePerSqftMax"
                type="number"
                placeholder="e.g. 8000"
                {...form.register('pricePerSqftMax')}
              />
            </div>
          </div>

          {!isEdit && (
            <div className="rounded-lg border border-dashed border-neutral-300 bg-neutral-50/60 p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-neutral-900">
                    Seed initial inventory
                  </p>
                  <p className="mt-0.5 text-xs text-neutral-600">
                    Pre-create N units so the BookMyShow-style availability map shows up
                    right after creation. Skip if you&apos;ll upload a CSV instead.
                  </p>
                </div>
                <input
                  type="checkbox"
                  className="mt-1 size-4 cursor-pointer accent-neutral-900"
                  checked={Boolean(form.watch('seedInventory'))}
                  onChange={(e) => form.setValue('seedInventory', e.target.checked)}
                />
              </div>

              {form.watch('seedInventory') && (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="inventoryCount">How many units?</Label>
                    <Input
                      id="inventoryCount"
                      type="number"
                      min={1}
                      max={2000}
                      placeholder="e.g. 120"
                      {...form.register('inventoryCount')}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Default type</Label>
                    <Select
                      value={form.watch('inventoryDefaultType') ?? 'PLOT'}
                      onValueChange={(val) => {
                        if (val) form.setValue('inventoryDefaultType', val);
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Plot" />
                      </SelectTrigger>
                      <SelectContent>
                        {UNIT_TYPES.map((t) => (
                          <SelectItem key={t.value} value={t.value}>
                            {t.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="inventoryPrefix">Unit-number prefix</Label>
                    <Input
                      id="inventoryPrefix"
                      placeholder="e.g. P-"
                      {...form.register('inventoryPrefix')}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="inventoryStartNumber">Start at</Label>
                    <Input
                      id="inventoryStartNumber"
                      type="number"
                      min={0}
                      placeholder="1"
                      {...form.register('inventoryStartNumber')}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="inventoryBasePrice">Base price (₹)</Label>
                    <Input
                      id="inventoryBasePrice"
                      type="number"
                      min={0}
                      placeholder="optional"
                      {...form.register('inventoryBasePrice')}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="inventoryLayoutCols">Tiles per row</Label>
                    <Input
                      id="inventoryLayoutCols"
                      type="number"
                      min={1}
                      max={50}
                      placeholder="10"
                      {...form.register('inventoryLayoutCols')}
                    />
                  </div>
                  <p className="col-span-2 text-[11px] text-neutral-500">
                    Tip: 10 tiles per row works well for 60–200 plots. You can tweak
                    this any time from the project page.
                  </p>
                </div>
              )}
            </div>
          )}

          <SheetFooter className="mt-auto px-0">
            <Button type="button" variant="secondary" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 size-4 animate-spin" />}
              {isEdit ? 'Save Changes' : 'Create Project'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
