'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, Save, ShieldCheck } from 'lucide-react';
import { AxiosError } from 'axios';
import Link from 'next/link';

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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuthStore } from '@/lib/store/auth-store';
import { usersApi } from '@/lib/api/client';
import type { Gender, ProblemDetail, UserResponse } from '@/lib/api/types';

const PHONE_REGEX = /^\+?\d{10,15}$/;

const schema = z.object({
  fullName: z.string().min(1, 'Full name is required'),
  phone: z.string().regex(PHONE_REGEX, 'Phone must be 10–15 digits (e.g. +919876543210)'),
  email: z
    .string()
    .optional()
    .refine(
      (val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
      'Invalid email format',
    ),
  address: z.string().max(500, 'Address is too long').optional(),
  dateOfBirth: z.string().optional(),
  gender: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

const ROLE_LABELS: Record<UserResponse['role'], string> = {
  SUPER_ADMIN: 'Super Admin',
  SALES_HEAD: 'Sales Head',
  SALES_MANAGER: 'Sales Manager',
  TEAM_LEAD: 'Team Lead',
  SALES_EXECUTIVE: 'Sales Executive',
  CP_MANAGER: 'CP Manager',
  TELE_CALLER: 'Tele Caller',
  AUDITOR: 'Auditor',
};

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

export default function ProfilePage() {
  const queryClient = useQueryClient();
  const { setUser } = useAuthStore();

  const { data: me, isLoading } = useQuery({
    queryKey: ['users-me'],
    queryFn: () => usersApi.getMe().then((res) => res.data),
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: '',
      phone: '',
      email: '',
      address: '',
      dateOfBirth: '',
      gender: '',
    },
  });

  useEffect(() => {
    if (me) {
      form.reset({
        fullName: me.fullName ?? '',
        phone: me.phone ?? '',
        email: me.email ?? '',
        address: me.address ?? '',
        dateOfBirth: me.dateOfBirth ?? '',
        gender: me.gender ?? '',
      });
    }
  }, [me, form]);

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      usersApi.updateProfile({
        fullName: values.fullName,
        phone: values.phone,
        email: values.email || '',
        address: values.address ?? '',
        dateOfBirth: values.dateOfBirth || undefined,
        gender: (values.gender || undefined) as Gender | undefined,
      }),
    onSuccess: (response) => {
      setUser(response.data);
      queryClient.setQueryData(['users-me'], response.data);
      toast.success('Profile updated');
    },
    onError: (error) => {
      const axiosError = error as AxiosError<ProblemDetail>;
      toast.error(axiosError.response?.data?.detail ?? 'Failed to update profile');
    },
  });

  const computedAge = calculateAge(form.watch('dateOfBirth') || me?.dateOfBirth);

  if (isLoading || !me) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="text-primary size-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-neutral-900">Your profile</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Update the details your team and managers see across the CRM.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Account</CardTitle>
            <p className="mt-1 text-xs text-neutral-500">
              Role: <span className="font-medium text-neutral-700">{ROLE_LABELS[me.role]}</span>
            </p>
          </div>
          <Link
            href="/change-password"
            className="text-brand-yellow-600 hover:text-brand-yellow-700 inline-flex items-center gap-1.5 text-xs font-medium"
          >
            <ShieldCheck className="size-4" />
            Change password
          </Link>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={form.handleSubmit((v) => mutation.mutate(v))}
            className="grid grid-cols-1 gap-5 sm:grid-cols-2"
          >
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="fullName">Full name</Label>
              <Input id="fullName" {...form.register('fullName')} />
              {form.formState.errors.fullName && (
                <p className="text-destructive text-xs">{form.formState.errors.fullName.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+919876543210"
                {...form.register('phone')}
              />
              <p className="text-xs text-neutral-500">Used to sign in.</p>
              {form.formState.errors.phone && (
                <p className="text-destructive text-xs">{form.formState.errors.phone.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="you@sth.in" {...form.register('email')} />
              {form.formState.errors.email && (
                <p className="text-destructive text-xs">{form.formState.errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dateOfBirth">Date of birth</Label>
              <Input id="dateOfBirth" type="date" {...form.register('dateOfBirth')} />
              {computedAge !== null && (
                <p className="text-xs text-neutral-500">
                  Age: <span className="font-medium text-neutral-700">{computedAge}</span>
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

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="address">Address</Label>
              <Textarea
                id="address"
                placeholder="House no, street, city, state, PIN"
                rows={3}
                {...form.register('address')}
              />
              {form.formState.errors.address && (
                <p className="text-destructive text-xs">{form.formState.errors.address.message}</p>
              )}
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="mr-2 size-4" />
                    Save changes
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
