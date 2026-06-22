'use client';
import { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, Loader2 } from 'lucide-react';

interface Props {
  onAsk: (q: string) => void;
  suggestions?: string[];
  isProcessing?: boolean;
  placeholder?: string;
}

export default function AIAskBox({
  onAsk,
  suggestions = [],
  isProcessing = false,
  placeholder = 'Ask Speed anything… (⌘K)',
}: Props) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const handleSubmit = () => {
    if (!query.trim() || isProcessing) return;
    onAsk(query.trim());
    setQuery('');
  };

  return (
    <div className="mx-auto w-full max-w-3xl">
      {suggestions.length > 0 && (
        <div className="mb-3 flex flex-wrap justify-center gap-2">
          {suggestions.slice(0, 4).map((s, i) => (
            <button
              key={i}
              onClick={() => onAsk(s)}
              disabled={isProcessing}
              className="tag flex items-center gap-1.5 text-xs"
            >
              <Sparkles size={10} className="text-indigo-400" />
              {s}
            </button>
          ))}
        </div>
      )}

      <div className={`group relative ${isProcessing ? 'pointer-events-none opacity-60' : ''}`}>
        <div className="absolute -inset-0.5 rounded-[var(--radius-lg)] bg-gradient-to-r from-indigo-500 via-purple-500 to-amber-500 opacity-20 blur-sm transition-opacity duration-300 group-hover:opacity-30" />
        <div className="ask-input-glass relative flex items-center gap-2 p-1.5">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder={placeholder}
            disabled={isProcessing}
            className="flex-1 border-none bg-transparent px-3 py-2.5 text-sm text-[var(--foreground-primary)] outline-none placeholder:text-[var(--foreground-muted)]"
          />
          <button
            onClick={handleSubmit}
            disabled={!query.trim() || isProcessing}
            className="bg-premium-gradient rounded-[var(--radius-sm)] p-2.5 text-white transition-all hover:shadow-lg hover:shadow-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isProcessing ? <Loader2 size={16} className="processing-spin" /> : <Send size={16} />}
          </button>
        </div>
      </div>
    </div>
  );
}
