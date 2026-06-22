'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Loader2, Sparkles, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { cn, genId } from '@/lib/utils';
import { mentorApi } from '@/lib/api/client';
import type { MentorMessage, MentorToolCall } from '@/lib/api/types';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { MarkdownText } from '@/components/shared/markdown-text';
import { VoiceRecorder } from '@/components/mentor/voice-recorder';

interface DisplayMessage extends MentorMessage {
  id: string;
  toolCalls?: MentorToolCall[];
  streaming?: boolean;
  activeTool?: string;
}

const STARTER_PROMPTS = [
  'How many hot leads do I have right now?',
  "What's on my plate today?",
  'Show top performers this month by bookings',
  'Which leads are in negotiation stage?',
  'How many site visits are scheduled this week?',
];

interface MentorChatProps {
  /** Render variant: "panel" trims chrome for embedding in a sheet; "page" gives more padding. */
  variant?: 'panel' | 'page';
  /** Optional session id — when set, turns are persisted server-side to that session. */
  sessionId?: string;
  /** Initial messages to seed the thread (e.g. when loading an existing session). */
  initialMessages?: DisplayMessage[];
  /** Called after the first user message goes out when sessionId was missing — caller can auto-create. */
  onFirstSend?: () => void;
  /** Hidden scenario primer — prepended to every history payload so the LLM maintains role context. Never displayed in the UI. */
  scenarioPrimer?: string;
}

