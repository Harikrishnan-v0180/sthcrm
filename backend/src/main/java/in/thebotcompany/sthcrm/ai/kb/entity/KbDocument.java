package in.thebotcompany.sthcrm.ai.kb.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.util.UUID;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "kb_documents")
@Getter
@Setter
@NoArgsConstructor
public class KbDocument extends TenantAwareEntity {

  @Column(name = "project_id", nullable = false)
  private UUID projectId;

  @Column(name = "uploaded_by", nullable = false)
  private UUID uploadedBy;

  @Column(name = "file_name", nullable = false, length = 500)
  private String fileName;

  @Column(name = "file_type", nullable = false, length = 20)
  private String fileType;

  @Column(name = "file_size_bytes", nullable = false)
  private Long fileSizeBytes;

  @Column(name = "file_url", length = 1000)
  private String fileUrl;

  @Enumerated(EnumType.STRING)
  @Column(name = "status", nullable = false, length = 20)
  private DocumentStatus status = DocumentStatus.pending;

  @Column(name = "error_message", columnDefinition = "TEXT")
  private String errorMessage;

  @Column(name = "total_chunks")
  private Integer totalChunks = 0;

  @Column(name = "total_pages")
  private Integer totalPages;
}
