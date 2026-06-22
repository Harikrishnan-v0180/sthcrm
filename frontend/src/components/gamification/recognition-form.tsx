'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { gamificationApi } from '@/lib/api/client';
import { usersApi } from '@/lib/api/client';
import { extractErrorMessage } from '@/components/leads/lead-config';

export function RecognitionForm() {
  const queryClient = useQueryClient();
  const [executiveUserId, setExecutiveUserId] = useState('');
  const [message, setMessage] = useState('');

  const { data: usersData } = useQuery({
    queryKey: ['users-for-recognition'],
    queryFn: () => usersApi.list({ size: 100 }).then((res) => res.data),
  });

  const users = usersData?.content ?? [];

  const mutation = useMutation({
    mutationFn: () => gamificationApi.createRecognition({ executiveUserId, message }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recognition'] });
      setExecutiveUserId('');
      setMessage('');
      toast.success('Recognition posted!');
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error));
    },
  });

  const handleSubmit = () => {
    if (!executiveUserId || !message.trim()) {
      toast.error('Please select an executive and write a message');
      return;
    }
    mutation.mutate();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Recognize an Executive</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label>Executive</Label>
          <Select value={executiveUserId} onValueChange={(v) => setExecutiveUserId(v ?? '')}>
            <SelectTrigger>
              <SelectValue placeholder="Select executive" />
            </SelectTrigger>
            <SelectContent>
              {users.map((user) => (
                <SelectItem key={user.id} value={user.id}>
                  {user.fullName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>Message</Label>
          <Textarea
            placeholder="Describe what they did well..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={3}
          />
        </div>

        <Button
          onClick={handleSubmit}
          disabled={mutation.isPending || !executiveUserId || !message.trim()}
          className="w-full"
        >
          {mutation.isPending ? 'Posting...' : 'Post Recognition'}
        </Button>
      </CardContent>
    </Card>
  );
}
