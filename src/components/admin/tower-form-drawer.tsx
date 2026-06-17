'use client';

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
import type { CreateTowerRequest, ProjectStatus } from '@/lib/api/types';

const TOWER_STATUSES: { value: ProjectStatus; label: string }[] = [
  { value: 'planning', label: 'Planning' },
  { value: 'launched', label: 'Launched' },
  { value: 'construction', label: 'Construction' },
  { value: 'ready_to_move', label: 'Ready to Move' },
  { value: 'completed', label: 'Completed' },
];

const schema = z.object({
  name: z.string().min(1, 'Tower name is required'),
  totalFloors: z.string().optional(),
  totalUnits: z.string().optional(),
  status: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface TowerFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: CreateTowerRequest) => Promise<void>;
}

export function TowerFormDrawer({ open, onOpenChange, onSubmit }: TowerFormDrawerProps) {
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      totalFloors: '',
      totalUnits: '',
      status: 'planning',
    },
  });

  const isSubmitting = form.formState.isSubmitting;

  async function handleSubmit(data: FormValues) {
    const request: CreateTowerRequest = { name: data.name };
    if (data.totalFloors) request.totalFloors = Number(data.totalFloors);
    if (data.totalUnits) request.totalUnits = Number(data.totalUnits);
    if (data.status) request.status = data.status as ProjectStatus;
    await onSubmit(request);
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
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Add Tower</SheetTitle>
          <SheetDescription>Add a new tower to this project.</SheetDescription>
        </SheetHeader>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-1 flex-col gap-4 p-4">
          <div className="space-y-1.5">
            <Label htmlFor="towerName">Tower Name</Label>
            <Input id="towerName" placeholder="e.g. Tower A" {...form.register('name')} />
            {form.formState.errors.name && (
              <p className="text-destructive text-xs">{form.formState.errors.name.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="totalFloors">Total Floors</Label>
              <Input id="totalFloors" type="number" {...form.register('totalFloors')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="totalUnits">Total Units</Label>
              <Input id="totalUnits" type="number" {...form.register('totalUnits')} />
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
                {TOWER_STATUSES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <SheetFooter className="mt-auto px-0">
            <Button type="button" variant="secondary" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 size-4 animate-spin" />}
              Create Tower
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
