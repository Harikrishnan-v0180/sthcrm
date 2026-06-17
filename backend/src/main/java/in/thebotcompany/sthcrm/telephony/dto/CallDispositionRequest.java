package in.thebotcompany.sthcrm.telephony.dto;

import in.thebotcompany.sthcrm.telephony.entity.CallDisposition;
import jakarta.validation.constraints.NotNull;

public record CallDispositionRequest(@NotNull CallDisposition disposition, String dispositionNotes) {}
