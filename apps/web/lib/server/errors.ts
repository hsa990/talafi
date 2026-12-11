export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
    public fieldErrors?: Record<string, string>,
  ) {
    super(message);
  }
}
export const notFound = (what = 'Resource') => new AppError('NOT_FOUND', `${what} not found`, 404);
export const forbidden = (msg = 'You do not have permission for this action') => new AppError('FORBIDDEN', msg, 403);
export const conflict = (msg: string, code = 'CONFLICT') => new AppError(code, msg, 409);
export const invalid = (msg: string, fieldErrors?: Record<string, string>, code = 'VALIDATION_FAILED') => new AppError(code, msg, 422, fieldErrors);
