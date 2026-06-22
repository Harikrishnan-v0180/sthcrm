import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Badge } from './badge';

describe('Badge', () => {
  it('renders as a <span> by default', () => {
    render(<Badge>Hot</Badge>);
    const el = screen.getByText('Hot');
    expect(el.tagName).toBe('SPAN');
  });

  it('renders children verbatim', () => {
    render(<Badge>Site Visit Scheduled</Badge>);
    expect(screen.getByText('Site Visit Scheduled')).toBeInTheDocument();
  });

  it('applies the default variant classes when no variant is set', () => {
    render(<Badge>x</Badge>);
    const el = screen.getByText('x');
    expect(el).toHaveClass('bg-primary', 'text-primary-foreground');
  });

  it('applies secondary variant classes when variant="secondary"', () => {
    render(<Badge variant="secondary">x</Badge>);
    const el = screen.getByText('x');
    expect(el).toHaveClass('bg-secondary/50', 'text-secondary-foreground');
    expect(el).not.toHaveClass('bg-primary');
  });

  it('applies destructive variant when variant="destructive"', () => {
    render(<Badge variant="destructive">Lost</Badge>);
    const el = screen.getByText('Lost');
    expect(el).toHaveClass('bg-destructive/20', 'text-destructive');
  });

  it('applies outline variant when variant="outline"', () => {
    render(<Badge variant="outline">Draft</Badge>);
    const el = screen.getByText('Draft');
    expect(el).toHaveClass('border-border', 'text-foreground');
  });

  it('applies link variant with underline-offset class', () => {
    render(<Badge variant="link">→</Badge>);
    expect(screen.getByText('→')).toHaveClass('text-primary', 'underline-offset-4');
  });

  it('merges consumer-supplied className through cn() (override wins)', () => {
    render(
      <Badge className="text-base">
        big
      </Badge>,
    );
    expect(screen.getByText('big')).toHaveClass('text-base');
  });

  it('forwards aria attributes for screen readers', () => {
    render(
      <Badge aria-label="Hot lead temperature">🔥</Badge>,
    );
    expect(screen.getByLabelText('Hot lead temperature')).toBeInTheDocument();
  });
});
