package in.thebotcompany.sthcrm.projects.service;

import org.springframework.http.HttpStatus;

public class ProjectException extends RuntimeException {

  private final HttpStatus httpStatus;

  public ProjectException(String message) {
    super(message);
    this.httpStatus = HttpStatus.BAD_REQUEST;
  }

  public ProjectException(String message, HttpStatus httpStatus) {
    super(message);
    this.httpStatus = httpStatus;
  }

  public HttpStatus getHttpStatus() {
    return httpStatus;
  }
}
