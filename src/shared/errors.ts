/**
 * Base application error with an optional status code.
 */
export class AppError extends Error {
  public readonly statusCode: number;

  /**
   * @param message Human-readable error message.
   * @param statusCode HTTP-friendly status code.
   * @returns AppError instance.
   */
  public constructor(message: string, statusCode = 500) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
  }
}

/**
 * Configuration error.
 */
export class ConfigurationError extends AppError {
  /**
   * @param message Human-readable error message.
   * @returns ConfigurationError instance.
   */
  public constructor(message: string) {
    super(message, 500);
  }
}

/**
 * Not found error.
 */
export class NotFoundError extends AppError {
  /**
   * @param message Human-readable error message.
   * @returns NotFoundError instance.
   */
  public constructor(message: string) {
    super(message, 404);
  }
}

/**
 * External service error.
 */
export class ExternalServiceError extends AppError {
  /**
   * @param message Human-readable error message.
   * @returns ExternalServiceError instance.
   */
  public constructor(message: string) {
    super(message, 502);
  }
}
