'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowLeft, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuthStore } from '@/lib/store/auth-store';
import { authApi } from '@/lib/api/client';
import type { ProblemDetail } from '@/lib/api/types';
import { AxiosError } from 'axios';

const phoneSchema = z.object({
  phone: z
    .string()
    .min(1, 'Phone number is required')
    .regex(/^\+91\d{10}$/, 'Enter a valid Indian phone number (+91XXXXXXXXXX)'),
});

const otpSchema = z.object({
  otp: z
    .string()
    .min(1, 'OTP is required')
    .regex(/^\d{6}$/, 'OTP must be 6 digits'),
});

type PhoneForm = z.infer<typeof phoneSchema>;
type OtpForm = z.infer<typeof otpSchema>;

const TENANT_CODE = 'sth';

export default function OtpLoginPage() {
  const router = useRouter();
  const { loginWithOtp, isLoading } = useAuthStore();
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [isSending, setIsSending] = useState(false);

  const phoneForm = useForm<PhoneForm>({
    resolver: zodResolver(phoneSchema),
  });

  const otpForm = useForm<OtpForm>({
    resolver: zodResolver(otpSchema),
  });

  async function onPhoneSubmit(data: PhoneForm) {
    setIsSending(true);
    try {
      await authApi.requestOtp({ phone: data.phone, tenantCode: TENANT_CODE });
      setPhone(data.phone);
      setStep('otp');
      toast.success('OTP sent to your phone');
    } catch (error) {
      const axiosError = error as AxiosError<ProblemDetail>;
      const message = axiosError.response?.data?.detail || 'Failed to send OTP';
      toast.error(message);
    } finally {
      setIsSending(false);
    }
  }

  async function onOtpSubmit(data: OtpForm) {
    try {
      const user = await loginWithOtp({ phone, otp: data.otp, tenantCode: TENANT_CODE });
      if (user.mustChangePassword) {
        router.push('/change-password');
      } else {
        router.push('/dashboard');
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'OTP verification failed';
      toast.error(message);
    }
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
          {step === 'phone' ? 'OTP Login' : 'Enter OTP'}
        </h1>
        <p className="mt-2 text-sm text-neutral-600">
          {step === 'phone'
            ? 'Enter your registered phone number to receive a one-time password'
            : `We sent a 6-digit code to ${phone}`}
        </p>
      </div>

      {step === 'phone' ? (
        <form onSubmit={phoneForm.handleSubmit(onPhoneSubmit)} className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="phone" className="text-[13px] font-medium text-neutral-700">
              Phone number
            </Label>
            <Input
              id="phone"
              type="tel"
              placeholder="+919876543210"
              autoComplete="tel"
              aria-invalid={phoneForm.formState.errors.phone !== undefined}
              {...phoneForm.register('phone')}
            />
            {phoneForm.formState.errors.phone && (
              <p className="text-destructive text-xs">{phoneForm.formState.errors.phone.message}</p>
            )}
          </div>

          <Button type="submit" disabled={isSending} className="w-full">
            {isSending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Sending OTP...
              </>
            ) : (
              'Send OTP'
            )}
          </Button>
        </form>
      ) : (
        <form onSubmit={otpForm.handleSubmit(onOtpSubmit)} className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="otp" className="text-[13px] font-medium text-neutral-700">
              One-time password
            </Label>
            <Input
              id="otp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              autoComplete="one-time-code"
              aria-invalid={otpForm.formState.errors.otp !== undefined}
              {...otpForm.register('otp')}
            />
            {otpForm.formState.errors.otp && (
              <p className="text-destructive text-xs">{otpForm.formState.errors.otp.message}</p>
            )}
          </div>

          <Button type="submit" disabled={isLoading} className="w-full">
            {isLoading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Verifying...
              </>
            ) : (
              'Verify OTP'
            )}
          </Button>

          <button
            type="button"
            onClick={() => {
              setStep('phone');
              otpForm.reset();
            }}
            className="text-sm text-neutral-600 hover:text-neutral-900"
          >
            Use a different number
          </button>
        </form>
      )}
    </>
  );
}
