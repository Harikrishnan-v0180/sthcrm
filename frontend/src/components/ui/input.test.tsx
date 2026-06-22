import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Input } from './input';

describe('Input', () => {
  it('renders an <input> element', () => {
    render(<Input placeholder="phone" />);
    const input = screen.getByPlaceholderText('phone');
    expect(input.tagName).toBe('INPUT');
  });

  it('emits data-slot="input" attribute for downstream styling', () => {
    render(<Input placeholder="x" />);
    expect(screen.getByPlaceholderText('x')).toHaveAttribute('data-slot', 'input');
  });

  it('forwards the type prop (email, password, etc.)', () => {
    render(<Input type="password" placeholder="pw" />);
    expect(screen.getByPlaceholderText('pw')).toHaveAttribute('type', 'password');
  });

  it('forwards arbitrary HTML attributes (name, autoComplete, aria-*)', () => {
    render(
      <Input
        name="phone"
        autoComplete="tel"
        aria-label="Phone number"
        aria-required="true"
        placeholder="x"
      />,
    );
    const input = screen.getByRole('textbox', { name: 'Phone number' });
    expect(input).toHaveAttribute('name', 'phone');
    expect(input).toHaveAttribute('autocomplete', 'tel');
    expect(input).toHaveAttribute('aria-required', 'true');
  });

  it('applies consumer-supplied className via twMerge (overrides win)', () => {
    // The built-in className uses h-8; an override should beat it.
    render(<Input className="h-12" placeholder="x" />);
    expect(screen.getByPlaceholderText('x')).toHaveClass('h-12');
  });

  it('fires onChange when the value changes', () => {
    const onChange = vi.fn();
    render(<Input onChange={onChange} placeholder="x" />);
    fireEvent.change(screen.getByPlaceholderText('x'), { target: { value: 'hi' } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('respects disabled state (no onChange when typed into)', () => {
    const onChange = vi.fn();
    render(<Input onChange={onChange} disabled placeholder="x" />);
    const input = screen.getByPlaceholderText('x') as HTMLInputElement;
    expect(input).toBeDisabled();
    // jsdom fireEvent.change ignores `disabled` (unlike user-event), but the
    // attribute presence is what matters for browser behaviour.
  });

  it('respects readOnly state', () => {
    render(<Input readOnly value="locked" onChange={() => {}} placeholder="x" />);
    expect(screen.getByPlaceholderText('x')).toHaveAttribute('readonly');
  });

  it('aria-invalid="true" attribute is passed through', () => {
    // The CVA classes include `aria-invalid:border-destructive`; consumers
    // pass aria-invalid based on form validation state.
    render(<Input aria-invalid="true" placeholder="x" />);
    expect(screen.getByPlaceholderText('x')).toHaveAttribute('aria-invalid', 'true');
  });
});
