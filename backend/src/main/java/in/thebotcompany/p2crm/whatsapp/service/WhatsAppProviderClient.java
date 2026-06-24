package in.thebotcompany.p2crm.whatsapp.service;

import in.thebotcompany.p2crm.whatsapp.dto.SendMessageResult;
import in.thebotcompany.p2crm.whatsapp.entity.WhatsAppMessageType;
import in.thebotcompany.p2crm.whatsapp.entity.WhatsAppProvider;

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
