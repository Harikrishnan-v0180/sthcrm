package in.thebotcompany.sthcrm.ai.kb.controller;

import in.thebotcompany.sthcrm.ai.kb.dto.KbDocumentResponse;
import in.thebotcompany.sthcrm.ai.kb.dto.KbFeedbackRequest;
import in.thebotcompany.sthcrm.ai.kb.dto.KbQueryRequest;
import in.thebotcompany.sthcrm.ai.kb.dto.KbQueryResponse;
import in.thebotcompany.sthcrm.ai.kb.service.KbService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/kb")
@PreAuthorize("isAuthenticated()")
@Tag(name = "Knowledge Base", description = "Document management and RAG query")
public class KbController {

  private final KbService kbService;

  public KbController(KbService kbService) {
    this.kbService = kbService;
  }

  @PostMapping("/documents")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(summary = "Upload a document to the knowledge base")
  public ResponseEntity<KbDocumentResponse> uploadDocument(
      @RequestParam UUID projectId,
      @RequestParam("file") MultipartFile file,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(kbService.uploadDocument(projectId, file, currentUserId));
  }

  @GetMapping("/documents")
  @Operation(summary = "List documents for a project")
  public ResponseEntity<Page<KbDocumentResponse>> listDocuments(
      @RequestParam UUID projectId, @PageableDefault(size = 20) Pageable pageable) {
    return ResponseEntity.ok(kbService.listDocuments(projectId, pageable));
  }

  @DeleteMapping("/documents/{id}")
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER')")
  @Operation(summary = "Delete a document from the knowledge base")
  public ResponseEntity<Void> deleteDocument(@PathVariable UUID id) {
    kbService.deleteDocument(id);
    return ResponseEntity.noContent().build();
  }

  @PostMapping("/query")
  @Operation(summary = "Query the knowledge base")
  public ResponseEntity<KbQueryResponse> query(
      @Valid @RequestBody KbQueryRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(kbService.query(request, currentUserId));
  }

  @PostMapping("/query/{id}/feedback")
  @Operation(summary = "Submit feedback for a query response")
  public ResponseEntity<Void> submitFeedback(
      @PathVariable UUID id, @Valid @RequestBody KbFeedbackRequest request) {
    kbService.submitFeedback(id, request);
    return ResponseEntity.noContent().build();
  }
}
