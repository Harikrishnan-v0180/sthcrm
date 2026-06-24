package in.thebotcompany.p2crm.telephony.service;

import in.thebotcompany.p2crm.telephony.dto.ClickToCallResult;
import in.thebotcompany.p2crm.telephony.entity.TelephonyProvider;

public interface TelephonyProviderClient {

  ClickToCallResult initiateCall(String fromPhone, String toPhone, String callbackUrl);

  TelephonyProvider getProvider();
}
