'use client';
import { motion } from 'framer-motion';

export default function DataTable({
  title,
  data,
  nav_path: navPath,
}: {
  title: string;
  data: { columns: { key: string; label: string }[]; rows: Record<string, string | number>[] };
  nav_path?: string;
}) {
  const cols = data.columns || [];
  const rows = data.rows || [];

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 12 },
        show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] } },
      }}
      onClick={() => { if (navPath) window.location.href = navPath; }}
      className="cursor-pointer rounded-[32px] bg-white p-6 transition-all duration-200 hover:shadow-lg"
      style={{ border: '1px solid rgba(0,0,0,0.04)', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}
    >
      <p className="mb-4 text-xs font-medium tracking-wide uppercase" style={{ color: '#86868b' }}>
        {title}
      </p>
      {cols.length > 0 && rows.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                {cols.map((col) => (
                  <th key={col.key} className="pb-2 pr-4 text-[10px] font-medium tracking-wide uppercase"
                    style={{ color: '#a1a1a6' }}>
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} className="border-t" style={{ borderColor: '#f0f0f0' }}>
                  {cols.map((col) => (
                    <td key={col.key} className="py-2.5 pr-4 text-xs" style={{ color: '#1d1d1f' }}>
                      {row[col.key] ?? '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex items-center justify-center py-8">
          <p className="text-xs" style={{ color: '#a1a1a6' }}>No data available</p>
        </div>
      )}
    </motion.div>
  );
}
