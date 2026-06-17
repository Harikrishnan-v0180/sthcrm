package in.thebotcompany.sthcrm.auth.dto;

import java.util.UUID;

/** PATCH payload — only non-null fields are applied. */
public record UpdateTeamRequest(String name, UUID managerUserId) {}
