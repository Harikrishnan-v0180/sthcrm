package in.thebotcompany.sthcrm.projects.entity;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

public enum UnitType {
  _1BHK("1BHK"),
  _2BHK("2BHK"),
  _3BHK("3BHK"),
  _4BHK("4BHK"),
  _5BHK("5BHK"),
  STUDIO("STUDIO"),
  DUPLEX("DUPLEX"),
  PENTHOUSE("PENTHOUSE"),
  VILLA("VILLA"),
  PLOT("PLOT"),
  SHOP("SHOP"),
  OFFICE("OFFICE");

  private final String dbValue;

  UnitType(String dbValue) {
    this.dbValue = dbValue;
  }

  @JsonValue
  public String getDbValue() {
    return dbValue;
  }

  @JsonCreator
  public static UnitType fromValue(String value) {
    for (UnitType t : values()) {
      if (t.dbValue.equalsIgnoreCase(value)) {
        return t;
      }
    }
    throw new IllegalArgumentException("Unknown UnitType: " + value);
  }
}
