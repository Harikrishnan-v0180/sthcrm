package in.thebotcompany.sthcrm.ai.kb.dto;

import java.util.List;
import java.util.UUID;

public record KbQueryResponse(
    UUID queryLogId,
    String answer,
    List<SourceReference> sources,
    Integer responseTimeMs) {

  public record SourceReference(
      UUID documentId,
      String documentName,
      Integer pageNumber,
      String snippetText,
      Double relevanceScore) {}
}
