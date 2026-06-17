'use client';

import { useState, use } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowLeft, CheckCircle, Eye, EyeOff, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { authApi } from '@/lib/api/client';
import type { ProblemDetail } from '@/lib/api/types';
import { AxiosError } from 'axios';

const resetSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Must contain an uppercase letter')
      .regex(/[a-z]/, 'Must contain a lowercase letter')
      .regex(/\d/, 'Must contain a digit')
      .regex(/[^a-zA-Z0-9]/, 'Must contain a special character'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ResetForm = z.infer<typeof resetSchema>;

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = use(searchParams);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetForm>({
    resolver: zodResolver(resetSchema),
  });

  async function onSubmit(data: ResetForm) {
    if (!token) {
      toast.error('Invalid reset link. Please request a new one.');
      return;
    }

    setIsSubmitting(true);
    try {
      await authApi.confirmPasswordReset({ token, newPassword: data.newPassword });
      setSuccess(true);
    } catch (error) {
      const axiosError = error as AxiosError<ProblemDetail>;
      const message = axiosError.response?.data?.detail || 'Failed to reset password';
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (success) {
    return (
      <>
        <div className="bg-success-50 mb-6 flex size-12 items-center justify-center rounded-full">
          <CheckCircle className="text-success-600 size-6" />
        </div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-neutral-900">
          Password reset
        </h1>
        <p className="mt-2 text-sm text-neutral-600">
          Your password has been successfully reset. You can now sign in with your new password.
        </p>
        <Link href="/login" className="text-primary mt-6 inline-block text-sm font-medium">
          Sign in
        </Link>
      </>
    );
  }

  if (!token) {
    return (
      <>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-neutral-900">
          Invalid link
        </h1>
        <p className="mt-2 text-sm text-neutral-600">
          This password reset link is invalid or has expired.
        </p>
        <Link
          href="/forgot-password"
          className="text-primary mt-6 inline-block text-sm font-medium"
        >
          Request a new link
        </Link>
      </>
    );
  }

  return (
    <>
      <div className="mb-8">
        <Link
          href="/login"
          className="mb-4 inline-flex items-center gap-1 text-sm text-neutral-600 hover:text-neutral-900"
        >
          <ArrowLeft className="size-4" />
          Back to login
        </Link>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-neutral-900">
          Set new password
        </h1>
        <p className="mt-2 text-sm text-neutral-600">
          Your new password must meet the requirements below
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="newPassword" className="text-[13px] font-medium text-neutral-700">
            New password
          </Label>
          <div className="relative">
            <Input
              id="newPassword"
              type={showPassword ? 'text' : 'password'}
              placeholder="Min 8 chars, 1 upper, 1 lower, 1 digit, 1 special"
              autoComplete="new-password"
              aria-invalid={errors.newPassword !== undefined}
              {...register('newPassword')}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
              tabIndex={-1}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          {errors.newPassword && (
            <p className="text-destructive text-xs">{errors.newPassword.message}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="confirmPassword" className="text-[13px] font-medium text-neutral-700">
            Confirm password
          </Label>
          <Input
            id="confirmPassword"
            type="password"
            placeholder="Re-enter your new password"
            autoComplete="new-password"
            aria-invalid={errors.confirmPassword !== undefined}
            {...register('confirmPassword')}
          />
          {errors.confirmPassword && (
            <p className="text-destructive text-xs">{errors.confirmPassword.message}</p>
          )}
        </div>

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Resetting...
            </>
          ) : (
            'Reset password'
          )}
        </Button>
      </form>
    </>
  );
}
