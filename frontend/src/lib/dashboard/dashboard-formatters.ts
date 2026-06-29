/**
 * Unified Indian currency and number formatters for the dashboard.
 * All monetary values from the backend are in paise (1 INR = 100 paise).
 * Use these functions instead of inline formatCr/formatLakh helpers.
 */

/** Full Indian rupee format: ₹1,23,456 */
export function formatIndianCurrency(paise: number): string {
  if (paise == null || isNaN(paise)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(paise / 100));
}

/**
 * Compact Indian currency: ₹8.25 L, ₹1.18 Cr, ₹82,500
 * Used in chart tooltips, KPI cards, and summary displays.
 */
export function formatCompactIndianCurrency(paise: number | null | undefined): string {
  if (paise == null || isNaN(paise)) return '₹0';
  if (paise === 0) return '₹0';
  const rupees = paise / 100;
  const abs = Math.abs(rupees);
  if (abs >= 10_000_000) return '₹' + (rupees / 10_000_000).toFixed(2).replace(/\.?0+$/, '') + ' Cr';
  if (abs >= 100_000)    return '₹' + (rupees / 100_000).toFixed(1).replace(/\.0$/, '')    + ' L';
  if (abs >= 1_000)      return '₹' + (rupees / 1_000).toFixed(1).replace(/\.0$/, '')      + ' K';
  return '₹' + Math.round(rupees).toLocaleString('en-IN');
}

/** For chart y-axis labels — shorter version */
export function formatChartCurrency(paise: number): string {
  return formatCompactIndianCurrency(paise);
}

/** Percentage with configurable decimal places */
export function formatPercentage(value: number | null | undefined, decimals = 1): string {
  if (value == null || isNaN(Number(value))) return '0%';
  return `${Number(value).toFixed(decimals)}%`;
}

/** Integer count with Indian locale separators */
export function formatCount(value: number | null | undefined): string {
  if (value == null || isNaN(Number(value))) return '0';
  return new Intl.NumberFormat('en-IN').format(Math.round(Number(value)));
}

/** Duration from seconds → "1h 23m" or "45m" */
export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || isNaN(Number(seconds))) return '—';
  const totalMins = Math.floor(Number(seconds) / 60);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${totalMins}m`;
}
