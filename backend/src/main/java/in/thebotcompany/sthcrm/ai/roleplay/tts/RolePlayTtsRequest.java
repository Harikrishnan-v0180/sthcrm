package in.thebotcompany.sthcrm.ai.roleplay.tts;

import java.util.UUID;

/**
 * Request body for {@code POST /api/v1/roleplay/sessions/{sessionId}/tts}.
 *
 * <p>The frontend must supply only the turn ID. All other inputs (text, language,
 * voice) are loaded from the persisted session and turn — the frontend cannot
 * override them.
 */
public record RolePlayTtsRequest(UUID turnId) {}
