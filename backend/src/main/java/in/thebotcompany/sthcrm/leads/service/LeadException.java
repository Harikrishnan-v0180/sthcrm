package in.thebotcompany.sthcrm.leads.service;

import org.springframework.http.HttpStatus;

public class LeadException extends RuntimeException {

  private final HttpStatus httpStatus;

  public LeadException(String message) {
    super(message);
    this.httpStatus = HttpStatus.BAD_REQUEST;
  }

  public LeadException(String message, HttpStatus httpStatus) {
    super(message);
    this.httpStatus = httpStatus;
  }

  public HttpStatus getHttpStatus() {
    return httpStatus;
  }
}
