export function notFoundHandler(_request, _response, next) {
  const error = new Error('Resource not found.');
  error.statusCode = 404;
  next(error);
}

export function errorHandler(error, _request, response, next) {
  if (response.headersSent) {
    console.error('API error occurred after response headers were sent.', error);
    return next(error);
  }

  const candidateStatus = error.statusCode ?? error.status;
  const statusCode = Number.isInteger(candidateStatus) && candidateStatus >= 400 && candidateStatus <= 599
    ? candidateStatus
    : error.name === 'MulterError'
      ? error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
      : 500;
  const message = statusCode >= 500
    ? 'Internal server error.'
    : error.type === 'entity.parse.failed'
      ? 'Invalid JSON request body.'
      : error.message;

  if (statusCode >= 500) console.error('Unhandled API request error.', error);

  response.status(statusCode).json({
    success: false,
    message: message || 'Request failed.',
    errors: Array.isArray(error.errors) ? error.errors : [],
  });
}