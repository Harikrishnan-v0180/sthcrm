package in.thebotcompany.p2crm.notifications.dto;

import in.thebotcompany.p2crm.notifications.entity.NotificationPreference;

public record NotificationPreferenceResponse(String type, boolean inApp, boolean email) {

  public static NotificationPreferenceResponse fromEntity(NotificationPreference p) {
    return new NotificationPreferenceResponse(p.getType(), p.isInApp(), p.isEmail());
  }
}
