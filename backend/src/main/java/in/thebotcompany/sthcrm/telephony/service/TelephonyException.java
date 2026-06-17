package in.thebotcompany.sthcrm.telephony.service;

import org.springframework.http.HttpStatus;

public class TelephonyException extends RuntimeException {

  private final HttpStatus httpStatus;

  public TelephonyException(String message) {
    super(message);
    this.httpStatus = HttpStatus.BAD_REQUEST;
  }

  public TelephonyException(String message, HttpStatus httpStatus) {
    super(message);
    this.httpStatus = httpStatus;
  }

  public HttpStatus getHttpStatus() {
    return httpStatus;
  }
}
