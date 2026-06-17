'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { channelPartnersApi } from '@/lib/api/client';
import type { ChannelPartnerResponse } from '@/lib/api/types';
import { extractErrorMessage } from '@/components/leads/lead-config';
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

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  phone: z.string().min(1, 'Phone is required'),
  companyName: z.string().optional(),
  contactPerson: z.string().optional(),
  email: z.string().optional(),
  pan: z.string().optional(),
  gstNumber: z.string().optional(),
  reraRegistration: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  agreementStartDate: z.string().optional(),
  agreementEndDate: z.string().optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface CPFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editData?: ChannelPartnerResponse;
}

export function CPFormDrawer({ open, onOpenChange, editData }: CPFormDrawerProps) {
  const queryClient = useQueryClient();
  const isEdit = !!editData;

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      phone: '',
      companyName: '',
      contactPerson: '',
      email: '',
      pan: '',
      gstNumber: '',
      reraRegistration: '',
      address: '',
      city: '',
      state: '',
      agreementStartDate: '',
      agreementEndDate: '',
      notes: '',
    },
  });

  useEffect(() => {
    if (open && editData) {
      form.reset({
        name: editData.name,
        phone: editData.phone,
        companyName: editData.companyName ?? '',
        contactPerson: editData.contactPerson ?? '',
        email: editData.email ?? '',
        pan: editData.pan ?? '',
        gstNumber: editData.gstNumber ?? '',
        reraRegistration: editData.reraRegistration ?? '',
        address: editData.address ?? '',
        city: editData.city ?? '',
        state: editData.state ?? '',
        agreementStartDate: editData.agreementStartDate ?? '',
        agreementEndDate: editData.agreementEndDate ?? '',
        notes: editData.notes ?? '',
      });
    } else if (open) {
      form.reset();
    }
  }, [open, editData, form]);

  const createMutation = useMutation({
    mutationFn: (data: FormValues) =>
      channelPartnersApi.create({
        name: data.name,
        phone: data.phone,
        companyName: data.companyName || undefined,
        contactPerson: data.contactPerson || undefined,
        email: data.email || undefined,
        pan: data.pan || undefined,
        gstNumber: data.gstNumber || undefined,
        reraRegistration: data.reraRegistration || undefined,
        address: data.address || undefined,
        city: data.city || undefined,
        state: data.state || undefined,
        agreementStartDate: data.agreementStartDate || undefined,
        agreementEndDate: data.agreementEndDate || undefined,
        notes: data.notes || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['channel-partners'] });
      toast.success('Channel partner created');
      form.reset();
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: FormValues) =>
      channelPartnersApi.update(editData!.id, {
        name: data.name,
        phone: data.phone,
        companyName: data.companyName || undefined,
        contactPerson: data.contactPerson || undefined,
        email: data.email || undefined,
        pan: data.pan || undefined,
        gstNumber: data.gstNumber || undefined,
        reraRegistration: data.reraRegistration || undefined,
        address: data.address || undefined,
        city: data.city || undefined,
        state: data.state || undefined,
        agreementStartDate: data.agreementStartDate || undefined,
        agreementEndDate: data.agreementEndDate || undefined,
        notes: data.notes || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['channel-partners'] });
      queryClient.invalidateQueries({ queryKey: ['channel-partner', editData!.id] });
      toast.success('Channel partner updated');
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  const isPending = createMutation.isPending || updateMutation.isPending;

  function handleSubmit(data: FormValues) {
    if (isEdit) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) form.reset();
    onOpenChange(nextOpen);
  }

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{isEdit ? 'Edit Channel Partner' : 'Add Channel Partner'}</SheetTitle>
          <SheetDescription>
            {isEdit ? 'Update channel partner details.' : 'Register a new channel partner.'}
          </SheetDescription>
        </SheetHeader>
        <form
          onSubmit={form.handleSubmit(handleSubmit)}
          className="flex flex-1 flex-col gap-4 overflow-y-auto p-4"
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="name">Name *</Label>
              <Input id="name" placeholder="Partner name" {...form.register('name')} />
              {form.formState.errors.name && (
                <p className="text-destructive text-xs">{form.formState.errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone *</Label>
              <Input id="phone" placeholder="+91XXXXXXXXXX" {...form.register('phone')} />
              {form.formState.errors.phone && (
                <p className="text-destructive text-xs">{form.formState.errors.phone.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="email@example.com"
                {...form.register('email')}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="companyName">Company Name</Label>
              <Input id="companyName" placeholder="Company" {...form.register('companyName')} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="contactPerson">Contact Person</Label>
              <Input
                id="contactPerson"
                placeholder="Contact person"
                {...form.register('contactPerson')}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pan">PAN</Label>
              <Input id="pan" placeholder="ABCDE1234F" maxLength={10} {...form.register('pan')} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gstNumber">GST Number</Label>
              <Input
                id="gstNumber"
                placeholder="GST number"
                maxLength={15}
                {...form.register('gstNumber')}
              />
            </div>

            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="reraRegistration">RERA Registration</Label>
              <Input
                id="reraRegistration"
                placeholder="RERA number"
                {...form.register('reraRegistration')}
              />
            </div>

            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="address">Address</Label>
              <Input id="address" placeholder="Address" {...form.register('address')} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="city">City</Label>
              <Input id="city" placeholder="City" {...form.register('city')} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="state">State</Label>
              <Input id="state" placeholder="State" {...form.register('state')} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="agreementStartDate">Agreement Start</Label>
              <Input id="agreementStartDate" type="date" {...form.register('agreementStartDate')} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="agreementEndDate">Agreement End</Label>
              <Input id="agreementEndDate" type="date" {...form.register('agreementEndDate')} />
            </div>

            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="notes">Notes</Label>
              <textarea
                id="notes"
                className="focus:border-brand-red-500 focus:ring-brand-red-500/20 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm placeholder:text-neutral-400 focus:ring-2 focus:outline-none"
                rows={2}
                placeholder="Internal notes..."
                {...form.register('notes')}
              />
            </div>
          </div>

          <SheetFooter className="mt-auto px-0">
            <Button type="button" variant="secondary" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              {isEdit ? 'Update' : 'Create'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
