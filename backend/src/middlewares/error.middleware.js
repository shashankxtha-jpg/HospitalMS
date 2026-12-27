function notFound(req, res, next) {
  const error = new Error(`Route ${req.method} ${req.originalUrl} was not found`);
  error.statusCode = 404;
  next(error);
}

function errorHandler(error, req, res, next) {
  let statusCode = error.statusCode || error.status || 500;
  let message = error.message || 'Internal server error';

  if (error.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Request body must contain valid JSON';
  }

  if (error.code === '23505') {
    statusCode = 409;
    message = 'A record with that value already exists';
  }

  if (error.code === '23503') {
    statusCode = 400;
    message = 'This record is linked to data that does not exist';
  }

  if (statusCode === 500) {
    message = 'Internal server error';
  }

  if (statusCode >= 500) {
    console.error(error);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(error.errors && { errors: error.errors }),
  });
}

module.exports = { notFound, errorHandler };