export function MentorChat({
  variant = 'panel',
  sessionId,
  initialMessages,
  onFirstSend,
  scenarioPrimer,
}: MentorChatProps) {
  const [messages, setMessages] = useState<DisplayMessage[]>(initialMessages ?? []);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<(() => void) | null>(null);

  // Re-seed when the session being viewed changes.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setMessages(initialMessages ?? []);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [sessionId, initialMessages]);

  // Typewriter buffering: tokens arrive in bursts; we reveal them at a steady cadence so
  // the answer "types itself" instead of jumping. The buffer adapts — if more tokens are
  // queued than we're revealing, the reveal speeds up to catch up before the stream ends.
  const typeBufferRef = useRef<string>('');
  const typeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamingMsgIdRef = useRef<string | null>(null);
  const doneSignalRef = useRef<{
    payload: { trace: MentorToolCall[]; model: string; turns: number };
  } | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages]);

  useEffect(
    () => () => {
      abortRef.current?.();
      if (typeTimerRef.current) clearInterval(typeTimerRef.current);
    },
    [],
  );

  function startTypewriter(msgId: string) {
    if (typeTimerRef.current) return;
    typeTimerRef.current = setInterval(() => {
      const buf = typeBufferRef.current;
      const done = doneSignalRef.current;

      if (buf.length === 0) {
        if (done) {
          // Buffer drained AND stream complete → finalize.
          finalizeStream(msgId, done.payload);
        }
        return;
      }

      // Reveal more characters per tick when the backlog is bigger so we never lag too far
      // behind the network. Base rate ~50 chars/sec; bursts catch up within ~1s.
      const burst = Math.max(2, Math.ceil(buf.length / 24));
      const chunk = buf.slice(0, burst);
      typeBufferRef.current = buf.slice(burst);
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, content: m.content + chunk } : m)),
      );
    }, 20);
  }

  function finalizeStream(
    msgId: string,
    payload: { trace: MentorToolCall[]; model: string; turns: number },
  ) {
    if (typeTimerRef.current) {
      clearInterval(typeTimerRef.current);
      typeTimerRef.current = null;
    }
    typeBufferRef.current = '';
    doneSignalRef.current = null;
    streamingMsgIdRef.current = null;
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              streaming: false,
              activeTool: undefined,
              toolCalls: payload.trace,
            }
          : m,
      ),
    );
    setIsStreaming(false);
    abortRef.current = null;
  }

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isStreaming) return;

    const baseHistory: MentorMessage[] = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));
    // Prepend hidden scenario primer so the LLM always has role context without showing it in the UI
    const history: MentorMessage[] = scenarioPrimer
      ? [{ role: 'user', content: scenarioPrimer }, ...baseHistory]
      : baseHistory;

    const userMsg: DisplayMessage = { id: genId(), role: 'user', content: trimmed };
    const assistantId = genId();
    const assistantMsg: DisplayMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      streaming: true,
    };
    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setInput('');
    setIsStreaming(true);

    typeBufferRef.current = '';
    doneSignalRef.current = null;
    streamingMsgIdRef.current = assistantId;

    const updateAssistant = (patch: (m: DisplayMessage) => Partial<DisplayMessage>) =>
      setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, ...patch(m) } : m)));

    if (onFirstSend && messages.length === 0) onFirstSend();

    abortRef.current = mentorApi.chatStream(
      { message: trimmed, history, sessionId },
      {
        onToken: (chunk) => {
          typeBufferRef.current += chunk;
          startTypewriter(assistantId);
        },
        onToolStart: (name) => updateAssistant(() => ({ activeTool: name })),
        onToolDone: () => updateAssistant(() => ({ activeTool: undefined })),
        onDone: (payload) => {
          // Signal completion; the typewriter tick finalizes once the buffer is drained.
          doneSignalRef.current = { payload };
          startTypewriter(assistantId);
          // If no tokens were ever buffered (e.g. empty reply), finalize immediately.
          if (typeBufferRef.current.length === 0) finalizeStream(assistantId, payload);
        },
        onError: (err) => {
          if (typeTimerRef.current) {
            clearInterval(typeTimerRef.current);
            typeTimerRef.current = null;
          }
          typeBufferRef.current = '';
          doneSignalRef.current = null;
          streamingMsgIdRef.current = null;
          const raw = err.message ?? '';
          const message =
            raw.includes('500') || raw.includes('503') || raw === ''
              ? 'Mentor is offline — ask your admin to set ANTHROPIC_API_KEY on the backend.'
              : raw.includes('401') || raw.includes('403')
                ? 'Session expired. Please refresh the page and try again.'
                : raw || 'Mentor is unavailable. Please try again.';
          toast.error(message);
          updateAssistant((m) => ({
            streaming: false,
            activeTool: undefined,
            content: m.content || `_${message}_`,
          }));
          setIsStreaming(false);
          abortRef.current = null;
        },
      },
    );
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  }

  const padded = variant === 'page' ? 'p-6' : 'p-4';

  return (
    <div className="flex h-full flex-col">
      {/* Messages */}
      <div ref={scrollRef} className={cn('flex-1 overflow-y-auto', padded)}>
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="bg-brand-yellow-100 text-brand-yellow-700 mb-4 flex size-12 items-center justify-center rounded-full">
              <Sparkles className="size-6" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900">Ask P2 Mentor</h3>
            <p className="mt-1 max-w-xs text-sm text-slate-600">
              I can answer questions across leads, pipeline, tasks, visits, channel partners and
              team performance — and create tasks or archive leads for you.
            </p>
            <div className="mt-6 grid w-full max-w-md gap-2">
              {STARTER_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => send(p)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-4">
            {messages.map((m) => (
              <MessageBubble key={m.id} message={m} />
            ))}
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-slate-200 bg-white p-3 sm:p-4">
        <div className="mx-auto flex max-w-3xl items-end gap-2">
          <VoiceRecorder
            disabled={isStreaming}
            onTranscription={(text) => setInput((cur) => (cur ? cur + ' ' + text : text))}
          />
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask anything about your CRM data, or tap the mic to dictate…"
            rows={1}
            className="min-h-[44px] flex-1 resize-none"
          />
          <Button
            onClick={() => send(input)}
            disabled={!input.trim() || isStreaming}
            size="icon"
            aria-label="Send message"
          >
            {isStreaming ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ArrowUp className="size-4" />
            )}
          </Button>
        </div>
        <p className="mx-auto mt-1.5 max-w-3xl text-[11px] text-slate-400">
          The mentor uses live CRM data. Press Enter to send · Shift+Enter for newline · Tap the mic
          to dictate.
        </p>
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: DisplayMessage }) {
  const isUser = message.role === 'user';
  const isEmptyStreaming = !isUser && message.streaming && !message.content;
  return (
    <div className={cn('flex', isUser ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed sm:max-w-[75%]',
          isUser ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-900',
        )}
      >
        {isUser ? (
          <div className="break-words whitespace-pre-wrap">{message.content}</div>
        ) : isEmptyStreaming ? (
          <div className="flex items-center gap-2 text-slate-500">
            <TypingDots />
            <span className="text-xs">
              {message.activeTool ? `Calling ${message.activeTool}…` : 'Thinking…'}
            </span>
          </div>
        ) : (
          <>
            <MarkdownText>{message.content}</MarkdownText>
            {message.streaming && (
              <span
                className="ml-0.5 inline-block h-4 w-[2px] translate-y-[2px] bg-slate-500"
                style={{ animation: 'mentor-caret 1s steps(2, end) infinite' }}
              />
            )}
          </>
        )}
        {!isUser && !message.streaming && message.toolCalls && message.toolCalls.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {message.toolCalls.map((t, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-slate-200"
                title={JSON.stringify(t.input)}
              >
                <Wrench className="size-2.5" />
                {t.name} · {t.summary}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1" aria-label="Mentor is typing">
      <span
        className="size-1.5 rounded-full bg-slate-500"
        style={{ animation: 'mentor-bounce 1.2s ease-in-out infinite', animationDelay: '0ms' }}
      />
      <span
        className="size-1.5 rounded-full bg-slate-500"
        style={{ animation: 'mentor-bounce 1.2s ease-in-out infinite', animationDelay: '180ms' }}
      />
      <span
        className="size-1.5 rounded-full bg-slate-500"
        style={{ animation: 'mentor-bounce 1.2s ease-in-out infinite', animationDelay: '360ms' }}
      />
    </span>
  );
}
