package in.thebotcompany.sthcrm.dashboard.service;

import org.springframework.http.HttpStatus;

public class DashboardException extends RuntimeException {

  private final HttpStatus httpStatus;

  public DashboardException(String message) {
    super(message);
    this.httpStatus = HttpStatus.BAD_REQUEST;
  }

  public DashboardException(String message, HttpStatus httpStatus) {
    super(message);
    this.httpStatus = httpStatus;
  }

  public HttpStatus getHttpStatus() {
    return httpStatus;
  }
}
