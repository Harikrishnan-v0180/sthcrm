'use client';

import { useState } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { BuilderCustomiseRequest, BuilderRecommendation } from '@/lib/api/types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recommendation: BuilderRecommendation | null;
  onSave: (data: BuilderCustomiseRequest) => void;
  isSaving: boolean;
}

export function CustomizeSessionDrawer({ open, onOpenChange, recommendation, onSave, isSaving }: Props) {
  const [difficulty, setDifficulty] = useState<string>(recommendation?.difficulty ?? 'INTERMEDIATE');
  const [targetScore, setTargetScore] = useState<number>(recommendation?.targetScore ?? 75);
  const [durationSeconds, setDurationSeconds] = useState<number>(recommendation?.durationSeconds ?? 600);
  const [startMode, setStartMode] = useState<string>(recommendation?.conversationStartMode ?? 'AI_STARTS');

  const handleSave = () => {
    onSave({
      difficulty: difficulty as BuilderCustomiseRequest['difficulty'],
      targetScore,
      durationSeconds,
      conversationStartMode: startMode as BuilderCustomiseRequest['conversationStartMode'],
    });
  };

  const durationMin = Math.round(durationSeconds / 60);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex flex-col gap-0 overflow-y-auto p-0">
        <SheetHeader className="border-b border-neutral-100 px-5 py-4">
          <SheetTitle className="text-sm font-semibold text-neutral-800">Customize Session</SheetTitle>
          <p className="text-xs text-neutral-400">Adjust session parameters within recommended bounds</p>
        </SheetHeader>

        <div className="flex flex-col gap-6 px-5 py-6">
          {/* Difficulty */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-neutral-700">Difficulty</Label>
            <Select value={difficulty} onValueChange={(v) => setDifficulty(v ?? difficulty)}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="BEGINNER">Beginner</SelectItem>
                <SelectItem value="INTERMEDIATE">Intermediate</SelectItem>
                <SelectItem value="ADVANCED">Advanced</SelectItem>
                <SelectItem value="EXPERT">Expert</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Target Score */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold text-neutral-700">Target Score</Label>
              <span className="text-sm font-bold text-violet-600">{targetScore}/100</span>
            </div>
            <input
              type="range"
              min={50}
              max={95}
              step={5}
              value={targetScore}
              onChange={(e) => setTargetScore(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-full bg-neutral-100 accent-violet-600"
            />
            <div className="flex justify-between text-[10px] text-neutral-400">
              <span>50</span>
              <span>95</span>
            </div>
          </div>

          {/* Duration */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold text-neutral-700">Duration</Label>
              <span className="text-sm font-bold text-violet-600">{durationMin} min</span>
            </div>
            <input
              type="range"
              min={300}
              max={1800}
              step={60}
              value={durationSeconds}
              onChange={(e) => setDurationSeconds(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-full bg-neutral-100 accent-violet-600"
            />
            <div className="flex justify-between text-[10px] text-neutral-400">
              <span>5 min</span>
              <span>30 min</span>
            </div>
          </div>

          {/* Conversation Start Mode */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-neutral-700">Who Starts?</Label>
            <Select value={startMode} onValueChange={(v) => setStartMode(v ?? startMode)}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="AI_STARTS">AI Starts First</SelectItem>
                <SelectItem value="USER_STARTS">I Start First</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <SheetFooter className="border-t border-neutral-100 px-5 py-4">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} className="flex-1">
            Cancel
          </Button>
          <Button size="sm" onClick={handleSave} disabled={isSaving} className="flex-1 bg-violet-600 text-white hover:bg-violet-700">
            {isSaving ? 'Saving…' : 'Save Changes'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
