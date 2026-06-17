'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowLeft, Loader2, Mail } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { authApi } from '@/lib/api/client';

const forgotSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Invalid email format'),
});

type ForgotForm = z.infer<typeof forgotSchema>;

const TENANT_CODE = 'sth';

export default function ForgotPasswordPage() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotForm>({
    resolver: zodResolver(forgotSchema),
  });

  async function onSubmit(data: ForgotForm) {
    setIsSubmitting(true);
    try {
      await authApi.requestPasswordReset({ email: data.email, tenantCode: TENANT_CODE });
      setSubmitted(true);
    } catch {
      toast.error('Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <>
        <div className="bg-brand-red-50 mb-6 flex size-12 items-center justify-center rounded-full">
          <Mail className="text-brand-red-600 size-6" />
        </div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-neutral-900">
          Check your email
        </h1>
        <p className="mt-2 text-sm text-neutral-600">
          If an account with that email exists, we&apos;ve sent a password reset link.
        </p>
        <Link href="/login" className="text-primary mt-6 inline-block text-sm font-medium">
          Back to sign in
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
          Forgot password?
        </h1>
        <p className="mt-2 text-sm text-neutral-600">
          Enter your email and we&apos;ll send you a reset link
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email" className="text-[13px] font-medium text-neutral-700">
            Email address
          </Label>
          <Input
            id="email"
            type="email"
            placeholder="you@sth.in"
            autoComplete="email"
            aria-invalid={errors.email !== undefined}
            {...register('email')}
          />
          {errors.email && <p className="text-destructive text-xs">{errors.email.message}</p>}
        </div>

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Sending...
            </>
          ) : (
            'Send reset link'
          )}
        </Button>
      </form>
    </>
  );
}
