package in.thebotcompany.sthcrm.notifications.dto;

import in.thebotcompany.sthcrm.notifications.entity.NotificationPreference;

public record NotificationPreferenceResponse(String type, boolean inApp, boolean email) {

  public static NotificationPreferenceResponse fromEntity(NotificationPreference p) {
    return new NotificationPreferenceResponse(p.getType(), p.isInApp(), p.isEmail());
  }
}
