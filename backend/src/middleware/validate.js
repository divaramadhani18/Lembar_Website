const { HttpError } = require('../utils/http');

function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message
      }));
      return next(new HttpError(422, 'Data yang dikirim tidak valid.', errors));
    }

    if (source === 'body' || source === 'params') {
      req[source] = result.data;
    } else {
      req.validatedQuery = result.data;
    }

    return next();
  };
}

module.exports = validate;
