'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useAuthStore } from '@/lib/store/auth-store';
import { reportsApi, downloadCsv } from '@/lib/api/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Users,
  GitBranch,
  BarChart3,
  TrendingUp,
  MapPin,
  XCircle,
  Download,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import type { LucideIcon } from 'lucide-react';

const MANAGER_ROLES = new Set(['SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER']);

export default function ReportsPage() {
  const user = useAuthStore((s) => s.user);
  const isManager = user ? MANAGER_ROLES.has(user.role) : false;

  return (
    <div>
      <h1 className="font-display text-2xl font-semibold text-neutral-900">Reports</h1>
      <p className="mt-1 text-sm text-neutral-600">Download CSV reports for analysis</p>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <LeadsReportCard />
        <SimpleReportCard
          title="Pipeline Velocity"
          description="Average time per stage and conversion rates between stages"
          icon={GitBranch}
          filename="pipeline-velocity-report"
          fetchFn={() => reportsApi.pipelineVelocity()}
        />
        <DateRangeReportCard
          title="Source Performance"
          description="Lead count and percentage by source for a date range"
          icon={BarChart3}
          filename="source-performance-report"
          fetchFn={(from, to) => reportsApi.sourcePerformance(from, to)}
        />
        {isManager && (
          <DateRangeReportCard
            title="Executive Performance"
            description="Conversion rate per executive for a date range"
            icon={TrendingUp}
            filename="executive-performance-report"
            fetchFn={(from, to) => reportsApi.executivePerformance(from, to)}
          />
        )}
        <DateRangeReportCard
          title="Site Visit Report"
          description="All site visits with status, outcome, and executive details"
          icon={MapPin}
          filename="site-visit-report"
          fetchFn={(from, to) => reportsApi.siteVisits(from, to)}
        />
        <DateRangeReportCard
          title="Loss Analysis"
          description="Grouped loss reasons with counts for lost leads"
          icon={XCircle}
          filename="loss-analysis-report"
          fetchFn={(from) => reportsApi.lossAnalysis(from)}
          singleDate
        />
      </div>
    </div>
  );
}

function LeadsReportCard() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      reportsApi.leads({
        createdFrom: from ? new Date(from).toISOString() : undefined,
        createdTo: to ? new Date(to).toISOString() : undefined,
      }),
    onSuccess: (response) => {
      downloadCsv(response.data as Blob, `leads-report-${dateStamp()}.csv`);
      toast.success('Leads report downloaded');
    },
    onError: () => toast.error('Failed to download report'),
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Users className="text-brand-red-600 size-5" />
          <CardTitle className="text-base">Leads Report</CardTitle>
        </div>
        <CardDescription>All leads with filters — export full lead data as CSV</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">From</Label>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">To</Label>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
          <Button
            className="w-full"
            variant="secondary"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Download className="mr-2 size-4" />
            )}
            Download CSV
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function SimpleReportCard({
  title,
  description,
  icon: Icon,
  filename,
  fetchFn,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  filename: string;
  fetchFn: () => Promise<{ data: unknown }>;
}) {
  const mutation = useMutation({
    mutationFn: fetchFn,
    onSuccess: (response) => {
      downloadCsv(response.data as Blob, `${filename}-${dateStamp()}.csv`);
      toast.success(`${title} downloaded`);
    },
    onError: () => toast.error('Failed to download report'),
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Icon className="text-brand-red-600 size-5" />
          <CardTitle className="text-base">{title}</CardTitle>
        </div>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          className="w-full"
          variant="secondary"
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending}
        >
          {mutation.isPending ? (
            <Loader2 className="mr-2 size-4 animate-spin" />
          ) : (
            <Download className="mr-2 size-4" />
          )}
          Download CSV
        </Button>
      </CardContent>
    </Card>
  );
}

function DateRangeReportCard({
  title,
  description,
  icon: Icon,
  filename,
  fetchFn,
  singleDate = false,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  filename: string;
  fetchFn: (from?: string, to?: string) => Promise<{ data: unknown }>;
  singleDate?: boolean;
}) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      fetchFn(
        from ? new Date(from).toISOString() : undefined,
        singleDate ? undefined : to ? new Date(to).toISOString() : undefined,
      ),
    onSuccess: (response) => {
      downloadCsv(response.data as Blob, `${filename}-${dateStamp()}.csv`);
      toast.success(`${title} downloaded`);
    },
    onError: () => toast.error('Failed to download report'),
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Icon className="text-brand-red-600 size-5" />
          <CardTitle className="text-base">{title}</CardTitle>
        </div>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className={singleDate ? '' : 'grid grid-cols-2 gap-2'}>
            <div>
              <Label className="text-xs">From</Label>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            {!singleDate && (
              <div>
                <Label className="text-xs">To</Label>
                <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
              </div>
            )}
          </div>
          <Button
            className="w-full"
            variant="secondary"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Download className="mr-2 size-4" />
            )}
            Download CSV
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function dateStamp() {
  return new Date().toISOString().slice(0, 10);
}
