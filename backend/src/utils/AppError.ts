export class AppError extends Error {
  public readonly status: number;
  public readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
    Object.setPrototypeOf(this, AppError.prototype);
  }

  static badRequest(msg: string, code?: string) { return new AppError(400, msg, code); }
  static unauthorized(msg = "Unauthorized") { return new AppError(401, msg, "UNAUTHORIZED"); }
  static forbidden(msg = "Access denied") { return new AppError(403, msg, "FORBIDDEN"); }
  static notFound(msg = "Not found") { return new AppError(404, msg, "NOT_FOUND"); }
  static conflict(msg: string, code?: string) { return new AppError(409, msg, code); }
  static unavailable(msg: string, code = "SERVICE_UNAVAILABLE") { return new AppError(503, msg, code); }
}
