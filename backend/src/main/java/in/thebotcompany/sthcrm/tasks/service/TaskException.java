package in.thebotcompany.sthcrm.tasks.service;

import org.springframework.http.HttpStatus;

public class TaskException extends RuntimeException {

  private final HttpStatus httpStatus;

  public TaskException(String message) {
    super(message);
    this.httpStatus = HttpStatus.BAD_REQUEST;
  }

  public TaskException(String message, HttpStatus httpStatus) {
    super(message);
    this.httpStatus = httpStatus;
  }

  public HttpStatus getHttpStatus() {
    return httpStatus;
  }
}
