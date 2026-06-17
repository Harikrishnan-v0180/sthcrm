package in.thebotcompany.sthcrm.notifications.service;

import org.springframework.http.HttpStatus;

public class NotificationException extends RuntimeException {

  private final HttpStatus httpStatus;

  public NotificationException(String message) {
    super(message);
    this.httpStatus = HttpStatus.BAD_REQUEST;
  }

  public NotificationException(String message, HttpStatus httpStatus) {
    super(message);
    this.httpStatus = httpStatus;
  }

  public HttpStatus getHttpStatus() {
    return httpStatus;
  }
}
