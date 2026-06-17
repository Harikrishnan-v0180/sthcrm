'use client';

import { useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ArrowUpDown } from 'lucide-react';
import type { ExecutiveConversion } from '@/lib/api/types';

interface ConversionTableProps {
  data: ExecutiveConversion[];
}

type SortKey = 'userName' | 'totalLeads' | 'conversionRate';

export function ConversionTable({ data }: ConversionTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('conversionRate');
  const [sortAsc, setSortAsc] = useState(false);

  const sorted = [...data].sort((a, b) => {
    const av = a[sortKey];
    const bv = b[sortKey];
    if (typeof av === 'string' && typeof bv === 'string') {
      return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
    }
    return sortAsc ? (av as number) - (bv as number) : (bv as number) - (av as number);
  });

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(false);
    }
  }

  if (data.length === 0) {
    return <p className="py-6 text-center text-sm text-neutral-500">No data available</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="cursor-pointer select-none hover:bg-neutral-50 transition-colors duration-150" onClick={() => toggleSort('userName')}>
            <span className="inline-flex items-center gap-1">
              Executive <ArrowUpDown className="size-3" />
            </span>
          </TableHead>
          <TableHead
            className="cursor-pointer text-right select-none hover:bg-neutral-50 transition-colors duration-150"
            onClick={() => toggleSort('totalLeads')}
          >
            <span className="inline-flex items-center gap-1">
              Total Leads <ArrowUpDown className="size-3" />
            </span>
          </TableHead>
          <TableHead className="text-right">Booked</TableHead>
          <TableHead
            className="cursor-pointer text-right select-none hover:bg-neutral-50 transition-colors duration-150"
            onClick={() => toggleSort('conversionRate')}
          >
            <span className="inline-flex items-center gap-1">
              Conversion % <ArrowUpDown className="size-3" />
            </span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sorted.map((row) => (
          <TableRow key={row.userId}>
            <TableCell className="font-medium">{row.userName}</TableCell>
            <TableCell className="text-right tabular-nums">{row.totalLeads}</TableCell>
            <TableCell className="text-right tabular-nums">{row.bookedLeads}</TableCell>
            <TableCell className="text-right font-semibold tabular-nums">
              {row.conversionRate.toFixed(1)}%
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
