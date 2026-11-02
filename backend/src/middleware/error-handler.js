export function notFoundHandler(_request, _response, next) {
  const error = new Error('Resource not found.');
  error.statusCode = 404;
  next(error);
}

export function errorHandler(error, _request, response, _next) {
  const statusCode = Number.isInteger(error.statusCode)
    ? error.statusCode
    : error.name === 'MulterError' || error.message?.includes('image')
      ? 400
      : 500;
  const message = statusCode >= 500 ? 'Internal server error.' : error.message;

  response.status(statusCode).json({
    success: false,
    message,
    errors: Array.isArray(error.errors) ? error.errors : [],
  });
}