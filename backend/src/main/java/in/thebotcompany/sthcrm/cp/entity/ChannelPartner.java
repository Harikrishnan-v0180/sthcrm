package in.thebotcompany.sthcrm.cp.entity;

import in.thebotcompany.sthcrm.common.entity.TenantAwareEntity;
import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "channel_partners")
@Getter
@Setter
@NoArgsConstructor
public class ChannelPartner extends TenantAwareEntity {

  @Column(nullable = false)
  private String name;

  @Column(name = "company_name")
  private String companyName;

  @Column(name = "contact_person")
  private String contactPerson;

  @Column(nullable = false, length = 20)
  private String phone;

  @Column private String email;

  @Column(length = 10)
  private String pan;

  @Column(name = "gst_number", length = 15)
  private String gstNumber;

  @Column(name = "rera_registration", length = 100)
  private String reraRegistration;

  @Column(name = "bank_account_json", columnDefinition = "TEXT")
  private String bankAccountJson;

  @Column(name = "agreement_start_date")
  private LocalDate agreementStartDate;

  @Column(name = "agreement_end_date")
  private LocalDate agreementEndDate;

  @Column(name = "agreement_doc_url", columnDefinition = "TEXT")
  private String agreementDocUrl;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private CPStatus status = CPStatus.active;

  @Column(columnDefinition = "TEXT")
  private String address;

  @Column(length = 100)
  private String city;

  @Column(length = 100)
  private String state;

  @Column(columnDefinition = "TEXT")
  private String notes;

  @Column(name = "archived_at")
  private Instant archivedAt;
}
