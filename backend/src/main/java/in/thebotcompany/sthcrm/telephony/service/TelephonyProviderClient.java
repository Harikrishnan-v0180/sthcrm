package in.thebotcompany.sthcrm.telephony.service;

import in.thebotcompany.sthcrm.telephony.dto.ClickToCallResult;
import in.thebotcompany.sthcrm.telephony.entity.TelephonyProvider;

public interface TelephonyProviderClient {

  ClickToCallResult initiateCall(String fromPhone, String toPhone, String callbackUrl);

  TelephonyProvider getProvider();
}
