package in.thebotcompany.sthcrm.whatsapp.service;

import org.springframework.http.HttpStatus;

public class WhatsAppException extends RuntimeException {

  private final HttpStatus httpStatus;

  public WhatsAppException(String message) {
    super(message);
    this.httpStatus = HttpStatus.BAD_REQUEST;
  }

  public WhatsAppException(String message, HttpStatus httpStatus) {
    super(message);
    this.httpStatus = httpStatus;
  }

  public HttpStatus getHttpStatus() {
    return httpStatus;
  }
}
