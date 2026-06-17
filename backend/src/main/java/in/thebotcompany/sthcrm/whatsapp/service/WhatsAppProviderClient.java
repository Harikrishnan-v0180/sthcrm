package in.thebotcompany.sthcrm.whatsapp.service;

import in.thebotcompany.sthcrm.whatsapp.dto.SendMessageResult;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppMessageType;
import in.thebotcompany.sthcrm.whatsapp.entity.WhatsAppProvider;

public interface WhatsAppProviderClient {

  SendMessageResult sendMessage(
      String toPhone,
      String content,
      WhatsAppMessageType messageType,
      String templateName,
      String templateVariablesJson,
      String mediaUrl);

  WhatsAppProvider getProvider();
}
