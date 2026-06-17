package in.thebotcompany.sthcrm.ai.kb.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.thebotcompany.sthcrm.ai.kb.dto.KbAnswerResult;
import in.thebotcompany.sthcrm.ai.kb.dto.KbDocumentResponse;
import in.thebotcompany.sthcrm.ai.kb.dto.KbFeedbackRequest;
import in.thebotcompany.sthcrm.ai.kb.dto.KbIndexingEvent;
import in.thebotcompany.sthcrm.ai.kb.dto.KbQueryRequest;
import in.thebotcompany.sthcrm.ai.kb.dto.KbQueryResponse;
import in.thebotcompany.sthcrm.ai.kb.dto.KbQueryResponse.SourceReference;
import in.thebotcompany.sthcrm.ai.kb.entity.KbDocument;
import in.thebotcompany.sthcrm.ai.kb.entity.KbQueryLog;
import in.thebotcompany.sthcrm.ai.kb.repo.KbChunkRepository;
import in.thebotcompany.sthcrm.ai.kb.repo.KbDocumentRepository;
import in.thebotcompany.sthcrm.ai.kb.repo.KbQueryLogRepository;
import in.thebotcompany.sthcrm.ai.kb.service.KbAnswerClient.ContextChunk;
import in.thebotcompany.sthcrm.ai.service.AiException;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.telephony.service.S3Service;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class KbService {

  private static final Logger log = LoggerFactory.getLogger(KbService.class);

  private final KbDocumentRepository documentRepository;
  private final KbChunkRepository chunkRepository;
  private final KbQueryLogRepository queryLogRepository;
  private final EmbeddingProviderClient embeddingProvider;
  private final KbAnswerClient answerClient;
  private final KbIndexingEventPublisher indexingEventPublisher;
  private final ObjectMapper objectMapper;
  private final S3Service s3Service;

  @Value("${app.ai.kb.max-results:5}")
  private int maxResults;

  @Value("${app.ai.kb.max-file-size-mb:50}")
  private int maxFileSizeMb;

  public KbService(
      KbDocumentRepository documentRepository,
      KbChunkRepository chunkRepository,
      KbQueryLogRepository queryLogRepository,
      EmbeddingProviderClient embeddingProvider,
      KbAnswerClient answerClient,
      KbIndexingEventPublisher indexingEventPublisher,
      ObjectMapper objectMapper,
      S3Service s3Service) {
    this.documentRepository = documentRepository;
    this.chunkRepository = chunkRepository;
    this.queryLogRepository = queryLogRepository;
    this.embeddingProvider = embeddingProvider;
    this.answerClient = answerClient;
    this.indexingEventPublisher = indexingEventPublisher;
    this.s3Service = s3Service;
    this.objectMapper = objectMapper;
  }

  @Transactional
  public KbDocumentResponse uploadDocument(UUID projectId, MultipartFile file, UUID userId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    String originalFilename = file.getOriginalFilename();
    if (originalFilename == null || originalFilename.isBlank()) {
      throw new AiException("File name is required", HttpStatus.BAD_REQUEST);
    }

    long maxBytes = (long) maxFileSizeMb * 1024 * 1024;
    if (file.getSize() > maxBytes) {
      throw new AiException(
          "File size exceeds maximum of " + maxFileSizeMb + " MB", HttpStatus.BAD_REQUEST);
    }

    String fileType = extractFileType(originalFilename);
    if (!List.of("pdf", "docx", "txt").contains(fileType)) {
      throw new AiException(
          "Unsupported file type: " + fileType + ". Supported: pdf, docx, txt",
          HttpStatus.BAD_REQUEST);
    }

    KbDocument doc = new KbDocument();
    doc.setTenantId(tenantId);
    doc.setProjectId(projectId);
    doc.setUploadedBy(userId);
    doc.setFileName(originalFilename);
    doc.setFileType(fileType);
    doc.setFileSizeBytes(file.getSize());

    // Persist first so we get the doc ID for the S3 key.
    doc = documentRepository.save(doc);

    // Push the bytes to S3 if it's enabled — without this the indexer
    // falls back to placeholder content and the mentor cites mock data.
    if (s3Service.isEnabled()) {
      try {
        String key = "kb-documents/" + doc.getId() + "." + fileType;
        String contentType =
            switch (fileType) {
              case "pdf" -> "application/pdf";
              case "docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
              default -> "text/plain";
            };
        s3Service.uploadObject(key, file.getBytes(), contentType);
        doc.setFileUrl("s3://" + s3Service.getBucket() + "/" + key);
        doc = documentRepository.save(doc);
      } catch (IOException e) {
        throw new AiException("Failed to upload document to S3: " + e.getMessage(),
            HttpStatus.INTERNAL_SERVER_ERROR);
      }
    } else {
      log.warn("S3 is disabled — KB document {} will be indexed against placeholder text", doc.getId());
    }

    indexingEventPublisher.publish(new KbIndexingEvent(doc.getId(), tenantId));

    log.info("Uploaded KB document {} for project {}", doc.getId(), projectId);
    return KbDocumentResponse.fromEntity(doc);
  }

  @Transactional
  public KbQueryResponse query(KbQueryRequest request, UUID userId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    long startTime = System.currentTimeMillis();

    float[] queryEmbedding = embeddingProvider.embed(request.query());
    String embeddingStr = toVectorString(queryEmbedding);

    List<Object[]> rows =
        chunkRepository.findSimilarChunks(
            tenantId, request.projectId(), embeddingStr, maxResults);

    List<ContextChunk> contextChunks = new ArrayList<>();
    List<SourceReference> sources = new ArrayList<>();

    for (Object[] row : rows) {
      UUID chunkId = (UUID) row[0];
      UUID documentId = (UUID) row[1];
      String chunkText = (String) row[5];
      Integer pageNumber = row[6] != null ? ((Number) row[6]).intValue() : null;
      double distance = row[9] != null ? ((Number) row[9]).doubleValue() : 1.0;
      double relevance = 1.0 - distance;

      String docName = resolveDocumentName(documentId);

      contextChunks.add(new ContextChunk(chunkText, docName, pageNumber, chunkId));
      sources.add(
          new SourceReference(
              documentId,
              docName,
              pageNumber,
              chunkText.length() > 200 ? chunkText.substring(0, 200) + "..." : chunkText,
              Math.round(relevance * 1000.0) / 1000.0));
    }

    KbAnswerResult answerResult;
    if (contextChunks.isEmpty()) {
      answerResult =
          new KbAnswerResult(
              "I couldn't find any relevant information in the project documents for your query."
                  + " Please try rephrasing or ensure documents have been uploaded and indexed.",
              List.of());
    } else {
      answerResult = answerClient.generateAnswer(request.query(), contextChunks);
    }

    int responseTimeMs = (int) (System.currentTimeMillis() - startTime);

    KbQueryLog queryLog = new KbQueryLog();
    queryLog.setTenantId(tenantId);
    queryLog.setProjectId(request.projectId());
    queryLog.setUserId(userId);
    queryLog.setQueryText(request.query());
    queryLog.setAnswerText(answerResult.answer());
    queryLog.setResponseTimeMs(responseTimeMs);

    try {
      queryLog.setSourceChunksJson(objectMapper.writeValueAsString(sources));
    } catch (JsonProcessingException e) {
      log.warn("Failed to serialize source chunks", e);
    }

    queryLog = queryLogRepository.save(queryLog);

    return new KbQueryResponse(queryLog.getId(), answerResult.answer(), sources, responseTimeMs);
  }

  @Transactional
  public void submitFeedback(UUID queryLogId, KbFeedbackRequest request) {
    KbQueryLog queryLog =
        queryLogRepository
            .findById(queryLogId)
            .orElseThrow(
                () -> new AiException("Query log not found", HttpStatus.NOT_FOUND));

    queryLog.setFeedback(request.feedback());
    queryLog.setFeedbackText(request.feedbackText());
    queryLogRepository.save(queryLog);
  }

  @Transactional(readOnly = true)
  public Page<KbDocumentResponse> listDocuments(UUID projectId, Pageable pageable) {
    UUID tenantId = TenantContextHolder.getTenantId();
    return documentRepository
        .findByTenantAndProject(tenantId, projectId, pageable)
        .map(KbDocumentResponse::fromEntity);
  }

  @Transactional
  public void deleteDocument(UUID documentId) {
    UUID tenantId = TenantContextHolder.getTenantId();
    KbDocument doc =
        documentRepository
            .findByIdAndTenantId(documentId, tenantId)
            .orElseThrow(
                () -> new AiException("Document not found", HttpStatus.NOT_FOUND));

    chunkRepository.deleteByDocumentId(documentId);
    doc.softDelete();
    documentRepository.save(doc);

    log.info("Deleted KB document {}", documentId);
  }

  private String extractFileType(String filename) {
    int dotIndex = filename.lastIndexOf('.');
    if (dotIndex < 0) {
      return "";
    }
    return filename.substring(dotIndex + 1).toLowerCase();
  }

  private String resolveDocumentName(UUID documentId) {
    return documentRepository
        .findById(documentId)
        .map(KbDocument::getFileName)
        .orElse("Unknown Document");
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
