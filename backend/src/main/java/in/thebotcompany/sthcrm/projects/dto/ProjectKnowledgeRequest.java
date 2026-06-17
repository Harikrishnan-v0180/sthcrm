package in.thebotcompany.sthcrm.projects.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Sales Knowledge form payload. {@code knowledgeJson} is a free-form JSON blob
 * matching the 10-section questionnaire — we accept it as a single string and
 * persist into the projects.sales_knowledge JSONB column verbatim. The shape
 * is enforced on the frontend so this can evolve without DB migrations.
 */
public record ProjectKnowledgeRequest(
    @NotBlank @Size(max = 200_000) String knowledgeJson) {}
