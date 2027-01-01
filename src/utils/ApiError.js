/** An expected error whose message is safe to show to the client. */
class ApiError extends Error {
  /**
   * @param {number} statusCode HTTP status
   * @param {string} message text for the user
   * @param {{ code?: string, details?: object[] }} [extra] code lets the client
   *   tell apart errors that share a status; details lists the invalid fields
   */
  constructor(statusCode, message, { code, details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

module.exports = ApiError;
