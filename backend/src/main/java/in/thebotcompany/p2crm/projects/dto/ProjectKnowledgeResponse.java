package in.thebotcompany.p2crm.projects.dto;

import java.time.Instant;
import java.util.UUID;

public record ProjectKnowledgeResponse(
    UUID projectId,
    String knowledgeJson,
    Instant updatedAt,
    UUID updatedByUserId) {}
