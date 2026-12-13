export function validate(target, schema) {
  return (request, _response, next) => {
    const source = request[target];
    const normalized = target === 'body' && source && typeof source === 'object' && !Array.isArray(source)
      ? Object.fromEntries(Object.entries(source).map(([key, value]) => [
        key.length > 0 ? `${key[0].toLowerCase()}${key.slice(1)}` : key,
        value,
      ]))
      : source;
    const result = schema.safeParse(normalized);
    if (!result.success) {
      const error = new Error('Validation failed.');
      error.statusCode = 400;
      error.errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(error);
    }

    request.validated ??= {};
    request.validated[target] = result.data;
    next();
  };
}