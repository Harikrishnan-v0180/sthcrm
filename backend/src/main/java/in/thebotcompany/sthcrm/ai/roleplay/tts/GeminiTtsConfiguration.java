package in.thebotcompany.sthcrm.ai.roleplay.tts;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(GeminiTtsProperties.class)
public class GeminiTtsConfiguration {}
