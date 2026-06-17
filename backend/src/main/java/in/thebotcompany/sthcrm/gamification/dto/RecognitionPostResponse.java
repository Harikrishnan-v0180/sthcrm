package in.thebotcompany.sthcrm.gamification.dto;

import java.time.Instant;

public record RecognitionPostResponse(
    String id,
    String executiveUserId,
    String executiveName,
    String postedByUserId,
    String postedByName,
    String message,
    Instant createdAt) {}
