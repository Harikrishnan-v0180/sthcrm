package in.thebotcompany.sthcrm.cp.service;

import org.springframework.http.HttpStatus;

public class ChannelPartnerException extends RuntimeException {

  private final HttpStatus httpStatus;

  public ChannelPartnerException(String message) {
    super(message);
    this.httpStatus = HttpStatus.BAD_REQUEST;
  }

  public ChannelPartnerException(String message, HttpStatus httpStatus) {
    super(message);
    this.httpStatus = httpStatus;
  }

  public HttpStatus getHttpStatus() {
    return httpStatus;
  }
}
