const notFound = (req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || (res.statusCode !== 200 ? res.statusCode : 500);
  let message = err.message || "Internal Server Error";
  let errors = err.errors || [];

  // Mongoose: invalid ObjectId (e.g. /api/users/abc)
  if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid ID format.";
  }

  // Mongoose: schema validation failed
  if (err.name === "ValidationError" && err.errors) {
    statusCode = 400;
    message = "Validation failed.";
    errors = Object.values(err.errors).map((item) => item.message);
  }

  // MongoDB: duplicate unique value (e.g. email already used)
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || "value";
    message = `A record with this ${field} already exists.`;
  }

  // Bad JSON body sent by the client
  if (err.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Invalid JSON in request body.";
  }

  res.status(statusCode).json({
    success: false,
    message,
    errors,
    ...(process.env.NODE_ENV === "development" && {
      stack: err.stack,
    }),
  });
};

module.exports = { notFound, errorHandler };