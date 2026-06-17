package in.thebotcompany.sthcrm.cp.dto;

import in.thebotcompany.sthcrm.cp.entity.ChannelPartner;
import java.util.UUID;

public record ChannelPartnerSummaryResponse(
    UUID id, String name, String companyName, String phone) {

  public static ChannelPartnerSummaryResponse fromEntity(ChannelPartner cp) {
    return new ChannelPartnerSummaryResponse(
        cp.getId(), cp.getName(), cp.getCompanyName(), cp.getPhone());
  }
}
