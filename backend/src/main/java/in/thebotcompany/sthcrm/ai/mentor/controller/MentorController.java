package in.thebotcompany.sthcrm.ai.mentor.controller;

import in.thebotcompany.sthcrm.ai.mentor.dto.MentorChatRequest;
import in.thebotcompany.sthcrm.ai.mentor.dto.MentorChatResponse;
import in.thebotcompany.sthcrm.ai.mentor.dto.MentorPersistedMessageResponse;
import in.thebotcompany.sthcrm.ai.mentor.dto.MentorSessionResponse;
import in.thebotcompany.sthcrm.ai.mentor.service.MentorService;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.UUID;
import jakarta.servlet.http.HttpServletResponse;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/v1/ai/mentor")
@Tag(name = "AI Mentor", description = "Conversational AI that can query and act across all modules")
public class MentorController {

  private final MentorService mentorService;
  private final ExecutorService streamExecutor =
      Executors.newCachedThreadPool(
          r -> {
            Thread t = new Thread(r, "mentor-stream");
            t.setDaemon(true);
            return t;
          });

  public MentorController(MentorService mentorService) {
    this.mentorService = mentorService;
  }

  @PostMapping("/chat")
  @PreAuthorize("isAuthenticated()")
  @Operation(
      summary = "Send a message to the AI mentor (non-streaming)",
      description =
          "Stateless: the client ships the full prior history each call. The server runs Claude"
              + " with tool-use across every CRM module and returns the assistant's reply plus a"
              + " trace of any tools that were invoked.")
  public ResponseEntity<MentorChatResponse> chat(
      @Valid @RequestBody MentorChatRequest request,
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(mentorService.chat(request, currentUserId));
  }

  @PostMapping(value = "/chat/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
  @PreAuthorize("isAuthenticated()")
  @Operation(
      summary = "Stream a mentor reply token-by-token",
      description =
          "Same contract as /chat but the response is Server-Sent Events. Events: 'token' (one"
              + " text fragment), 'tool_start' / 'tool_done' (tool execution), and 'done' (final"
              + " payload with trace + turn count).")
  public SseEmitter chatStream(
      @Valid @RequestBody MentorChatRequest request,
      @AuthenticationPrincipal UUID currentUserId,
      HttpServletResponse response) {
    // Disable buffering at every hop (nginx honours X-Accel-Buffering: no, others ignore it).
    response.setHeader("X-Accel-Buffering", "no");
    response.setHeader("Cache-Control", "no-cache");

    SseEmitter emitter = new SseEmitter(180_000L); // 3 min upper bound
    UUID tenantId = TenantContextHolder.getTenantId();

    streamExecutor.execute(
        () -> {
          try {
            TenantContextHolder.setTenantId(tenantId);
            mentorService.chatStream(request, currentUserId, emitter);
          } catch (Exception e) {
            try {
              emitter.completeWithError(e);
            } catch (Exception ignored) {
            }
          } finally {
            TenantContextHolder.clear();
          }
        });

    return emitter;
  }

  // ── Per-user chat sessions (ChatGPT-style sidebar history) ─────────────

  @GetMapping("/sessions")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "List the current user's chat sessions, newest first")
  public ResponseEntity<List<MentorSessionResponse>> listSessions(
      @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(mentorService.listSessions(currentUserId));
  }

  @PostMapping("/sessions")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Create an empty chat session")
  public ResponseEntity<MentorSessionResponse> createSession(
      @RequestBody(required = false) Map<String, String> body,
      @AuthenticationPrincipal UUID currentUserId) {
    String title = body == null ? null : body.get("title");
    return ResponseEntity.ok(mentorService.createSession(currentUserId, title));
  }

  @PutMapping("/sessions/{id}")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Rename a chat session")
  public ResponseEntity<MentorSessionResponse> renameSession(
      @PathVariable UUID id,
      @RequestBody Map<String, String> body,
      @AuthenticationPrincipal UUID currentUserId) {
    String title = body.get("title");
    if (title == null || title.isBlank())
      return ResponseEntity.badRequest().build();
    return ResponseEntity.ok(mentorService.renameSession(currentUserId, id, title));
  }

  @DeleteMapping("/sessions/{id}")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Soft-delete a chat session")
  public ResponseEntity<Void> deleteSession(
      @PathVariable UUID id, @AuthenticationPrincipal UUID currentUserId) {
    mentorService.deleteSession(currentUserId, id);
    return ResponseEntity.noContent().build();
  }

  @GetMapping("/sessions/{id}/messages")
  @PreAuthorize("isAuthenticated()")
  @Operation(summary = "Replay a session's full message history")
  public ResponseEntity<List<MentorPersistedMessageResponse>> getSessionMessages(
      @PathVariable UUID id, @AuthenticationPrincipal UUID currentUserId) {
    return ResponseEntity.ok(mentorService.getSessionMessages(currentUserId, id));
  }
}
