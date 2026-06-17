package in.thebotcompany.sthcrm.notifications.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record UpdatePreferencesRequest(@Valid @NotNull List<PreferenceItem> preferences) {

  public record PreferenceItem(
      @NotBlank String type, @NotNull Boolean inApp, @NotNull Boolean email) {}
}
