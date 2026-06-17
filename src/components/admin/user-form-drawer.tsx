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
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { Gender, UserResponse, UserRole, TeamResponse } from '@/lib/api/types';

const USER_ROLES: { value: UserRole; label: string }[] = [
  { value: 'SUPER_ADMIN', label: 'Super Admin' },
  { value: 'SALES_HEAD', label: 'Sales Head' },
  { value: 'SALES_MANAGER', label: 'Sales Manager' },
  { value: 'TEAM_LEAD', label: 'Team Lead' },
  { value: 'SALES_EXECUTIVE', label: 'Sales Executive' },
  { value: 'CP_MANAGER', label: 'CP Manager' },
  { value: 'TELE_CALLER', label: 'Tele Caller' },
  { value: 'AUDITOR', label: 'Auditor' },
];

const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

const PHONE_REGEX = /^\+?\d{10,15}$/;

const formSchema = z.object({
  fullName: z.string().min(1, 'Full name is required'),
  phone: z.string().regex(PHONE_REGEX, 'Phone must be 10–15 digits (e.g. +919876543210)'),
  email: z
    .string()
    .optional()
    .refine(
      (val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
      'Invalid email format',
    ),
  role: z.string().min(1, 'Role is required'),
  teamId: z.string().optional(),
  address: z.string().max(500, 'Address is too long').optional(),
  dateOfBirth: z.string().optional(),
  gender: z.string().optional(),
});

export type UserFormValues = z.infer<typeof formSchema>;

function calculateAge(dateOfBirth: string | null | undefined): number | null {
  if (!dateOfBirth) return null;
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age -= 1;
  return age >= 0 && age < 150 ? age : null;
}

interface UserFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user?: UserResponse | null;
  teams: TeamResponse[];
  onSubmit: (data: UserFormValues) => Promise<void>;
}

export function UserFormDrawer({ open, onOpenChange, user, teams, onSubmit }: UserFormDrawerProps) {
  const isEdit = !!user;

  const form = useForm<UserFormValues>({
    resolver: zodResolver(formSchema),
    values: user
      ? {
          fullName: user.fullName,
          phone: user.phone ?? '',
          email: user.email ?? '',
          role: user.role,
          teamId: user.teamId ?? '',
          address: user.address ?? '',
          dateOfBirth: user.dateOfBirth ?? '',
          gender: user.gender ?? '',
        }
      : undefined,
    defaultValues: {
      fullName: '',
      phone: '',
      email: '',
      role: '',
      teamId: '',
      address: '',
      dateOfBirth: '',
      gender: '',
    },
  });

  const isSubmitting = form.formState.isSubmitting;
  const age = calculateAge(form.watch('dateOfBirth'));

  async function handleSubmit(data: UserFormValues) {
    await onSubmit(data);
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
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{isEdit ? 'Edit User' : 'Add User'}</SheetTitle>
          <SheetDescription>
            {isEdit
              ? 'Review the user’s profile and update any details. Personal info is filled in by the user themselves from their profile page.'
              : 'Enter the new teammate’s name, phone, and role. A temporary password will be generated — they’ll set their own on first login.'}
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-1 flex-col gap-4 p-4">
          <div className="space-y-1.5">
            <Label htmlFor="fullName">Full Name</Label>
            <Input id="fullName" {...form.register('fullName')} />
            {form.formState.errors.fullName && (
              <p className="text-destructive text-xs">{form.formState.errors.fullName.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone Number</Label>
            <Input
              id="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+919876543210"
              {...form.register('phone')}
            />
            <p className="text-xs text-neutral-500">Used to sign in. Must be unique.</p>
            {form.formState.errors.phone && (
              <p className="text-destructive text-xs">{form.formState.errors.phone.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Role</Label>
            <Select
              value={form.watch('role')}
              onValueChange={(val) => {
                if (val) form.setValue('role', val, { shouldValidate: true });
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                {USER_ROLES.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {form.formState.errors.role && (
              <p className="text-destructive text-xs">{form.formState.errors.role.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">Email {isEdit ? '' : '(optional)'}</Label>
            <Input id="email" type="email" placeholder="user@sth.in" {...form.register('email')} />
            {!isEdit && (
              <p className="text-xs text-neutral-500">
                The user can also add or update this later from their profile.
              </p>
            )}
            {form.formState.errors.email && (
              <p className="text-destructive text-xs">{form.formState.errors.email.message}</p>
            )}
          </div>

          {teams.length > 0 && (
            <div className="space-y-1.5">
              <Label>Team</Label>
              <Select
                value={form.watch('teamId') ?? ''}
                onValueChange={(val) => {
                  if (val) form.setValue('teamId', val);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select team (optional)" />
                </SelectTrigger>
                <SelectContent>
                  {teams.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {isEdit && (
            <>
              <div className="mt-2 border-t border-neutral-200 pt-4">
                <h3 className="text-sm font-semibold text-neutral-900">Personal details</h3>
                <p className="text-xs text-neutral-500">
                  Filled in by the user from their profile page. You can update on their behalf.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="dateOfBirth">Date of birth</Label>
                  <Input id="dateOfBirth" type="date" {...form.register('dateOfBirth')} />
                  {age !== null && (
                    <p className="text-xs text-neutral-500">
                      Age: <span className="font-medium text-neutral-700">{age}</span>
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label>Gender</Label>
                  <Select
                    value={form.watch('gender') ?? ''}
                    onValueChange={(val) =>
                      form.setValue('gender', val ?? '', { shouldDirty: true })
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {GENDER_OPTIONS.map((g) => (
                        <SelectItem key={g.value} value={g.value}>
                          {g.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="address">Address</Label>
                <Textarea
                  id="address"
                  placeholder="House no, street, city, state, PIN"
                  rows={3}
                  {...form.register('address')}
                />
                {form.formState.errors.address && (
                  <p className="text-destructive text-xs">
                    {form.formState.errors.address.message}
                  </p>
                )}
              </div>
            </>
          )}

          <SheetFooter className="mt-auto px-0">
            <Button type="button" variant="secondary" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 size-4 animate-spin" />}
              {isEdit ? 'Save Changes' : 'Create User'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
