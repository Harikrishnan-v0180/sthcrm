package in.thebotcompany.sthcrm.email.service;

import org.springframework.http.HttpStatus;

public class EmailException extends RuntimeException {

  private final HttpStatus httpStatus;

  public EmailException(String message) {
    super(message);
    this.httpStatus = HttpStatus.BAD_REQUEST;
  }

  public EmailException(String message, HttpStatus httpStatus) {
    super(message);
    this.httpStatus = httpStatus;
  }

  public HttpStatus getHttpStatus() {
    return httpStatus;
  }
}
