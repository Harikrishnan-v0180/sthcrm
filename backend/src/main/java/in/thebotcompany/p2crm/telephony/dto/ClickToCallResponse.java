package in.thebotcompany.p2crm.telephony.dto;

import in.thebotcompany.p2crm.telephony.entity.CallStatus;
import java.util.UUID;

public record ClickToCallResponse(UUID callId, CallStatus status, String providerCallId, String message) {}
