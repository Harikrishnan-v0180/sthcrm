package in.thebotcompany.sthcrm.projects.dto;

import in.thebotcompany.sthcrm.projects.entity.Unit;
import in.thebotcompany.sthcrm.projects.entity.UnitFacing;
import in.thebotcompany.sthcrm.projects.entity.UnitStatus;
import in.thebotcompany.sthcrm.projects.entity.UnitType;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record UnitResponse(
    UUID id,
    UUID projectId,
    UUID towerId,
    String unitNumber,
    Integer floor,
    UnitType type,
    BigDecimal carpetAreaSqft,
    BigDecimal builtUpSqft,
    BigDecimal superBuiltUpSqft,
    UnitFacing facing,
    String bhkConfig,
    Long basePrice,
    Long currentPrice,
    String priceBreakdownJson,
    UnitStatus status,
    UUID heldByUserId,
    Instant heldUntil,
    UUID heldForLeadId,
    Instant createdAt,
    Instant updatedAt) {

  public static UnitResponse fromEntity(Unit u) {
    return new UnitResponse(
        u.getId(),
        u.getProjectId(),
        u.getTowerId(),
        u.getUnitNumber(),
        u.getFloor(),
        u.getType(),
        u.getCarpetAreaSqft(),
        u.getBuiltUpSqft(),
        u.getSuperBuiltUpSqft(),
        u.getFacing(),
        u.getBhkConfig(),
        u.getBasePrice(),
        u.getCurrentPrice(),
        u.getPriceBreakdownJson(),
        u.getStatus(),
        u.getHeldByUserId(),
        u.getHeldUntil(),
        u.getHeldForLeadId(),
        u.getCreatedAt(),
        u.getUpdatedAt());
  }
}
