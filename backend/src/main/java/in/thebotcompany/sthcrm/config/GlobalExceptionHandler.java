package in.thebotcompany.sthcrm.config;

import in.thebotcompany.sthcrm.ai.service.AiException;
import in.thebotcompany.sthcrm.auth.service.AuthException;
import in.thebotcompany.sthcrm.cp.service.ChannelPartnerException;
import in.thebotcompany.sthcrm.dashboard.service.DashboardException;
import in.thebotcompany.sthcrm.leads.service.LeadException;
import in.thebotcompany.sthcrm.notifications.service.NotificationException;
import in.thebotcompany.sthcrm.telephony.service.TelephonyException;
import in.thebotcompany.sthcrm.email.service.EmailException;
import in.thebotcompany.sthcrm.whatsapp.service.WhatsAppException;
import in.thebotcompany.sthcrm.pipeline.service.PipelineException;
import in.thebotcompany.sthcrm.projects.service.ProjectException;
import in.thebotcompany.sthcrm.sources.service.SourceException;
import in.thebotcompany.sthcrm.tasks.service.TaskException;
import in.thebotcompany.sthcrm.visits.service.VisitException;
import java.net.URI;
import java.time.Instant;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** RFC 7807 Problem Details error handler. */
@RestControllerAdvice
public class GlobalExceptionHandler {

  private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

  @ExceptionHandler(AuthException.class)
  public ProblemDetail handleAuthException(AuthException ex) {
    ProblemDetail problem =
        ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, ex.getMessage());
    problem.setTitle("Authentication Error");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }

  @ExceptionHandler(AccessDeniedException.class)
  public ProblemDetail handleAccessDenied(AccessDeniedException ex) {
    ProblemDetail problem =
        ProblemDetail.forStatusAndDetail(
            HttpStatus.FORBIDDEN, "You do not have permission to perform this action");
    problem.setTitle("Forbidden");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }

  @ExceptionHandler(MethodArgumentNotValidException.class)
  public ProblemDetail handleValidation(MethodArgumentNotValidException ex) {
    String details =
        ex.getBindingResult().getFieldErrors().stream()
            .map(e -> e.getField() + ": " + e.getDefaultMessage())
            .collect(Collectors.joining("; "));

    ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, details);
    problem.setTitle("Validation Error");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }

  @ExceptionHandler(ProjectException.class)
  public ProblemDetail handleProjectException(ProjectException ex) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(ex.getHttpStatus(), ex.getMessage());
    problem.setTitle("Project Error");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }

  @ExceptionHandler(LeadException.class)
  public ProblemDetail handleLeadException(LeadException ex) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(ex.getHttpStatus(), ex.getMessage());
    problem.setTitle("Lead Error");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }

  @ExceptionHandler(SourceException.class)
  public ProblemDetail handleSourceException(SourceException ex) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(ex.getHttpStatus(), ex.getMessage());
    problem.setTitle("Source Error");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }

  @ExceptionHandler(PipelineException.class)
  public ProblemDetail handlePipelineException(PipelineException ex) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(ex.getHttpStatus(), ex.getMessage());
    problem.setTitle("Pipeline Error");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }

  @ExceptionHandler(TaskException.class)
  public ProblemDetail handleTaskException(TaskException ex) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(ex.getHttpStatus(), ex.getMessage());
    problem.setTitle("Task Error");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }

  @ExceptionHandler(ChannelPartnerException.class)
  public ProblemDetail handleChannelPartnerException(ChannelPartnerException ex) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(ex.getHttpStatus(), ex.getMessage());
    problem.setTitle("Channel Partner Error");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }

  @ExceptionHandler(NotificationException.class)
  public ProblemDetail handleNotificationException(NotificationException ex) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(ex.getHttpStatus(), ex.getMessage());
    problem.setTitle("Notification Error");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }

  @ExceptionHandler(DashboardException.class)
  public ProblemDetail handleDashboardException(DashboardException ex) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(ex.getHttpStatus(), ex.getMessage());
    problem.setTitle("Dashboard Error");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }

  @ExceptionHandler(VisitException.class)
  public ProblemDetail handleVisitException(VisitException ex) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(ex.getHttpStatus(), ex.getMessage());
    problem.setTitle("Visit Error");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }

  @ExceptionHandler(TelephonyException.class)
  public ProblemDetail handleTelephonyException(TelephonyException ex) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(ex.getHttpStatus(), ex.getMessage());
    problem.setTitle("Telephony Error");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }

  @ExceptionHandler(WhatsAppException.class)
  public ProblemDetail handleWhatsAppException(WhatsAppException ex) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(ex.getHttpStatus(), ex.getMessage());
    problem.setTitle("WhatsApp Error");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }

  @ExceptionHandler(EmailException.class)
  public ProblemDetail handleEmailException(EmailException ex) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(ex.getHttpStatus(), ex.getMessage());
    problem.setTitle("Email Error");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }

  @ExceptionHandler(AiException.class)
  public ProblemDetail handleAiException(AiException ex) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(ex.getStatus(), ex.getMessage());
    problem.setTitle("AI Error");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }

  @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
  public ProblemDetail handleOptimisticLockFailure(ObjectOptimisticLockingFailureException ex) {
    ProblemDetail problem =
        ProblemDetail.forStatusAndDetail(
            HttpStatus.CONFLICT, "The resource was modified by another user. Please retry.");
    problem.setTitle("Conflict");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }

  @ExceptionHandler(IllegalArgumentException.class)
  public ProblemDetail handleIllegalArgument(IllegalArgumentException ex) {
    ProblemDetail problem =
        ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.getMessage());
    problem.setTitle("Bad Request");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }

  @ExceptionHandler(Exception.class)
  public ProblemDetail handleGeneric(Exception ex) {
    log.error("Unhandled exception", ex);
    ProblemDetail problem =
        ProblemDetail.forStatusAndDetail(
            HttpStatus.INTERNAL_SERVER_ERROR, "An unexpected error occurred");
    problem.setTitle("Internal Server Error");
    problem.setType(URI.create("about:blank"));
    problem.setProperty("timestamp", Instant.now());
    return problem;
  }
}
