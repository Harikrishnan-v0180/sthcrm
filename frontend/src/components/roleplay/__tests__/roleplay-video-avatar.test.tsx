import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { RolePlayVideoAvatar } from '../avatar/role-play-video-avatar';

const mockUseReducedMotion = vi.fn(() => false);

vi.mock('framer-motion', () => ({
  useReducedMotion: () => mockUseReducedMotion(),
}));

function setupVideoMocks() {
  const mockPlay = vi.fn().mockResolvedValue(undefined);
  const mockPause = vi.fn();
  Object.defineProperty(HTMLVideoElement.prototype, 'play', {
    configurable: true,
    value: mockPlay,
  });
  Object.defineProperty(HTMLVideoElement.prototype, 'pause', {
    configurable: true,
    value: mockPause,
  });
  return { mockPlay, mockPause };
}

describe('RolePlayVideoAvatar', () => {
  let mockPlay: ReturnType<typeof vi.fn>;
  let mockPause: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    ({ mockPlay, mockPause } = setupVideoMocks());
    mockUseReducedMotion.mockReturnValue(false);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders transparent webm as first source', () => {
    render(<RolePlayVideoAvatar phase="CREATED" characterName="Hari" />);
    const sources = document.querySelectorAll('source');
    expect(sources[0]).toHaveAttribute('src', '/avatars/male/hari-transparent.webm');
    expect(sources[0]).toHaveAttribute('type', 'video/webm');
  });

  it('renders mp4 as second fallback source', () => {
    render(<RolePlayVideoAvatar phase="CREATED" characterName="Hari" />);
    const sources = document.querySelectorAll('source');
    expect(sources[1]).toHaveAttribute('src', '/avatars/male/hari-speaking.mp4');
    expect(sources[1]).toHaveAttribute('type', 'video/mp4');
  });

  it('video is muted so original audio never plays', () => {
    render(<RolePlayVideoAvatar phase="CREATED" characterName="Hari" />);
    const video = document.querySelector('video') as HTMLVideoElement;
    // Check the DOM property — JSDOM reflects React's muted prop as a property,
    // not always as an HTML attribute, so use .muted directly.
    expect(video?.muted).toBe(true);
  });

  it('video has playsInline attribute', () => {
    render(<RolePlayVideoAvatar phase="CREATED" characterName="Hari" />);
    expect(document.querySelector('video')).toHaveAttribute('playsinline');
  });

  it('video uses object-contain and object-bottom for full-body display', () => {
    render(<RolePlayVideoAvatar phase="CREATED" characterName="Hari" />);
    const video = document.querySelector('video');
    expect(video?.className).toContain('object-contain');
    expect(video?.className).toContain('object-bottom');
  });

  it('plays video when phase is AI_SPEAKING after video loads', async () => {
    const { container } = render(
      <RolePlayVideoAvatar phase="AI_SPEAKING" characterName="Hari" />,
    );
    const video = container.querySelector('video')!;
    await act(async () => {
      video.dispatchEvent(new Event('loadeddata'));
    });
    expect(mockPlay).toHaveBeenCalled();
  });

  it('plays video when phase is AI_AUDIO_LOADING after video loads', async () => {
    const { container } = render(
      <RolePlayVideoAvatar phase="AI_AUDIO_LOADING" characterName="Hari" />,
    );
    const video = container.querySelector('video')!;
    await act(async () => {
      video.dispatchEvent(new Event('loadeddata'));
    });
    expect(mockPlay).toHaveBeenCalled();
  });

  it('does not play video when LISTENING', async () => {
    const { container } = render(
      <RolePlayVideoAvatar phase="LISTENING" characterName="Hari" />,
    );
    const video = container.querySelector('video')!;
    await act(async () => { video.dispatchEvent(new Event('loadeddata')); });
    expect(mockPlay).not.toHaveBeenCalled();
  });

  it('does not play video when employee is speaking — AI animation never fires', async () => {
    const { container } = render(
      <RolePlayVideoAvatar phase="EMPLOYEE_SPEAKING" characterName="Hari" />,
    );
    const video = container.querySelector('video')!;
    await act(async () => { video.dispatchEvent(new Event('loadeddata')); });
    expect(mockPlay).not.toHaveBeenCalled();
  });

  it('does not play when AI_GENERATING', async () => {
    const { container } = render(
      <RolePlayVideoAvatar phase="AI_GENERATING" characterName="Hari" />,
    );
    const video = container.querySelector('video')!;
    await act(async () => { video.dispatchEvent(new Event('loadeddata')); });
    expect(mockPlay).not.toHaveBeenCalled();
  });

  it('pauses video when phase transitions from AI_SPEAKING to LISTENING', async () => {
    const { container, rerender } = render(
      <RolePlayVideoAvatar phase="AI_SPEAKING" characterName="Hari" />,
    );
    const video = container.querySelector('video')!;
    await act(async () => { video.dispatchEvent(new Event('loadeddata')); });
    await act(async () => {
      rerender(<RolePlayVideoAvatar phase="LISTENING" characterName="Hari" />);
    });
    expect(mockPause).toHaveBeenCalled();
  });

  it('pauses video on PAUSED phase', async () => {
    const { container, rerender } = render(
      <RolePlayVideoAvatar phase="AI_SPEAKING" characterName="Hari" />,
    );
    const video = container.querySelector('video')!;
    await act(async () => { video.dispatchEvent(new Event('loadeddata')); });
    await act(async () => {
      rerender(<RolePlayVideoAvatar phase="PAUSED" characterName="Hari" />);
    });
    expect(mockPause).toHaveBeenCalled();
  });

  it('pauses video on COMPLETED phase (complete session stops video)', async () => {
    const { container, rerender } = render(
      <RolePlayVideoAvatar phase="AI_SPEAKING" characterName="Hari" />,
    );
    const video = container.querySelector('video')!;
    await act(async () => { video.dispatchEvent(new Event('loadeddata')); });
    await act(async () => {
      rerender(<RolePlayVideoAvatar phase="COMPLETED" characterName="Hari" />);
    });
    expect(mockPause).toHaveBeenCalled();
  });

  it('stops video on unmount', async () => {
    const { container, unmount } = render(
      <RolePlayVideoAvatar phase="AI_SPEAKING" characterName="Hari" />,
    );
    const video = container.querySelector('video')!;
    await act(async () => { video.dispatchEvent(new Event('loadeddata')); });
    unmount();
    expect(mockPause).toHaveBeenCalled();
  });

  it('shows static poster image when reduced motion is preferred', () => {
    mockUseReducedMotion.mockReturnValue(true);
    render(<RolePlayVideoAvatar phase="AI_SPEAKING" characterName="Hari" />);
    expect(document.querySelector('video')).toBeNull();
    const img = screen.getByAltText('Hari AI customer');
    expect(img).toHaveAttribute('src', '/avatars/male/hari-poster.jpg');
  });

  it('does not call play when reduced motion is preferred', () => {
    mockUseReducedMotion.mockReturnValue(true);
    render(<RolePlayVideoAvatar phase="AI_SPEAKING" characterName="Hari" />);
    expect(mockPlay).not.toHaveBeenCalled();
  });

  it('shows error fallback with poster when all video sources fail', async () => {
    const { container } = render(
      <RolePlayVideoAvatar phase="AI_SPEAKING" characterName="Hari" />,
    );
    const video = container.querySelector('video')!;
    await act(async () => { video.dispatchEvent(new Event('error')); });
    const imgs = container.querySelectorAll('img');
    expect(imgs.length).toBeGreaterThan(0);
  });

  it('shows animation-unavailable banner after video error — session must not terminate', async () => {
    const { container } = render(
      <RolePlayVideoAvatar phase="AI_SPEAKING" characterName="Hari" />,
    );
    const video = container.querySelector('video')!;
    await act(async () => { video.dispatchEvent(new Event('error')); });
    expect(screen.getByText(/Animation unavailable/)).toBeInTheDocument();
  });
});
