'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Phone,
  Mail,
  Building2,
  Pencil,
  Archive,
  ArchiveRestore,
  Plus,
  Loader2,
  FileText,
  Users,
  BadgeIndianRupee,
} from 'lucide-react';
import { channelPartnersApi } from '@/lib/api/client';
import type {
  ChannelPartnerResponse,
  CommissionStructureResponse,
  CommissionResponse,
  LeadResponse,
} from '@/lib/api/types';
import { extractErrorMessage } from '@/components/leads/lead-config';
import { formatDate } from '@/components/leads/lead-config';
import {
  CP_STATUS_CONFIG,
  COMMISSION_TYPE_CONFIG,
  COMMISSION_PAYABLE_ON_CONFIG,
  COMMISSION_STATUS_CONFIG,
} from '@/components/channel-partners/cp-config';
import { CPFormDrawer } from '@/components/channel-partners/cp-form-drawer';
import { CommissionStructureDrawer } from '@/components/channel-partners/commission-structure-drawer';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

function MetaField({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <p className="text-xs font-medium text-neutral-500">{label}</p>
      <p className="mt-0.5 text-sm text-neutral-900">{value || '\u2014'}</p>
    </div>
  );
}

function formatCurrency(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(rupees);
}

export default function ChannelPartnerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const cpId = params.id as string;

  const [editOpen, setEditOpen] = useState(false);
  const [structureDrawerOpen, setStructureDrawerOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [deleteStructureId, setDeleteStructureId] = useState<string | null>(null);

  const { data: cp, isLoading } = useQuery({
    queryKey: ['channel-partner', cpId],
    queryFn: () => channelPartnersApi.get(cpId).then((res) => res.data),
  });

  const { data: structures } = useQuery({
    queryKey: ['cp-structures', cpId],
    queryFn: () => channelPartnersApi.listStructures(cpId).then((res) => res.data),
  });

  const { data: commissions } = useQuery({
    queryKey: ['cp-commissions', cpId],
    queryFn: () => channelPartnersApi.listCommissions(cpId).then((res) => res.data),
  });

  const { data: leadsPage } = useQuery({
    queryKey: ['cp-leads', cpId],
    queryFn: () =>
      channelPartnersApi.listLeads(cpId, { page: 0, size: 50 }).then((res) => res.data),
  });

  const archiveMutation = useMutation({
    mutationFn: () =>
      cp?.archivedAt
        ? channelPartnersApi.unarchive(cpId)
        : channelPartnersApi.archive(cpId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['channel-partners'] });
      queryClient.invalidateQueries({ queryKey: ['channel-partner', cpId] });
      setArchiveConfirmOpen(false);
      toast.success(cp?.archivedAt ? 'Channel partner restored' : 'Channel partner archived');
      if (!cp?.archivedAt) router.push('/channel-partners');
    },
    onError: (error) => toast.error(extractErrorMessage(error)),
  });

  const deleteStructureMutation = useMutation({
    mutationFn: (id: string) => channelPartnersApi.deleteStructure(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cp-structures', cpId] });
      toast.success('Structure deleted');
    },
    onError: (error) => toast.error(extractErrorMessage(error)),
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="size-6 animate-spin text-neutral-400" />
      </div>
    );
  }

  if (!cp) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <p className="text-sm text-neutral-500">Channel partner not found</p>
        <Link href="/channel-partners" className="text-brand-red-600 mt-2 text-sm hover:underline">
          Back to list
        </Link>
      </div>
    );
  }

  const statusConfig = CP_STATUS_CONFIG[cp.status];
  const leads = leadsPage?.content ?? [];

  return (
    <div className="flex flex-col gap-6 p-6">
      <Breadcrumbs
        items={[
          { label: 'Channel Partners', href: '/channel-partners' },
          { label: cp.name },
        ]}
      />
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold text-neutral-900">{cp.name}</h1>
              <span
                className={cn(
                  'inline-flex items-center rounded px-2 py-0.5 text-xs font-medium uppercase',
                  statusConfig.className,
                )}
              >
                {statusConfig.label}
              </span>
            </div>
            {cp.companyName && <p className="mt-0.5 text-sm text-neutral-500">{cp.companyName}</p>}
            <div className="mt-2 flex items-center gap-4 text-sm text-neutral-600">
              <span className="flex items-center gap-1">
                <Phone className="size-3.5" />
                {cp.phone}
              </span>
              {cp.email && (
                <span className="flex items-center gap-1">
                  <Mail className="size-3.5" />
                  {cp.email}
                </span>
              )}
              {cp.reraRegistration && (
                <span className="flex items-center gap-1">
                  <FileText className="size-3.5" />
                  RERA: {cp.reraRegistration}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="mr-1.5 size-3.5" />
            Edit
          </Button>
          <Button
            variant="outline"
            size="sm"
            className={cn(
              !cp.archivedAt && 'text-brand-red-600 hover:bg-brand-red-50',
            )}
            onClick={() => setArchiveConfirmOpen(true)}
          >
            {cp.archivedAt ? (
              <>
                <ArchiveRestore className="mr-1.5 size-3.5" />
                Restore
              </>
            ) : (
              <>
                <Archive className="mr-1.5 size-3.5" />
                Archive
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="info">
        <TabsList>
          <TabsTrigger value="info">Info</TabsTrigger>
          <TabsTrigger value="structures">
            Commission Structures ({structures?.length ?? 0})
          </TabsTrigger>
          <TabsTrigger value="commissions">Commissions ({commissions?.length ?? 0})</TabsTrigger>
          <TabsTrigger value="leads">Leads ({leads.length})</TabsTrigger>
        </TabsList>

        {/* Info Tab */}
        <TabsContent value="info" className="mt-4">
          <div className="rounded-lg border border-neutral-200 bg-white p-6">
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
              <MetaField label="Contact Person" value={cp.contactPerson} />
              <MetaField label="PAN" value={cp.pan} />
              <MetaField label="GST Number" value={cp.gstNumber} />
              <MetaField label="RERA Registration" value={cp.reraRegistration} />
              <MetaField label="Address" value={cp.address} />
              <MetaField label="City" value={cp.city} />
              <MetaField label="State" value={cp.state} />
              <MetaField
                label="Agreement Start"
                value={cp.agreementStartDate ? formatDate(cp.agreementStartDate) : null}
              />
              <MetaField
                label="Agreement End"
                value={cp.agreementEndDate ? formatDate(cp.agreementEndDate) : null}
              />
              <MetaField label="Created" value={formatDate(cp.createdAt)} />
            </div>
            {cp.notes && (
              <div className="mt-6 border-t border-neutral-100 pt-4">
                <p className="text-xs font-medium text-neutral-500">Notes</p>
                <p className="mt-1 text-sm whitespace-pre-wrap text-neutral-700">{cp.notes}</p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Commission Structures Tab */}
        <TabsContent value="structures" className="mt-4">
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm text-neutral-500">
              Per-project commission configuration for this partner.
            </p>
            <Button size="sm" onClick={() => setStructureDrawerOpen(true)}>
              <Plus className="mr-1.5 size-3.5" />
              Add Structure
            </Button>
          </div>

          {!structures || structures.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300 py-12">
              <BadgeIndianRupee className="size-8 text-neutral-300" />
              <p className="mt-2 text-sm text-neutral-500">No commission structures yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-neutral-200">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="bg-neutral-50">
                  <tr className="border-b border-neutral-200">
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500">
                      Project
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500">
                      Type
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500">
                      Value
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500">
                      Payable On
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500">
                      From
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500">To</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-neutral-500">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {structures.map((s: CommissionStructureResponse) => (
                    <tr key={s.id} className="border-b border-neutral-100 last:border-0">
                      <td className="px-4 py-3 font-medium text-neutral-900">{s.projectName}</td>
                      <td className="px-4 py-3 text-neutral-600">
                        {COMMISSION_TYPE_CONFIG[s.commissionType].label}
                      </td>
                      <td className="px-4 py-3 text-neutral-600">
                        {s.commissionType === 'percentage'
                          ? `${s.commissionValue}%`
                          : `₹${s.commissionValue}`}
                      </td>
                      <td className="px-4 py-3 text-neutral-600">
                        {COMMISSION_PAYABLE_ON_CONFIG[s.payableOn].label}
                      </td>
                      <td className="px-4 py-3 text-neutral-600">{formatDate(s.effectiveFrom)}</td>
                      <td className="px-4 py-3 text-neutral-600">
                        {s.effectiveTo ? formatDate(s.effectiveTo) : '\u2014'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setDeleteStructureId(s.id)}
                          className="text-brand-red-600 text-xs hover:underline"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        {/* Commissions Tab */}
        <TabsContent value="commissions" className="mt-4">
          {!commissions || commissions.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300 py-12">
              <BadgeIndianRupee className="size-8 text-neutral-300" />
              <p className="mt-2 text-sm text-neutral-500">No commissions yet</p>
              <p className="mt-1 text-xs text-neutral-400">
                Commissions will appear when bookings are made.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-neutral-200">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="bg-neutral-50">
                  <tr className="border-b border-neutral-200">
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500">
                      Lead
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500">
                      Project
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-neutral-500">
                      Base
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-neutral-500">
                      Commission
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-neutral-500">
                      Net
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-neutral-500">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {commissions.map((c: CommissionResponse) => {
                    const commStatusConfig = COMMISSION_STATUS_CONFIG[c.status];
                    return (
                      <tr key={c.id} className="border-b border-neutral-100 last:border-0">
                        <td className="px-4 py-3">
                          <Link
                            href={`/leads/${c.leadId}`}
                            className="hover:text-brand-red-600 font-medium text-neutral-900"
                          >
                            {c.leadName}
                          </Link>
                          <p className="text-xs text-neutral-500">{c.leadDisplayId}</p>
                        </td>
                        <td className="px-4 py-3 text-neutral-600">{c.projectName}</td>
                        <td className="px-4 py-3 text-right text-neutral-600">
                          {formatCurrency(c.baseAmount)}
                        </td>
                        <td className="px-4 py-3 text-right text-neutral-600">
                          {formatCurrency(c.commissionAmount)}
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-neutral-900">
                          {formatCurrency(c.netAmount)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              'inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium tracking-wide uppercase',
                              commStatusConfig.className,
                            )}
                          >
                            {commStatusConfig.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        {/* Leads Tab */}
        <TabsContent value="leads" className="mt-4">
          {leads.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-neutral-300 py-12">
              <Users className="size-8 text-neutral-300" />
              <p className="mt-2 text-sm text-neutral-500">No leads attributed to this partner</p>
            </div>
          ) : (
            <div className="grid gap-3">
              {leads.map((lead: LeadResponse) => (
                <Link
                  key={lead.id}
                  href={`/leads/${lead.id}`}
                  className="flex items-center gap-4 rounded-lg border border-neutral-200 bg-white p-4 transition-colors hover:border-neutral-300"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-neutral-900">{lead.fullName}</p>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      {lead.displayId} &middot; {lead.phone}
                    </p>
                  </div>
                  <span className="shrink-0 rounded bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-600 capitalize">
                    {lead.currentStage.replace('_', ' ')}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Drawers */}
      <CPFormDrawer open={editOpen} onOpenChange={setEditOpen} editData={cp} />
      <CommissionStructureDrawer
        open={structureDrawerOpen}
        onOpenChange={setStructureDrawerOpen}
        channelPartnerId={cpId}
      />

      {/* Archive confirmation */}
      <ConfirmDialog
        open={archiveConfirmOpen}
        onOpenChange={setArchiveConfirmOpen}
        title={cp.archivedAt ? 'Restore channel partner?' : 'Archive channel partner?'}
        description={
          cp.archivedAt
            ? `${cp.name} will reappear in the active list.`
            : `${cp.name} will move to the archived section. You can restore them later.`
        }
        confirmLabel={cp.archivedAt ? 'Restore' : 'Archive'}
        intent={cp.archivedAt ? 'default' : 'destructive'}
        loading={archiveMutation.isPending}
        onConfirm={() => archiveMutation.mutate()}
      />

      {/* Commission-structure delete confirmation */}
      <ConfirmDialog
        open={!!deleteStructureId}
        onOpenChange={(open) => {
          if (!open) setDeleteStructureId(null);
        }}
        title="Delete commission structure?"
        description="This permanently removes the commission rule. Existing booked commissions are unaffected."
        confirmLabel="Delete"
        intent="destructive"
        loading={deleteStructureMutation.isPending}
        onConfirm={() => {
          if (deleteStructureId) {
            deleteStructureMutation.mutate(deleteStructureId, {
              onSuccess: () => setDeleteStructureId(null),
            });
          }
        }}
      />
    </div>
  );
}
