package in.thebotcompany.p2crm.dashboard.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Manages per-tenant SSE emitters for live dashboard updates.
 * Tenants are isolated: a broadcast to tenant A never reaches tenant B's subscribers.
 */
@Service
public class DashboardLiveBroadcastService {

    private static final Logger log = LoggerFactory.getLogger(DashboardLiveBroadcastService.class);
    private static final long EMITTER_TIMEOUT_MS = 5 * 60 * 1000L; // 5 minutes

    private final Map<UUID, List<SseEmitter>> emitters = new ConcurrentHashMap<>();
    private final ObjectMapper objectMapper;

    public DashboardLiveBroadcastService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public SseEmitter subscribe(UUID tenantId) {
        SseEmitter emitter = new SseEmitter(EMITTER_TIMEOUT_MS);
        List<SseEmitter> tenantEmitters = emitters.computeIfAbsent(tenantId, k -> new CopyOnWriteArrayList<>());
        tenantEmitters.add(emitter);

        emitter.onCompletion(() -> remove(tenantId, emitter));
        emitter.onTimeout(() -> remove(tenantId, emitter));
        emitter.onError(ex -> remove(tenantId, emitter));

        // Send a connection-established ping
        try {
            emitter.send(SseEmitter.event().name("connected").data("{\"status\":\"ok\"}"));
        } catch (Exception e) {
            remove(tenantId, emitter);
        }
        return emitter;
    }

    public void broadcast(UUID tenantId, String eventType, Object payload) {
        List<SseEmitter> tenantEmitters = emitters.get(tenantId);
        if (tenantEmitters == null || tenantEmitters.isEmpty()) return;

        String data;
        try {
            data = objectMapper.writeValueAsString(payload);
        } catch (Exception e) {
            log.warn("Failed to serialize SSE payload for tenant {}: {}", tenantId, e.getMessage());
            return;
        }

        List<SseEmitter> dead = new CopyOnWriteArrayList<>();
        for (SseEmitter emitter : tenantEmitters) {
            try {
                emitter.send(SseEmitter.event().name(eventType).data(data));
            } catch (Exception e) {
                dead.add(emitter);
            }
        }
        tenantEmitters.removeAll(dead);
    }

    public int subscriberCount(UUID tenantId) {
        List<SseEmitter> list = emitters.get(tenantId);
        return list != null ? list.size() : 0;
    }

    private void remove(UUID tenantId, SseEmitter emitter) {
        List<SseEmitter> list = emitters.get(tenantId);
        if (list != null) list.remove(emitter);
    }
}
