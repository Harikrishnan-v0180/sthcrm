import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CoachMessage } from '../coach/coach-message';
import type { DebriefTurnItem } from '@/lib/api/types';

function makeTurn(overrides: Partial<DebriefTurnItem>): DebriefTurnItem {
  return {
    id: 'turn-1',
    speaker: 'COACH',
    text: 'Hello, this is your coach.',
    sequenceNumber: 1,
    createdAt: new Date('2024-01-15T10:30:00Z').toISOString(),
    coachIntent: null,
    turnType: 'COACH_OPENING',
    requestedCategory: null,
    relatedRoleplayTurnId: null,
    ...overrides,
  };
}

describe('CoachMessage — intent badge', () => {
  it('shows Reflection badge for REFLECTION_QUESTION intent', () => {
    render(
      <CoachMessage
        turn={makeTurn({ coachIntent: 'REFLECTION_QUESTION' })}
      />,
    );
    expect(screen.getByText('Reflection')).toBeInTheDocument();
  });

  it('shows Analysis badge for MISTAKE_EXPLANATION intent', () => {
    render(
      <CoachMessage
        turn={makeTurn({ coachIntent: 'MISTAKE_EXPLANATION' })}
      />,
    );
    expect(screen.getByText('Analysis')).toBeInTheDocument();
  });

  it('shows Score Review badge for SCORE_EXPLANATION intent', () => {
    render(
      <CoachMessage
        turn={makeTurn({ coachIntent: 'SCORE_EXPLANATION' })}
      />,
    );
    expect(screen.getByText('Score Review')).toBeInTheDocument();
  });

  it('shows Guidance badge for COACHING_GUIDANCE intent', () => {
    render(
      <CoachMessage
        turn={makeTurn({ coachIntent: 'COACHING_GUIDANCE' })}
      />,
    );
    expect(screen.getByText('Guidance')).toBeInTheDocument();
  });

  it('shows Retry Prep badge for RETRY_PROMPT intent', () => {
    render(
      <CoachMessage
        turn={makeTurn({ coachIntent: 'RETRY_PROMPT' })}
      />,
    );
    expect(screen.getByText('Retry Prep')).toBeInTheDocument();
  });

  it('shows Feedback badge for RETRY_FEEDBACK intent', () => {
    render(
      <CoachMessage
        turn={makeTurn({ coachIntent: 'RETRY_FEEDBACK' })}
      />,
    );
    expect(screen.getByText('Feedback')).toBeInTheDocument();
  });

  it('shows Summary badge for IMPROVEMENT_SUMMARY intent', () => {
    render(
      <CoachMessage
        turn={makeTurn({ coachIntent: 'IMPROVEMENT_SUMMARY' })}
      />,
    );
    expect(screen.getByText('Summary')).toBeInTheDocument();
  });

  it('shows Next Steps badge for NEXT_TRAINING_RECOMMENDATION intent', () => {
    render(
      <CoachMessage
        turn={makeTurn({ coachIntent: 'NEXT_TRAINING_RECOMMENDATION' })}
      />,
    );
    expect(screen.getByText('Next Steps')).toBeInTheDocument();
  });

  it('does not show badge when coachIntent is null', () => {
    const { container } = render(
      <CoachMessage
        turn={makeTurn({ coachIntent: null })}
      />,
    );
    // None of the known badge labels should be present
    expect(container.querySelector('.rounded-full.px-2')).toBeNull();
  });

  it('does not show badge for unknown intent value', () => {
    const { container } = render(
      <CoachMessage
        turn={makeTurn({ coachIntent: 'UNKNOWN_INTENT' })}
      />,
    );
    expect(container.querySelector('.rounded-full.px-2')).toBeNull();
  });

  it('does not show badge on employee messages regardless of coachIntent', () => {
    render(
      <CoachMessage
        turn={makeTurn({
          speaker: 'EMPLOYEE',
          coachIntent: 'REFLECTION_QUESTION',
          text: 'I was nervous.',
        })}
      />,
    );
    expect(screen.queryByText('Reflection')).not.toBeInTheDocument();
  });
});

describe('CoachMessage — message content', () => {
  it('renders the turn text', () => {
    render(
      <CoachMessage
        turn={makeTurn({ text: 'What could you have done differently?' })}
      />,
    );
    expect(
      screen.getByText('What could you have done differently?'),
    ).toBeInTheDocument();
  });

  it('shows "AI Coach" label for COACH speaker', () => {
    render(<CoachMessage turn={makeTurn({ speaker: 'COACH' })} />);
    expect(screen.getByText('AI Coach')).toBeInTheDocument();
  });

  it('shows "You" label for EMPLOYEE speaker', () => {
    render(
      <CoachMessage turn={makeTurn({ speaker: 'EMPLOYEE', text: 'I see.' })} />,
    );
    expect(screen.getByText('You')).toBeInTheDocument();
  });
});

describe('CoachMessage — replay button', () => {
  it('shows replay button for COACH message when onReplay is provided', () => {
    render(
      <CoachMessage
        turn={makeTurn({ speaker: 'COACH' })}
        onReplay={vi.fn()}
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Replay coach message' }),
    ).toBeInTheDocument();
  });

  it('calls onReplay with the turn text when clicked', () => {
    const onReplay = vi.fn();
    const text = 'Great effort, keep going!';
    render(
      <CoachMessage
        turn={makeTurn({ speaker: 'COACH', text })}
        onReplay={onReplay}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Replay coach message' }));
    expect(onReplay).toHaveBeenCalledWith(text);
  });

  it('does not show replay button when onReplay is not provided', () => {
    render(<CoachMessage turn={makeTurn({ speaker: 'COACH' })} />);
    expect(
      screen.queryByRole('button', { name: 'Replay coach message' }),
    ).not.toBeInTheDocument();
  });

  it('does not show replay button for EMPLOYEE messages', () => {
    render(
      <CoachMessage
        turn={makeTurn({ speaker: 'EMPLOYEE', text: 'I see.' })}
        onReplay={vi.fn()}
      />,
    );
    expect(
      screen.queryByRole('button', { name: 'Replay coach message' }),
    ).not.toBeInTheDocument();
  });
});
