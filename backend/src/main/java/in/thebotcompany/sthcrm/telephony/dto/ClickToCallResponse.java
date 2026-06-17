package in.thebotcompany.sthcrm.telephony.dto;

import in.thebotcompany.sthcrm.telephony.entity.CallStatus;
import java.util.UUID;

public record ClickToCallResponse(UUID callId, CallStatus status, String providerCallId, String message) {}
