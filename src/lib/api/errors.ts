export type ApiErrorStatus = 400 | 401 | 402 | 403 | 404 | 409 | 422 | 500;

/**
 * Error terstruktur untuk service layer dan API Route Handler.
 */
export class AppError extends Error {
  constructor(
    public readonly status: ApiErrorStatus,
    public readonly code: string,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
  }
}
