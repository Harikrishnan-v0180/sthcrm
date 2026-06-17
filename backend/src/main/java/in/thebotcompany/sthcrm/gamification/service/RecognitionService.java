package in.thebotcompany.sthcrm.gamification.service;

import in.thebotcompany.sthcrm.auth.entity.User;
import in.thebotcompany.sthcrm.auth.repo.UserRepository;
import in.thebotcompany.sthcrm.common.tenant.TenantContextHolder;
import in.thebotcompany.sthcrm.gamification.dto.CreateRecognitionRequest;
import in.thebotcompany.sthcrm.gamification.dto.RecognitionPostResponse;
import in.thebotcompany.sthcrm.gamification.entity.RecognitionPost;
import in.thebotcompany.sthcrm.gamification.repo.RecognitionPostRepository;
import in.thebotcompany.sthcrm.notifications.dto.NotificationEvent;
import in.thebotcompany.sthcrm.notifications.entity.NotificationType;
import in.thebotcompany.sthcrm.notifications.service.NotificationEventPublisher;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class RecognitionService {

  private final RecognitionPostRepository recognitionRepository;
  private final UserRepository userRepository;
  private final NotificationEventPublisher eventPublisher;

  public RecognitionService(
      RecognitionPostRepository recognitionRepository,
      UserRepository userRepository,
      NotificationEventPublisher eventPublisher) {
    this.recognitionRepository = recognitionRepository;
    this.userRepository = userRepository;
    this.eventPublisher = eventPublisher;
  }

  @Transactional(readOnly = true)
  public Page<RecognitionPostResponse> list(Pageable pageable) {
    UUID tenantId = TenantContextHolder.getTenantId();

    return recognitionRepository
        .findByTenantIdPaged(tenantId, pageable)
        .map(post -> toResponse(post, tenantId));
  }

  @Transactional
  public RecognitionPostResponse create(CreateRecognitionRequest request, UUID currentUserId) {
    UUID tenantId = TenantContextHolder.getTenantId();

    // Validate executive exists
    User executive =
        userRepository
            .findByIdAndTenantId(request.executiveUserId(), tenantId)
            .orElseThrow(
                () -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Executive not found"));

    RecognitionPost post = new RecognitionPost();
    post.setTenantId(tenantId);
    post.setExecutiveUserId(request.executiveUserId());
    post.setPostedByUserId(currentUserId);
    post.setMessage(request.message());
    recognitionRepository.save(post);

    // Notify the recognized executive
    User poster =
        userRepository
            .findByIdAndTenantId(currentUserId, tenantId)
            .orElse(null);

    String posterName = poster != null ? poster.getFullName() : "Your manager";

    eventPublisher.publish(
        new NotificationEvent(
            tenantId,
            request.executiveUserId(),
            NotificationType.RECOGNITION_RECEIVED,
            "You've been recognized!",
            posterName + " recognized you: " + request.message(),
            "recognition",
            post.getId()));

    return toResponse(post, tenantId);
  }

  private RecognitionPostResponse toResponse(RecognitionPost post, UUID tenantId) {
    String executiveName =
        userRepository
            .findByIdAndTenantId(post.getExecutiveUserId(), tenantId)
            .map(User::getFullName)
            .orElse("Unknown");
    String posterName =
        userRepository
            .findByIdAndTenantId(post.getPostedByUserId(), tenantId)
            .map(User::getFullName)
            .orElse("Unknown");

    return new RecognitionPostResponse(
        post.getId().toString(),
        post.getExecutiveUserId().toString(),
        executiveName,
        post.getPostedByUserId().toString(),
        posterName,
        post.getMessage(),
        post.getCreatedAt());
  }
}
