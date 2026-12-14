/**
 * Http — test helper.
 *
 * Shared fixtures keep tests focused on the behavior under test while preserving the same request and queue contracts used by production code.
 */

export const asyncRoute = (handler) => (req, res) => handler(req, res);

export function mockResponse() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}
