const test = require("node:test");
const assert = require("node:assert/strict");
const { parsePageQuery } = require("../src/middleware/validate");

function createResponse() {
  let statusCode;
  let body;
  return {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      return { statusCode, body };
    },
  };
}

test("parsePageQuery accepts missing and positive integer pages", () => {
  assert.deepEqual(parsePageQuery({ query: {} }, createResponse()), { valid: true, value: 1 });
  assert.deepEqual(parsePageQuery({ query: { page: "25" } }, createResponse()), { valid: true, value: 25 });
});

test("parsePageQuery rejects invalid and excessive pages", () => {
  for (const page of ["0", "-1", "1.5", "abc", "Infinity", "10001"]) {
    const response = createResponse();
    const result = parsePageQuery({ query: { page } }, response);
    assert.equal(result.valid, false);
    assert.equal(result.response.statusCode, 400);
  }
});
