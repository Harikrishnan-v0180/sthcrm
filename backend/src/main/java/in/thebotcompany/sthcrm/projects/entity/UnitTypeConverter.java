package in.thebotcompany.sthcrm.projects.entity;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

@Converter(autoApply = true)
public class UnitTypeConverter implements AttributeConverter<UnitType, String> {

  @Override
  public String convertToDatabaseColumn(UnitType type) {
    return type == null ? null : type.getDbValue();
  }

  @Override
  public UnitType convertToEntityAttribute(String dbValue) {
    if (dbValue == null) {
      return null;
    }
    for (UnitType t : UnitType.values()) {
      if (t.getDbValue().equals(dbValue)) {
        return t;
      }
    }
    throw new IllegalArgumentException("Unknown UnitType: " + dbValue);
  }
}
