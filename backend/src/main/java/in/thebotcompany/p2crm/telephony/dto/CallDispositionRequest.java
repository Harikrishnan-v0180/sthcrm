package in.thebotcompany.p2crm.telephony.dto;

import in.thebotcompany.p2crm.telephony.entity.CallDisposition;
import jakarta.validation.constraints.NotNull;

public record CallDispositionRequest(@NotNull CallDisposition disposition, String dispositionNotes) {}
