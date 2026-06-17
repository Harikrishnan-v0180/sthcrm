package in.thebotcompany.sthcrm.telephony.controller;

import in.thebotcompany.sthcrm.telephony.dto.CallDispositionRequest;
import in.thebotcompany.sthcrm.telephony.dto.CallLogResponse;
import in.thebotcompany.sthcrm.telephony.dto.ClickToCallRequest;
import in.thebotcompany.sthcrm.telephony.dto.ClickToCallResponse;
import in.thebotcompany.sthcrm.telephony.entity.CallDirection;
import in.thebotcompany.sthcrm.telephony.entity.CallStatus;
import in.thebotcompany.sthcrm.telephony.service.TelephonyService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/calls")
@PreAuthorize("isAuthenticated()")
@Tag(name = "Telephony", description = "Click-to-call and call log management")
public class CallController {

  private final TelephonyService telephonyService;

  public CallController(TelephonyService telephonyService) {
    this.telephonyService = telephonyService;
  }

  @PostMapping("/click-to-call")
  @Operation(summary = "Initiate an outbound call to a lead")
  public ResponseEntity<ClickToCallResponse> clickToCall(
      @Valid @RequestBody ClickToCallRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(telephonyService.clickToCall(request, currentUserId));
  }

  @GetMapping
  @Operation(summary = "List call logs with optional filters")
  public ResponseEntity<Page<CallLogResponse>> listCalls(
      @RequestParam(required = false) UUID leadId,
      @RequestParam(required = false) UUID executiveUserId,
      @RequestParam(required = false) CallDirection direction,
      @RequestParam(required = false) CallStatus status,
      @RequestParam(required = false) Instant dateFrom,
      @RequestParam(required = false) Instant dateTo,
      @PageableDefault(size = 20) Pageable pageable,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(
        telephonyService.listCalls(leadId, executiveUserId, direction, status, dateFrom, dateTo,
            pageable));
  }

  @GetMapping("/{id}")
  @Operation(summary = "Get call log detail")
  public ResponseEntity<CallLogResponse> getCall(
      @PathVariable UUID id, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(telephonyService.getCall(id));
  }

  @PostMapping("/{id}/disposition")
  @Operation(summary = "Set call disposition and notes")
  public ResponseEntity<CallLogResponse> setDisposition(
      @PathVariable UUID id,
      @Valid @RequestBody CallDispositionRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(telephonyService.setDisposition(id, request, currentUserId));
  }

  @GetMapping("/{id}/recording")
  @Operation(summary = "Get recording URL for a call")
  public ResponseEntity<Map<String, String>> getRecordingUrl(
      @PathVariable UUID id, @AuthenticationPrincipal UUID currentUserId) {
    String url = telephonyService.getRecordingUrl(id);
    return ResponseEntity.ok(Map.of("recordingUrl", url));
  }

  @GetMapping("/lead/{leadId}")
  @Operation(summary = "Get all calls for a specific lead")
  public ResponseEntity<List<CallLogResponse>> getCallsByLead(
      @PathVariable UUID leadId, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(telephonyService.getCallsByLead(leadId));
  }

  @PostMapping("/upload-recording")
  @Operation(summary = "Upload a manual call recording")
  public ResponseEntity<CallLogResponse> uploadRecording(
      @RequestParam("file") MultipartFile file,
      @RequestParam UUID leadId,
      @RequestParam String customerPhone,
      @RequestParam CallDirection direction,
      @RequestParam(required = false) Integer durationSeconds,
      @RequestParam(required = false) String notes,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(
        telephonyService.uploadRecording(
            file, leadId, customerPhone, direction, durationSeconds, notes, currentUserId));
  }
}
