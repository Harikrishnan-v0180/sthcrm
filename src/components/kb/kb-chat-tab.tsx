'use client';

import { useState, useRef, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Send, Loader2, ThumbsUp, ThumbsDown, FileText, BookOpen } from 'lucide-react';
import { knowledgeBaseApi } from '@/lib/api/client';
import type { KbQueryResponse, KbSourceReference } from '@/lib/api/types';
import { extractErrorMessage } from '@/components/leads/lead-config';
import { Button } from '@/components/ui/button';
import { MarkdownText } from '@/components/shared/markdown-text';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: KbSourceReference[];
  queryLogId?: string;
  responseTimeMs?: number;
  feedback?: 'helpful' | 'not_helpful' | null;
}

interface KbChatTabProps {
  projectId: string;
}

export function KbChatTab({ projectId }: KbChatTabProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const queryMutation = useMutation({
    mutationFn: (query: string) =>
      knowledgeBaseApi.query({ projectId, query }).then((res) => res.data),
    onSuccess: (data: KbQueryResponse) => {
      setMessages((prev) => [
        ...prev,
        {
          id: data.queryLogId,
          role: 'assistant',
          content: data.answer,
          sources: data.sources,
          queryLogId: data.queryLogId,
          responseTimeMs: data.responseTimeMs,
          feedback: null,
        },
      ]);
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
      setMessages((prev) => [
        ...prev,
        {
          id: `error-${Date.now()}`,
          role: 'assistant',
          content: 'Sorry, something went wrong. Please try again.',
        },
      ]);
    },
  });

  const feedbackMutation = useMutation({
    mutationFn: ({
      queryLogId,
      feedback,
    }: {
      queryLogId: string;
      feedback: 'helpful' | 'not_helpful';
    }) => knowledgeBaseApi.submitFeedback(queryLogId, { feedback }),
  });

  function handleSend() {
    const trimmed = input.trim();
    if (!trimmed || queryMutation.isPending) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    queryMutation.mutate(trimmed);
  }

  function handleFeedback(queryLogId: string, feedback: 'helpful' | 'not_helpful') {
    feedbackMutation.mutate({ queryLogId, feedback });
    setMessages((prev) =>
      prev.map((m) => (m.queryLogId === queryLogId ? { ...m, feedback } : m)),
    );
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <div className="flex h-[600px] flex-col rounded-lg border border-neutral-200 bg-white">
      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <BookOpen className="mb-3 size-10 text-neutral-300" />
            <p className="text-sm font-medium text-neutral-600">Ask about the project</p>
            <p className="mt-1 max-w-sm text-xs text-neutral-400">
              Query the knowledge base to get answers from uploaded documents like brochures,
              pricing sheets, and FAQs.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-lg px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-brand-red-600 text-white'
                      : 'border border-neutral-200 bg-neutral-50 text-neutral-900'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
                  ) : (
                    <MarkdownText className="text-sm">{msg.content}</MarkdownText>
                  )}

                  {/* Sources */}
                  {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-3 space-y-1.5 border-t border-neutral-200 pt-2">
                      <p className="text-xs font-medium text-neutral-500">Sources:</p>
                      {msg.sources.map((src, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-2 rounded bg-white p-2 text-xs"
                        >
                          <FileText className="mt-0.5 size-3.5 shrink-0 text-neutral-400" />
                          <div className="min-w-0">
                            <span className="font-medium text-neutral-700">
                              {src.documentName}
                            </span>
                            {src.pageNumber && (
                              <span className="ml-1 text-neutral-400">p.{src.pageNumber}</span>
                            )}
                            <p className="mt-0.5 line-clamp-2 text-neutral-500">
                              {src.snippetText}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Feedback + response time */}
                  {msg.queryLogId && (
                    <div className="mt-2 flex items-center gap-2 border-t border-neutral-200 pt-2">
                      <button
                        onClick={() => handleFeedback(msg.queryLogId!, 'helpful')}
                        className={`rounded p-1 transition-colors ${
                          msg.feedback === 'helpful'
                            ? 'bg-green-100 text-green-600'
                            : 'text-neutral-400 hover:text-green-600'
                        }`}
                        title="Helpful"
                      >
                        <ThumbsUp className="size-3.5" />
                      </button>
                      <button
                        onClick={() => handleFeedback(msg.queryLogId!, 'not_helpful')}
                        className={`rounded p-1 transition-colors ${
                          msg.feedback === 'not_helpful'
                            ? 'bg-red-100 text-red-600'
                            : 'text-neutral-400 hover:text-red-600'
                        }`}
                        title="Not helpful"
                      >
                        <ThumbsDown className="size-3.5" />
                      </button>
                      {msg.responseTimeMs !== undefined && (
                        <span className="ml-auto text-[10px] text-neutral-400">
                          {msg.responseTimeMs}ms
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {queryMutation.isPending && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3">
                  <Loader2 className="size-4 animate-spin text-neutral-400" />
                  <span className="text-sm text-neutral-500">Searching documents...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input area */}
      <div className="border-t border-neutral-200 p-3">
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question about the project..."
            rows={1}
            className="flex-1 resize-none rounded-md border border-neutral-300 px-3 py-2 text-sm placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
          />
          <Button
            size="sm"
            onClick={handleSend}
            disabled={!input.trim() || queryMutation.isPending}
          >
            {queryMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Send className="size-4" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
