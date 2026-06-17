'use client';

import { Award } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import type { RecognitionPostResponse } from '@/lib/api/types';

interface RecognitionFeedProps {
  posts: RecognitionPostResponse[];
}

export function RecognitionFeed({ posts }: RecognitionFeedProps) {
  if (posts.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-16 text-neutral-500">
        <Award className="size-10 text-neutral-300" />
        <p className="text-sm">No recognitions yet</p>
        <p className="text-xs">Managers can recognize outstanding performance</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {posts.map((post) => (
        <Card key={post.id}>
          <CardContent className="flex gap-3 p-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-yellow-50 text-yellow-600">
              <Award className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-neutral-900">
                <span className="font-semibold">{post.postedByName}</span> recognized{' '}
                <span className="font-semibold">{post.executiveName}</span>
              </p>
              <p className="mt-1 text-sm text-neutral-700">{post.message}</p>
              <p className="mt-2 text-xs text-neutral-500">
                {new Date(post.createdAt).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
