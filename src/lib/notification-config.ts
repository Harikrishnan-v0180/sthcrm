import { Users, ClipboardCheck, MapPin, Phone, MessageCircle, Mail, Sun, Clock, MailOpen, TrendingUp } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface NotificationTypeConfig {
  label: string;
  description: string;
  icon: LucideIcon;
  color: string;
  getEntityUrl: (entityId: string) => string;
}

export const NOTIFICATION_TYPE_CONFIG: Record<string, NotificationTypeConfig> = {
  lead_assigned: {
    label: 'Lead Assigned',
    description: 'When a lead is assigned to you',
    icon: Users,
    color: 'text-blue-600',
    getEntityUrl: (id) => `/leads/${id}`,
  },
  task_created: {
    label: 'Task Created',
    description: 'When a task is created for you',
    icon: ClipboardCheck,
    color: 'text-amber-600',
    getEntityUrl: (id) => `/tasks?highlight=${id}`,
  },
  visit_scheduled: {
    label: 'Visit Scheduled',
    description: 'When a site visit is scheduled for you',
    icon: MapPin,
    color: 'text-green-600',
    getEntityUrl: (id) => `/visits?highlight=${id}`,
  },
  visit_completed: {
    label: 'Visit Completed',
    description: 'When a site visit is completed',
    icon: MapPin,
    color: 'text-emerald-600',
    getEntityUrl: (id) => `/visits?highlight=${id}`,
  },
  inbound_call_matched: {
    label: 'Inbound Call Matched',
    description: 'When an inbound call is matched to a lead',
    icon: Phone,
    color: 'text-indigo-600',
    getEntityUrl: (id) => `/leads/${id}`,
  },
  call_completed: {
    label: 'Call Completed',
    description: 'When a call is completed with disposition',
    icon: Phone,
    color: 'text-violet-600',
    getEntityUrl: (id) => `/leads/${id}`,
  },
  whatsapp_received: {
    label: 'WhatsApp Message Received',
    description: 'When an inbound WhatsApp message is matched to a lead',
    icon: MessageCircle,
    color: 'text-green-600',
    getEntityUrl: (id) => `/leads/${id}`,
  },
  whatsapp_campaign_completed: {
    label: 'WhatsApp Campaign Completed',
    description: 'When a WhatsApp campaign finishes sending',
    icon: MessageCircle,
    color: 'text-emerald-600',
    getEntityUrl: (id) => `/leads/${id}`,
  },
  email_sent: {
    label: 'Email Sent',
    description: 'When an email is sent from the CRM',
    icon: Mail,
    color: 'text-blue-600',
    getEntityUrl: (id) => `/leads/${id}`,
  },
  email_opened: {
    label: 'Email Opened',
    description: 'When a customer opens an email you sent',
    icon: Mail,
    color: 'text-indigo-600',
    getEntityUrl: (id) => `/leads/${id}`,
  },
  morning_brief: {
    label: 'Morning Brief',
    description: 'Your daily morning summary',
    icon: Sun,
    color: 'text-amber-500',
    getEntityUrl: () => '/dashboard',
  },
  nudge_stale_lead: {
    label: 'Stale Lead',
    description: 'A lead has had no activity for 7 days',
    icon: Clock,
    color: 'text-red-500',
    getEntityUrl: (id) => `/leads/${id}`,
  },
  nudge_email_opened: {
    label: 'Email Opened',
    description: 'A lead opened your email — follow up now',
    icon: MailOpen,
    color: 'text-blue-500',
    getEntityUrl: (id) => `/leads/${id}`,
  },
  nudge_whatsapp_reply: {
    label: 'WhatsApp Reply',
    description: 'A lead replied on WhatsApp — respond promptly',
    icon: MessageCircle,
    color: 'text-green-500',
    getEntityUrl: (id) => `/leads/${id}`,
  },
  nudge_score_jump: {
    label: 'Score Jump',
    description: 'A lead score jumped significantly',
    icon: TrendingUp,
    color: 'text-emerald-500',
    getEntityUrl: (id) => `/leads/${id}`,
  },
  nudge_visit_no_followup: {
    label: 'Visit No Follow-up',
    description: 'A site visit completed without follow-up task',
    icon: MapPin,
    color: 'text-orange-500',
    getEntityUrl: (id) => `/leads/${id}`,
  },
};

export function getNotificationConfig(type: string): NotificationTypeConfig {
  return (
    NOTIFICATION_TYPE_CONFIG[type] ?? {
      label: type,
      description: '',
      icon: ClipboardCheck,
      color: 'text-neutral-600',
      getEntityUrl: () => '/notifications',
    }
  );
}
