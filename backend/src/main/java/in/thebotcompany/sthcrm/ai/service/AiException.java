package in.thebotcompany.sthcrm.ai.service;

import org.springframework.http.HttpStatus;

public class AiException extends RuntimeException {

  private final HttpStatus status;

  public AiException(String message, HttpStatus status) {
    super(message);
    this.status = status;
  }

  public HttpStatus getStatus() {
    return status;
  }
}
