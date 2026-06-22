'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationsApi } from '@/lib/api/client';
import { NOTIFICATION_TYPE_CONFIG } from '@/lib/notification-config';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import type { NotificationPreferenceResponse } from '@/lib/api/types';

export default function NotificationPreferencesPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [localPrefs, setLocalPrefs] = useState<NotificationPreferenceResponse[]>([]);

  const { data: preferences, isLoading } = useQuery({
    queryKey: ['notification-preferences'],
    queryFn: () => notificationsApi.getPreferences().then((res) => res.data),
  });

  useEffect(() => {
    if (preferences) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setLocalPrefs(preferences);
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [preferences]);

  const mutation = useMutation({
    mutationFn: () =>
      notificationsApi.updatePreferences({
        preferences: localPrefs.map((p) => ({
          type: p.type,
          inApp: p.inApp,
          email: p.email,
        })),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-preferences'] });
      toast.success('Preferences saved');
    },
    onError: () => toast.error('Failed to save preferences'),
  });

  function togglePref(type: string, channel: 'inApp' | 'email') {
    setLocalPrefs((prev) =>
      prev.map((p) => (p.type === type ? { ...p, [channel]: !p[channel] } : p)),
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="size-6 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.push('/notifications')}>
          <ArrowLeft className="mr-1 size-4" />
          Back
        </Button>
      </div>

      <div className="mt-4">
        <h1 className="font-display text-2xl font-semibold text-slate-900">
          Notification Preferences
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Choose which notifications you want to receive
        </p>
      </div>

      <div className="mt-6 space-y-4">
        {localPrefs.map((pref) => {
          const config = NOTIFICATION_TYPE_CONFIG[pref.type];
          if (!config) return null;
          const Icon = config.icon;
          return (
            <Card key={pref.type}>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Icon className={`size-5 ${config.color}`} />
                  <CardTitle className="text-base">{config.label}</CardTitle>
                </div>
                <CardDescription>{config.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-8">
                  <div className="flex items-center gap-2">
                    <Switch
                      id={`${pref.type}-inapp`}
                      checked={pref.inApp}
                      onCheckedChange={() => togglePref(pref.type, 'inApp')}
                    />
                    <Label htmlFor={`${pref.type}-inapp`} className="text-sm">
                      In-app
                    </Label>
                  </div>
                  <div
                    className="flex items-center gap-2"
                    title="Email notification routing isn't wired up yet — coming soon."
                  >
                    <Switch
                      id={`${pref.type}-email`}
                      checked={pref.email}
                      disabled
                      onCheckedChange={() => togglePref(pref.type, 'email')}
                    />
                    <Label
                      htmlFor={`${pref.type}-email`}
                      className="text-sm text-slate-400"
                    >
                      Email (coming soon)
                    </Label>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="mt-6">
        <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
          {mutation.isPending ? (
            <Loader2 className="mr-2 size-4 animate-spin" />
          ) : (
            <Save className="mr-2 size-4" />
          )}
          Save Preferences
        </Button>
      </div>
    </div>
  );
}
