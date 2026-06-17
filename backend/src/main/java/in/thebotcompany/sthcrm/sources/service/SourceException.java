package in.thebotcompany.sthcrm.sources.service;

import org.springframework.http.HttpStatus;

public class SourceException extends RuntimeException {

  private final HttpStatus httpStatus;

  public SourceException(String message) {
    super(message);
    this.httpStatus = HttpStatus.BAD_REQUEST;
  }

  public SourceException(String message, HttpStatus httpStatus) {
    super(message);
    this.httpStatus = httpStatus;
  }

  public HttpStatus getHttpStatus() {
    return httpStatus;
  }
}
