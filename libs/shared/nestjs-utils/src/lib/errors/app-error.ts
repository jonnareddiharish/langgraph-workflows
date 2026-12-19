import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * An error with a machine-readable code, such as RUN_IN_PROGRESS.
 * The global exception filter turns it into the standard error shape.
 */
export class AppError extends HttpException {
  constructor(
    readonly code: string,
    message: string,
    status: HttpStatus = HttpStatus.BAD_REQUEST
  ) {
    super({ code, message }, status);
  }
}
