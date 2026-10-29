// Business-rule failures carry a 4xx status so the user sees the reason;
// the error handler hides the message of anything that ends up as a 500.
export const fail = (message: string, statusCode = 400) => Object.assign(new Error(message), { statusCode });

export const forbidden = (message = 'Forbidden: Insufficient permissions') => fail(message, 403);
export const notFound = (message = 'Record not found') => fail(message, 404);
