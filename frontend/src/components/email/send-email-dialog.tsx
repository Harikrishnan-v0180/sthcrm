'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { emailApi } from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export function SendEmailDialog({
  open,
  onOpenChange,
  leadId,
  leadEmail,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leadId: string;
  leadEmail: string;
}) {
  const queryClient = useQueryClient();
  const [toEmail, setToEmail] = useState(leadEmail);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const mutation = useMutation({
    mutationFn: () => {
      if (!toEmail.trim()) throw new Error('Email address is required');
      if (!subject.trim()) throw new Error('Subject is required');
      if (!body.trim()) throw new Error('Body is required');
      return emailApi.send({
        leadId,
        toEmail: toEmail.trim(),
        subject: subject.trim(),
        htmlBody: body.trim(),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lead-emails'] });
      queryClient.invalidateQueries({ queryKey: ['lead-timeline'] });
      toast.success('Email sent');
      onOpenChange(false);
      setSubject('');
      setBody('');
    },
    onError: () => {
      toast.error('Failed to send email');
    },
  });

  // Reset to field when dialog opens with new lead email
  const handleOpenChange = (isOpen: boolean) => {
    if (isOpen) {
      setToEmail(leadEmail);
    }
    onOpenChange(isOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="w-full sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Send Email</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label>To</Label>
            <Input
              type="email"
              value={toEmail}
              onChange={(e) => setToEmail(e.target.value)}
              placeholder="recipient@example.com"
            />
          </div>
          <div className="space-y-2">
            <Label>Subject</Label>
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Email subject..."
            />
          </div>
          <div className="space-y-2">
            <Label>Body</Label>
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your email content..."
              rows={6}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => mutation.mutate()}
            disabled={!toEmail.trim() || !subject.trim() || !body.trim() || mutation.isPending}
          >
            {mutation.isPending ? 'Sending...' : 'Send Email'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
