package in.thebotcompany.sthcrm.ai.roleplay.controller;

import in.thebotcompany.sthcrm.ai.roleplay.service.RolePlayReportService;
import in.thebotcompany.sthcrm.ai.service.AiException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.io.IOException;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/roleplay")
@Tag(name = "Role-Play Reports")
public class RolePlayReportController {

  private static final Logger log = LoggerFactory.getLogger(RolePlayReportController.class);

  private final RolePlayReportService reportService;

  public RolePlayReportController(RolePlayReportService reportService) {
    this.reportService = reportService;
  }

  @GetMapping("/sessions/{sessionId}/evaluation/report.pdf")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Download complete role-play evaluation report as PDF")
  public ResponseEntity<byte[]> downloadReport(
      @PathVariable UUID sessionId,
      @AuthenticationPrincipal UUID currentUserId) {

    byte[] pdf;
    try {
      pdf = reportService.generateReport(sessionId, currentUserId);
    } catch (AiException e) {
      log.warn("[ROLEPLAY-REPORT] Business error for session {}: {}", sessionId, e.getMessage());
      return ResponseEntity.status(e.getStatus()).build();
    } catch (IOException e) {
      log.error("[ROLEPLAY-REPORT] IOException generating PDF for session {}: {}",
          sessionId, e.getMessage(), e);
      return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
    } catch (Exception e) {
      log.error("[ROLEPLAY-REPORT] Unexpected error generating PDF for session {}: {}",
          sessionId, e.getMessage(), e);
      return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
    }

    String filename = "ROLEPLAY-" + sessionId.toString().substring(0, 8).toUpperCase()
        + "-Complete-Report.pdf";

    HttpHeaders headers = new HttpHeaders();
    headers.setContentType(MediaType.APPLICATION_PDF);
    headers.set(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"");
    headers.set(HttpHeaders.CACHE_CONTROL, "private, no-store");
    headers.setContentLength(pdf.length);

    return new ResponseEntity<>(pdf, headers, HttpStatus.OK);
  }
}
