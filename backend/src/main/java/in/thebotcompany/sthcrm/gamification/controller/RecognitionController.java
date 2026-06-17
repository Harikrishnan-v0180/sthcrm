package in.thebotcompany.sthcrm.gamification.controller;

import in.thebotcompany.sthcrm.gamification.dto.CreateRecognitionRequest;
import in.thebotcompany.sthcrm.gamification.dto.RecognitionPostResponse;
import in.thebotcompany.sthcrm.gamification.service.RecognitionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/gamification/recognition")
@Tag(name = "Recognition", description = "Manager recognition posts")
public class RecognitionController {

  private final RecognitionService recognitionService;

  public RecognitionController(RecognitionService recognitionService) {
    this.recognitionService = recognitionService;
  }

  @GetMapping
  @PreAuthorize(
      "hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD', 'SALES_EXECUTIVE')")
  @Operation(summary = "List recognition posts")
  public ResponseEntity<Page<RecognitionPostResponse>> list(
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "20") int size) {
    return ResponseEntity.ok(
        recognitionService.list(PageRequest.of(page, size, Sort.by("createdAt").descending())));
  }

  @PostMapping
  @PreAuthorize("hasAnyRole('SUPER_ADMIN', 'SALES_HEAD', 'SALES_MANAGER', 'TEAM_LEAD')")
  @Operation(summary = "Post a recognition for an executive")
  public ResponseEntity<RecognitionPostResponse> create(
      @Valid @RequestBody CreateRecognitionRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(recognitionService.create(request, currentUserId));
  }
}
