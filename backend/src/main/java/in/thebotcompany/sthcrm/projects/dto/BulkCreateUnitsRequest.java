package in.thebotcompany.sthcrm.projects.dto;

import in.thebotcompany.sthcrm.projects.entity.UnitType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

/**
 * Seed a flat batch of inventory units onto a project in one call. Used by
 * the "Inventory map" screen so an admin can stand up a 60-plot layout
 * without entering 60 rows by hand.
 *
 * <p>Idempotent on (tenant_id, project_id, unit_number) — re-running with
 * the same prefix + startNumber will skip rows that already exist.
 */
public record BulkCreateUnitsRequest(
    @NotNull @Min(1) @Max(2000) Integer count,
    @Size(max = 20) String unitNumberPrefix,
    @Min(0) Integer startNumber,
    @NotNull UnitType defaultType,
    Long defaultBasePrice,
    UUID towerId,
    @Min(1) @Max(50) Integer layoutCols) {}
