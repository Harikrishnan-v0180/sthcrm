package in.thebotcompany.sthcrm.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.DirectExchange;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.rabbit.config.SimpleRabbitListenerContainerFactory;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMQConfig {

  public static final String LEAD_INTAKE_QUEUE = "lead.intake.queue";
  public static final String LEAD_INTAKE_EXCHANGE = "lead.intake.exchange";
  public static final String LEAD_INTAKE_ROUTING_KEY = "lead.intake";

  public static final String NOTIFICATION_QUEUE = "notification.queue";
  public static final String NOTIFICATION_EXCHANGE = "notification.exchange";
  public static final String NOTIFICATION_ROUTING_KEY = "notification.send";

  public static final String TELEPHONY_QUEUE = "telephony.webhook.queue";
  public static final String TELEPHONY_EXCHANGE = "telephony.webhook.exchange";
  public static final String TELEPHONY_ROUTING_KEY = "telephony.webhook";

  public static final String WHATSAPP_SEND_QUEUE = "whatsapp.send.queue";
  public static final String WHATSAPP_SEND_EXCHANGE = "whatsapp.send.exchange";
  public static final String WHATSAPP_SEND_ROUTING_KEY = "whatsapp.send";

  public static final String WHATSAPP_WEBHOOK_QUEUE = "whatsapp.webhook.queue";
  public static final String WHATSAPP_WEBHOOK_EXCHANGE = "whatsapp.webhook.exchange";
  public static final String WHATSAPP_WEBHOOK_ROUTING_KEY = "whatsapp.webhook";

  public static final String EMAIL_SEND_QUEUE = "email.send.queue";
  public static final String EMAIL_SEND_EXCHANGE = "email.send.exchange";
  public static final String EMAIL_SEND_ROUTING_KEY = "email.send";

  public static final String EMAIL_WEBHOOK_QUEUE = "email.webhook.queue";
  public static final String EMAIL_WEBHOOK_EXCHANGE = "email.webhook.exchange";
  public static final String EMAIL_WEBHOOK_ROUTING_KEY = "email.webhook";

  public static final String TRANSCRIPTION_QUEUE = "transcription.process.queue";
  public static final String TRANSCRIPTION_EXCHANGE = "transcription.process.exchange";
  public static final String TRANSCRIPTION_ROUTING_KEY = "transcription.process";

  public static final String ANALYSIS_QUEUE = "analysis.process.queue";
  public static final String ANALYSIS_EXCHANGE = "analysis.process.exchange";
  public static final String ANALYSIS_ROUTING_KEY = "analysis.process";

  public static final String LEAD_SCORING_QUEUE = "lead.scoring.queue";
  public static final String LEAD_SCORING_EXCHANGE = "lead.scoring.exchange";
  public static final String LEAD_SCORING_ROUTING_KEY = "lead.scoring";

  public static final String KB_INDEXING_QUEUE = "kb.indexing.queue";
  public static final String KB_INDEXING_EXCHANGE = "kb.indexing.exchange";
  public static final String KB_INDEXING_ROUTING_KEY = "kb.indexing";

  public static final String ROLEPLAY_EVALUATION_QUEUE = "roleplay.evaluation.queue";
  public static final String ROLEPLAY_EVALUATION_EXCHANGE = "roleplay.evaluation.exchange";
  public static final String ROLEPLAY_EVALUATION_ROUTING_KEY = "roleplay.evaluation";

  @Bean
  public Queue leadIntakeQueue() {
    return new Queue(LEAD_INTAKE_QUEUE, true);
  }

  @Bean
  public DirectExchange leadIntakeExchange() {
    return new DirectExchange(LEAD_INTAKE_EXCHANGE);
  }

  @Bean
  public Binding leadIntakeBinding(Queue leadIntakeQueue, DirectExchange leadIntakeExchange) {
    return BindingBuilder.bind(leadIntakeQueue)
        .to(leadIntakeExchange)
        .with(LEAD_INTAKE_ROUTING_KEY);
  }

  @Bean
  public Queue notificationQueue() {
    return new Queue(NOTIFICATION_QUEUE, true);
  }

  @Bean
  public DirectExchange notificationExchange() {
    return new DirectExchange(NOTIFICATION_EXCHANGE);
  }

  @Bean
  public Binding notificationBinding(
      Queue notificationQueue, DirectExchange notificationExchange) {
    return BindingBuilder.bind(notificationQueue)
        .to(notificationExchange)
        .with(NOTIFICATION_ROUTING_KEY);
  }

  @Bean
  public Queue telephonyQueue() {
    return new Queue(TELEPHONY_QUEUE, true);
  }

  @Bean
  public DirectExchange telephonyExchange() {
    return new DirectExchange(TELEPHONY_EXCHANGE);
  }

  @Bean
  public Binding telephonyBinding(Queue telephonyQueue, DirectExchange telephonyExchange) {
    return BindingBuilder.bind(telephonyQueue)
        .to(telephonyExchange)
        .with(TELEPHONY_ROUTING_KEY);
  }

  @Bean
  public Queue whatsappSendQueue() {
    return new Queue(WHATSAPP_SEND_QUEUE, true);
  }

  @Bean
  public DirectExchange whatsappSendExchange() {
    return new DirectExchange(WHATSAPP_SEND_EXCHANGE);
  }

  @Bean
  public Binding whatsappSendBinding(Queue whatsappSendQueue, DirectExchange whatsappSendExchange) {
    return BindingBuilder.bind(whatsappSendQueue)
        .to(whatsappSendExchange)
        .with(WHATSAPP_SEND_ROUTING_KEY);
  }

  @Bean
  public Queue whatsappWebhookQueue() {
    return new Queue(WHATSAPP_WEBHOOK_QUEUE, true);
  }

  @Bean
  public DirectExchange whatsappWebhookExchange() {
    return new DirectExchange(WHATSAPP_WEBHOOK_EXCHANGE);
  }

  @Bean
  public Binding whatsappWebhookBinding(
      Queue whatsappWebhookQueue, DirectExchange whatsappWebhookExchange) {
    return BindingBuilder.bind(whatsappWebhookQueue)
        .to(whatsappWebhookExchange)
        .with(WHATSAPP_WEBHOOK_ROUTING_KEY);
  }

  @Bean
  public Queue emailSendQueue() {
    return new Queue(EMAIL_SEND_QUEUE, true);
  }

  @Bean
  public DirectExchange emailSendExchange() {
    return new DirectExchange(EMAIL_SEND_EXCHANGE);
  }

  @Bean
  public Binding emailSendBinding(Queue emailSendQueue, DirectExchange emailSendExchange) {
    return BindingBuilder.bind(emailSendQueue)
        .to(emailSendExchange)
        .with(EMAIL_SEND_ROUTING_KEY);
  }

  @Bean
  public Queue emailWebhookQueue() {
    return new Queue(EMAIL_WEBHOOK_QUEUE, true);
  }

  @Bean
  public DirectExchange emailWebhookExchange() {
    return new DirectExchange(EMAIL_WEBHOOK_EXCHANGE);
  }

  @Bean
  public Binding emailWebhookBinding(
      Queue emailWebhookQueue, DirectExchange emailWebhookExchange) {
    return BindingBuilder.bind(emailWebhookQueue)
        .to(emailWebhookExchange)
        .with(EMAIL_WEBHOOK_ROUTING_KEY);
  }

  @Bean
  public Queue transcriptionQueue() {
    return new Queue(TRANSCRIPTION_QUEUE, true);
  }

  @Bean
  public DirectExchange transcriptionExchange() {
    return new DirectExchange(TRANSCRIPTION_EXCHANGE);
  }

  @Bean
  public Binding transcriptionBinding(
      Queue transcriptionQueue, DirectExchange transcriptionExchange) {
    return BindingBuilder.bind(transcriptionQueue)
        .to(transcriptionExchange)
        .with(TRANSCRIPTION_ROUTING_KEY);
  }

  @Bean
  public Queue analysisQueue() {
    return new Queue(ANALYSIS_QUEUE, true);
  }

  @Bean
  public DirectExchange analysisExchange() {
    return new DirectExchange(ANALYSIS_EXCHANGE);
  }

  @Bean
  public Binding analysisBinding(Queue analysisQueue, DirectExchange analysisExchange) {
    return BindingBuilder.bind(analysisQueue)
        .to(analysisExchange)
        .with(ANALYSIS_ROUTING_KEY);
  }

  @Bean
  public Queue leadScoringQueue() {
    return new Queue(LEAD_SCORING_QUEUE, true);
  }

  @Bean
  public DirectExchange leadScoringExchange() {
    return new DirectExchange(LEAD_SCORING_EXCHANGE);
  }

  @Bean
  public Binding leadScoringBinding(Queue leadScoringQueue, DirectExchange leadScoringExchange) {
    return BindingBuilder.bind(leadScoringQueue)
        .to(leadScoringExchange)
        .with(LEAD_SCORING_ROUTING_KEY);
  }

  @Bean
  public Queue kbIndexingQueue() {
    return new Queue(KB_INDEXING_QUEUE, true);
  }

  @Bean
  public DirectExchange kbIndexingExchange() {
    return new DirectExchange(KB_INDEXING_EXCHANGE);
  }

  @Bean
  public Binding kbIndexingBinding(Queue kbIndexingQueue, DirectExchange kbIndexingExchange) {
    return BindingBuilder.bind(kbIndexingQueue)
        .to(kbIndexingExchange)
        .with(KB_INDEXING_ROUTING_KEY);
  }

  @Bean
  public Queue roleplayEvaluationQueue() {
    return new Queue(ROLEPLAY_EVALUATION_QUEUE, true);
  }

  @Bean
  public DirectExchange roleplayEvaluationExchange() {
    return new DirectExchange(ROLEPLAY_EVALUATION_EXCHANGE);
  }

  @Bean
  public Binding roleplayEvaluationBinding(
      Queue roleplayEvaluationQueue, DirectExchange roleplayEvaluationExchange) {
    return BindingBuilder.bind(roleplayEvaluationQueue)
        .to(roleplayEvaluationExchange)
        .with(ROLEPLAY_EVALUATION_ROUTING_KEY);
  }

  @Bean
  public Jackson2JsonMessageConverter jackson2JsonMessageConverter(ObjectMapper objectMapper) {
    return new Jackson2JsonMessageConverter(objectMapper);
  }

  @Bean
  public RabbitTemplate rabbitTemplate(
      ConnectionFactory connectionFactory, Jackson2JsonMessageConverter converter) {
    RabbitTemplate template = new RabbitTemplate(connectionFactory);
    template.setMessageConverter(converter);
    return template;
  }

  @Bean
  public SimpleRabbitListenerContainerFactory rabbitListenerContainerFactory(
      ConnectionFactory connectionFactory, Jackson2JsonMessageConverter converter) {
    SimpleRabbitListenerContainerFactory factory = new SimpleRabbitListenerContainerFactory();
    factory.setConnectionFactory(connectionFactory);
    factory.setMessageConverter(converter);
    // Retry every 30 s when RabbitMQ is unavailable (default is 5 s — too noisy in local dev)
    factory.setRecoveryInterval(30_000L);
    return factory;
  }
}
