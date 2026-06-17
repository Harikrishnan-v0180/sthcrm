package in.thebotcompany.sthcrm.ai.kb.service;

import in.thebotcompany.sthcrm.ai.kb.entity.DocumentStatus;
import in.thebotcompany.sthcrm.ai.kb.entity.KbChunk;
import in.thebotcompany.sthcrm.ai.kb.entity.KbDocument;
import in.thebotcompany.sthcrm.ai.kb.repo.KbChunkRepository;
import in.thebotcompany.sthcrm.ai.kb.repo.KbDocumentRepository;
import in.thebotcompany.sthcrm.ai.kb.service.ChunkingService.TextChunk;
import in.thebotcompany.sthcrm.telephony.service.S3Service;
import jakarta.persistence.EntityManager;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class KbIndexingService {

  private static final Logger log = LoggerFactory.getLogger(KbIndexingService.class);

  private final KbDocumentRepository documentRepository;
  private final KbChunkRepository chunkRepository;
  private final TextExtractor textExtractor;
  private final ChunkingService chunkingService;
  private final EmbeddingProviderClient embeddingProvider;
  private final EntityManager entityManager;
  private final S3Service s3Service;

  public KbIndexingService(
      KbDocumentRepository documentRepository,
      KbChunkRepository chunkRepository,
      TextExtractor textExtractor,
      ChunkingService chunkingService,
      EmbeddingProviderClient embeddingProvider,
      EntityManager entityManager,
      S3Service s3Service) {
    this.documentRepository = documentRepository;
    this.chunkRepository = chunkRepository;
    this.textExtractor = textExtractor;
    this.chunkingService = chunkingService;
    this.embeddingProvider = embeddingProvider;
    this.entityManager = entityManager;
    this.s3Service = s3Service;
  }

  @Transactional
  public void indexDocument(UUID documentId, UUID tenantId) {
    KbDocument doc =
        documentRepository
            .findByIdAndTenantId(documentId, tenantId)
            .orElseThrow(() -> new RuntimeException("Document not found: " + documentId));

    doc.setStatus(DocumentStatus.processing);
    documentRepository.save(doc);

    try {
      InputStream inputStream = getFileInputStream(doc);
      List<String> pages = textExtractor.extractPages(inputStream, doc.getFileType());

      if (pages.isEmpty()) {
        doc.setStatus(DocumentStatus.failed);
        doc.setErrorMessage("No text content extracted from document");
        documentRepository.save(doc);
        return;
      }

      List<TextChunk> textChunks = chunkingService.chunk(pages);

      chunkRepository.deleteByDocumentId(documentId);
      entityManager.flush();

      for (TextChunk tc : textChunks) {
        KbChunk chunk = new KbChunk();
        chunk.setDocumentId(documentId);
        chunk.setTenantId(tenantId);
        chunk.setProjectId(doc.getProjectId());
        chunk.setChunkIndex(tc.chunkIndex());
        chunk.setChunkText(tc.text());
        chunk.setPageNumber(tc.pageNumber());
        chunk.setTokenCount(tc.tokenCountEstimate());
        chunk = chunkRepository.save(chunk);

        float[] embedding = embeddingProvider.embed(tc.text());
        String embeddingStr = toVectorString(embedding);

        entityManager
            .createNativeQuery(
                "UPDATE kb_chunks SET embedding = CAST(:emb AS vector) WHERE id = :id")
            .setParameter("emb", embeddingStr)
            .setParameter("id", chunk.getId())
            .executeUpdate();
      }

      doc.setTotalChunks(textChunks.size());
      doc.setTotalPages(pages.size());
      doc.setStatus(DocumentStatus.indexed);
      documentRepository.save(doc);

      log.info(
          "Indexed document {} with {} chunks from {} pages",
          documentId,
          textChunks.size(),
          pages.size());

    } catch (Exception e) {
      log.error("Failed to index document {}: {}", documentId, e.getMessage(), e);
      doc.setStatus(DocumentStatus.failed);
      doc.setErrorMessage(e.getMessage());
      documentRepository.save(doc);
    }
  }

  private InputStream getFileInputStream(KbDocument doc) {
    // Preferred path: the document was uploaded with S3 enabled, so the
    // bytes live at fileUrl ("s3://bucket/key"). Stream them directly.
    if (doc.getFileUrl() != null && !doc.getFileUrl().isBlank() && s3Service.isEnabled()) {
      try {
        return s3Service.getObjectStream(doc.getFileUrl());
      } catch (Exception e) {
        log.error(
            "Failed to fetch KB document {} from S3 ({}): {}",
            doc.getId(),
            doc.getFileUrl(),
            e.getMessage());
        throw new RuntimeException(
            "S3 fetch failed for document " + doc.getId() + ": " + e.getMessage(), e);
      }
    }

    // Fallback for dev / S3-disabled environments: a tiny stub so the
    // indexing pipeline still completes end-to-end. NOT real content.
    log.warn(
        "KB document {} has no fileUrl or S3 is disabled — indexing placeholder text instead",
        doc.getId());
    String placeholder =
        "Placeholder content for "
            + doc.getFileName()
            + ". S3 is not configured; uploaded bytes were not stored. "
            + "Enable AWS_S3_ENABLED=true to index real document content.";
    return new ByteArrayInputStream(placeholder.getBytes(StandardCharsets.UTF_8));
  }

  private String toVectorString(float[] embedding) {
    StringBuilder sb = new StringBuilder("[");
    for (int i = 0; i < embedding.length; i++) {
      if (i > 0) sb.append(",");
      sb.append(embedding[i]);
    }
    sb.append("]");
    return sb.toString();
  }
}
