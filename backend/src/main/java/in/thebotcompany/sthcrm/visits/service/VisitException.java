package in.thebotcompany.sthcrm.visits.service;

import org.springframework.http.HttpStatus;

public class VisitException extends RuntimeException {

  private final HttpStatus httpStatus;

  public VisitException(String message) {
    super(message);
    this.httpStatus = HttpStatus.BAD_REQUEST;
  }

  public VisitException(String message, HttpStatus httpStatus) {
    super(message);
    this.httpStatus = httpStatus;
  }

  public HttpStatus getHttpStatus() {
    return httpStatus;
  }
}
