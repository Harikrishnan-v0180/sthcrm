package in.thebotcompany.sthcrm.leads.dto;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

public record TimelineEntryResponse(
    String type,
    Instant timestamp,
    UUID actorUserId,
    String description,
    Map<String, Object> details) {}
