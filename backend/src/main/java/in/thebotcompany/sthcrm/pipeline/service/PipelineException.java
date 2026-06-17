package in.thebotcompany.sthcrm.pipeline.service;

import org.springframework.http.HttpStatus;

public class PipelineException extends RuntimeException {

  private final HttpStatus httpStatus;

  public PipelineException(String message) {
    super(message);
    this.httpStatus = HttpStatus.BAD_REQUEST;
  }

  public PipelineException(String message, HttpStatus httpStatus) {
    super(message);
    this.httpStatus = httpStatus;
  }

  public HttpStatus getHttpStatus() {
    return httpStatus;
  }
}
