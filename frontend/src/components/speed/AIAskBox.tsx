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
              className="flex items-center gap-1.5 rounded-[14px] bg-white px-3 py-1.5 text-xs font-medium text-[#86868b]"
              style={{ border: '1px solid rgba(0,0,0,0.04)' }}
            >
              <Sparkles size={10} className="text-[#5B5CEB]" />
              {s}
            </button>
          ))}
        </div>
      )}

      <div className={`relative ${isProcessing ? 'pointer-events-none opacity-60' : ''}`}>
        <div
          className="flex items-center gap-2 rounded-[14px] bg-white px-1.5 py-1.5 transition-all focus-within:shadow-sm"
          style={{ border: '1px solid rgba(0,0,0,0.06)' }}
        >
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
            className="flex-1 border-none bg-transparent px-3 py-2.5 text-sm text-[#1d1d1f] outline-none placeholder:text-[#a1a1a6]"
          />
          <button
            onClick={handleSubmit}
            disabled={!query.trim() || isProcessing}
            className="rounded-[10px] bg-[#5B5CEB] p-2.5 text-white transition-all hover:bg-[#4a4ad6] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isProcessing ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          </button>
        </div>
      </div>
    </div>
  );
}
