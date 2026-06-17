package in.thebotcompany.sthcrm.ai.kb.dto;

import in.thebotcompany.sthcrm.ai.kb.entity.KbDocument;
import java.time.Instant;
import java.util.UUID;

public record KbDocumentResponse(
    UUID id,
    UUID projectId,
    UUID uploadedBy,
    String fileName,
    String fileType,
    Long fileSizeBytes,
    String status,
    String errorMessage,
    Integer totalChunks,
    Integer totalPages,
    Instant createdAt,
    Instant updatedAt) {

  public static KbDocumentResponse fromEntity(KbDocument doc) {
    return new KbDocumentResponse(
        doc.getId(),
        doc.getProjectId(),
        doc.getUploadedBy(),
        doc.getFileName(),
        doc.getFileType(),
        doc.getFileSizeBytes(),
        doc.getStatus().name(),
        doc.getErrorMessage(),
        doc.getTotalChunks(),
        doc.getTotalPages(),
        doc.getCreatedAt(),
        doc.getUpdatedAt());
  }
}
