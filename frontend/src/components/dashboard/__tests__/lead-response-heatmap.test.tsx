import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

// ECharts requires a real canvas — replace it with a lightweight stub in jsdom
vi.mock('echarts-for-react', () => ({
  default: ({ style }: { style?: React.CSSProperties }) => (
    <div data-testid="echarts-heatmap" style={style} />
  ),
}));

// Control the data hook so tests don't make real HTTP requests
vi.mock('@/hooks/use-dashboard-snapshot', () => ({
  useLeadResponseHeatmap: vi.fn(),
}));

import { LeadResponseHeatmap } from '../lead-response-heatmap';
import { useLeadResponseHeatmap } from '@/hooks/use-dashboard-snapshot';

// ── Shared fixtures ────────────────────────────────────────────────────────

const MOCK_CELL = {
  xIndex: 9,
  yIndex: 0,
  value: 900,
  displayValue: '15m',
  sampleSize: 12,
  severity: 'GOOD' as const,
};

const MOCK_DATA = {
  xAxis: Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`),
  yAxis: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  cells: [MOCK_CELL],
  metric: 'FRT',
  viewMode: 'DAY_HOUR',
  overallValue: 850,
  overallDisplayValue: '14m',
  totalSampleSize: 120,
  dateFrom: '2024-06-01',
  dateTo: '2024-06-30',
  computedAt: '2024-06-25T10:00:00Z',
};

// ── Tests ──────────────────────────────────────────────────────────────────

describe('LeadResponseHeatmap', () => {
  beforeEach(() => {
    vi.mocked(useLeadResponseHeatmap).mockReturnValue({
      data: MOCK_DATA,
      isLoading: false,
      error: null,
    } as ReturnType<typeof useLeadResponseHeatmap>);
  });

  // ── Metric selectors ─────────────────────────────────────────────────────

  it('renders all 8 metric buttons', () => {
    render(<LeadResponseHeatmap />);
    expect(screen.getByText('Resp. Time')).toBeInTheDocument();
    expect(screen.getByText('Contact %')).toBeInTheDocument();
    expect(screen.getByText('Qualify %')).toBeInTheDocument();
    expect(screen.getByText('Visit %')).toBeInTheDocument();
    expect(screen.getByText('Booking %')).toBeInTheDocument();
    expect(screen.getByText('SLA Miss')).toBeInTheDocument();
    expect(screen.getByText('Volume')).toBeInTheDocument();
    expect(screen.getByText('Avg Hours')).toBeInTheDocument();
  });

  it('clicking Contact % updates the metric passed to the hook', () => {
    render(<LeadResponseHeatmap />);
    fireEvent.click(screen.getByText('Contact %'));
    expect(vi.mocked(useLeadResponseHeatmap)).toHaveBeenLastCalledWith(
      expect.objectContaining({ metric: 'CONTACT_RATE' }),
    );
  });

  it('clicking SLA Miss updates the metric passed to the hook', () => {
    render(<LeadResponseHeatmap />);
    fireEvent.click(screen.getByText('SLA Miss'));
    expect(vi.mocked(useLeadResponseHeatmap)).toHaveBeenLastCalledWith(
      expect.objectContaining({ metric: 'MISSED_SLA' }),
    );
  });

  // ── View mode selectors ──────────────────────────────────────────────────

  it('renders all 5 view mode buttons', () => {
    render(<LeadResponseHeatmap />);
    expect(screen.getByText('Day × Hour')).toBeInTheDocument();
    expect(screen.getByText('Source × Hour')).toBeInTheDocument();
    expect(screen.getByText('Team × Day')).toBeInTheDocument();
    expect(screen.getByText('Employee × Day')).toBeInTheDocument();
    expect(screen.getByText('Project × Day')).toBeInTheDocument();
  });

  it('clicking Employee × Day updates the viewMode passed to the hook', () => {
    render(<LeadResponseHeatmap />);
    fireEvent.click(screen.getByText('Employee × Day'));
    expect(vi.mocked(useLeadResponseHeatmap)).toHaveBeenLastCalledWith(
      expect.objectContaining({ viewMode: 'EMPLOYEE_DAY' }),
    );
  });

  it('clicking Team × Day updates the viewMode passed to the hook', () => {
    render(<LeadResponseHeatmap />);
    fireEvent.click(screen.getByText('Team × Day'));
    expect(vi.mocked(useLeadResponseHeatmap)).toHaveBeenLastCalledWith(
      expect.objectContaining({ viewMode: 'TEAM_DAY' }),
    );
  });

  // ── Subtitle ─────────────────────────────────────────────────────────────

  it('shows subtitle with total sample count and overall value', () => {
    render(<LeadResponseHeatmap />);
    expect(screen.getByText('120 leads · overall 14m')).toBeInTheDocument();
  });

  it('shows no subtitle while data is loading', () => {
    vi.mocked(useLeadResponseHeatmap).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    } as ReturnType<typeof useLeadResponseHeatmap>);
    render(<LeadResponseHeatmap />);
    expect(screen.queryByText(/leads · overall/)).not.toBeInTheDocument();
  });

  // ── Loading state ─────────────────────────────────────────────────────────

  it('shows animated skeleton while loading', () => {
    vi.mocked(useLeadResponseHeatmap).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    } as ReturnType<typeof useLeadResponseHeatmap>);
    const { container } = render(<LeadResponseHeatmap />);
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  // ── Empty / error state ───────────────────────────────────────────────────

  it('shows empty state when hook returns an error', () => {
    vi.mocked(useLeadResponseHeatmap).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('Network error'),
    } as ReturnType<typeof useLeadResponseHeatmap>);
    render(<LeadResponseHeatmap />);
    expect(screen.getByText('No response data yet')).toBeInTheDocument();
    expect(screen.getByText(/Data appears once leads/)).toBeInTheDocument();
  });

  it('shows empty state when data has no cells with sample data', () => {
    vi.mocked(useLeadResponseHeatmap).mockReturnValue({
      data: { ...MOCK_DATA, cells: [] as typeof MOCK_DATA.cells },
      isLoading: false,
      error: null,
    } as ReturnType<typeof useLeadResponseHeatmap>);
    render(<LeadResponseHeatmap />);
    expect(screen.getByText('No response data yet')).toBeInTheDocument();
  });

  it('does not show chart when in empty state', () => {
    vi.mocked(useLeadResponseHeatmap).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('fail'),
    } as ReturnType<typeof useLeadResponseHeatmap>);
    render(<LeadResponseHeatmap />);
    expect(screen.queryByTestId('echarts-heatmap')).not.toBeInTheDocument();
  });

  // ── Accessible colour legend ──────────────────────────────────────────────

  it('renders accessible legend with role=list', () => {
    render(<LeadResponseHeatmap />);
    expect(
      screen.getByRole('list', { name: 'Heatmap colour legend' }),
    ).toBeInTheDocument();
  });

  it('legend has exactly 5 severity items', () => {
    render(<LeadResponseHeatmap />);
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(5);
  });

  it('legend covers all severity levels', () => {
    render(<LeadResponseHeatmap />);
    expect(screen.getByText('Good')).toBeInTheDocument();
    expect(screen.getByText('Normal')).toBeInTheDocument();
    expect(screen.getByText('Warning')).toBeInTheDocument();
    expect(screen.getByText('Critical')).toBeInTheDocument();
    expect(screen.getByText('No data')).toBeInTheDocument();
  });

  // ── Chart renders ─────────────────────────────────────────────────────────

  it('renders ECharts component when data has cells', () => {
    render(<LeadResponseHeatmap />);
    expect(screen.getByTestId('echarts-heatmap')).toBeInTheDocument();
  });

  it('does not show loading skeleton when data is available', () => {
    const { container } = render(<LeadResponseHeatmap />);
    expect(container.querySelector('.animate-pulse')).not.toBeInTheDocument();
  });
});
