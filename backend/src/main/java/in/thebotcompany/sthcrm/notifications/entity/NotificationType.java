package in.thebotcompany.sthcrm.notifications.entity;

public final class NotificationType {

  public static final String LEAD_ASSIGNED = "lead_assigned";
  public static final String TASK_CREATED = "task_created";
  public static final String VISIT_SCHEDULED = "visit_scheduled";
  public static final String VISIT_COMPLETED = "visit_completed";
  public static final String INBOUND_CALL_MATCHED = "inbound_call_matched";
  public static final String CALL_COMPLETED = "call_completed";
  public static final String WHATSAPP_RECEIVED = "whatsapp_received";
  public static final String WHATSAPP_CAMPAIGN_COMPLETED = "whatsapp_campaign_completed";
  public static final String EMAIL_SENT = "email_sent";
  public static final String EMAIL_OPENED = "email_opened";

  // Morning Brief + Smart Nudges (M18)
  public static final String MORNING_BRIEF = "morning_brief";
  public static final String NUDGE_STALE_LEAD = "nudge_stale_lead";
  public static final String NUDGE_EMAIL_OPENED = "nudge_email_opened";
  public static final String NUDGE_WHATSAPP_REPLY = "nudge_whatsapp_reply";
  public static final String NUDGE_SCORE_JUMP = "nudge_score_jump";
  public static final String NUDGE_VISIT_NO_FOLLOWUP = "nudge_visit_no_followup";

  // Gamification (M20)
  public static final String ACHIEVEMENT_UNLOCKED = "achievement_unlocked";
  public static final String STREAK_MILESTONE = "streak_milestone";
  public static final String RECOGNITION_RECEIVED = "recognition_received";

  private NotificationType() {}
}
