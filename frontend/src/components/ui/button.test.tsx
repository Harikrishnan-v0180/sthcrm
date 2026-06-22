import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import { Button } from './button';

describe('Button', () => {
  it('renders children inside a button element', () => {
    render(<Button>Click me</Button>);
    const btn = screen.getByRole('button', { name: 'Click me' });
    expect(btn).toBeInTheDocument();
    expect(btn.tagName).toBe('BUTTON');
  });

  it('emits a data-slot="button" attribute for child-selector styles', () => {
    // The CVA variants reference \`in-data-[slot=button-group]\` and the
    // base classes attach to \`data-slot="button"\`. Removing this attribute
    // would silently break button-group styling across the app.
    render(<Button>x</Button>);
    expect(screen.getByRole('button')).toHaveAttribute('data-slot', 'button');
  });

  it('applies default variant classes when no variant prop is passed', () => {
    render(<Button>default</Button>);
    expect(screen.getByRole('button')).toHaveClass('bg-primary', 'text-primary-foreground');
  });

  it('applies destructive variant classes when variant="destructive"', () => {
    render(<Button variant="destructive">delete</Button>);
    const btn = screen.getByRole('button');
    expect(btn).toHaveClass('bg-destructive/10', 'text-destructive');
    // Default variant classes must NOT also be applied
    expect(btn).not.toHaveClass('bg-primary');
  });

  it('applies outline variant + sm size in combination', () => {
    render(
      <Button variant="outline" size="sm">
        compact
      </Button>,
    );
    const btn = screen.getByRole('button');
    expect(btn).toHaveClass('border-border', 'bg-background/50'); // outline variant
    expect(btn).toHaveClass('h-8'); // sm size — distinguishes from default (h-9)
  });

  it('merges custom className through twMerge (consumer overrides win)', () => {
    // The component composes classes via cn() → twMerge. Consumer-supplied
    // padding should beat the built-in default padding for the size.
    render(<Button className="px-10">override</Button>);
    expect(screen.getByRole('button')).toHaveClass('px-10');
  });

  it('fires onClick when clicked', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>click</Button>);
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('does not fire onClick when disabled', () => {
    const onClick = vi.fn();
    render(
      <Button onClick={onClick} disabled>
        nope
      </Button>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('forwards arbitrary HTML attributes (e.g. aria-label, type, name)', () => {
    render(
      <Button type="submit" aria-label="Submit form" name="primary-action">
        →
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'Submit form' });
    expect(btn).toHaveAttribute('type', 'submit');
    expect(btn).toHaveAttribute('name', 'primary-action');
  });
});
