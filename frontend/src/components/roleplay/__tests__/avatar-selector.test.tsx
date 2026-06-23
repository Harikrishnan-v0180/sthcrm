import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  AvatarSelector,
  MALE_AVATAR_ASSET_KEY,
  MALE_AVATAR_DISPLAY_NAME,
} from '../avatar-selector';

describe('AvatarSelector', () => {
  it('renders male and female options', () => {
    render(<AvatarSelector value="MALE" onChange={vi.fn()} />);
    expect(screen.getByText('Male AI Customer')).toBeInTheDocument();
    expect(screen.getByText('Female AI Customer')).toBeInTheDocument();
  });

  it('shows poster image for Hari male character (not just emoji)', () => {
    render(<AvatarSelector value="MALE" onChange={vi.fn()} />);
    const img = screen.getByAltText('Male AI Customer');
    expect(img).toHaveAttribute('src', '/avatars/male/hari-poster.jpg');
  });

  it('male poster image uses object-contain for full-body preview', () => {
    render(<AvatarSelector value="MALE" onChange={vi.fn()} />);
    const img = screen.getByAltText('Male AI Customer');
    expect(img.className).toContain('object-contain');
  });

  it('shows Hari display name in male option voice label', () => {
    render(<AvatarSelector value="MALE" onChange={vi.fn()} />);
    expect(screen.getByText(/Hari/)).toBeInTheDocument();
  });

  it('calls onChange with MALE when male option clicked', () => {
    const onChange = vi.fn();
    render(<AvatarSelector value="FEMALE" onChange={onChange} />);
    fireEvent.click(screen.getByText('Male AI Customer').closest('button')!);
    expect(onChange).toHaveBeenCalledWith('MALE');
  });

  it('calls onChange with FEMALE when female option clicked', () => {
    const onChange = vi.fn();
    render(<AvatarSelector value="MALE" onChange={onChange} />);
    fireEvent.click(screen.getByText('Female AI Customer').closest('button')!);
    expect(onChange).toHaveBeenCalledWith('FEMALE');
  });

  it('exports correct male avatar asset key', () => {
    expect(MALE_AVATAR_ASSET_KEY).toBe('male-hari-v1');
  });

  it('exports correct male avatar display name', () => {
    expect(MALE_AVATAR_DISPLAY_NAME).toBe('Hari');
  });
});
