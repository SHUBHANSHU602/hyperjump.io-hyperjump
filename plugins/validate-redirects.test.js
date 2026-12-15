import { test } from "node:test";
import assert from "node:assert/strict";
import { validateRedirects } from "./validate-redirects.js";

const pages = new Set([
  "/cli",
  "/json-pointer",
  "/json-pointer/install",
  "/openapi"
]);

const check = (redirects) => validateRedirects(
  redirects,
  (path) => pages.has(path),
  (path) => path.startsWith("/openapi/")
);

test("accepts an existing destination", () => {
  assert.deepEqual(
    check({ "/old": "/cli/" }),
    { errors: [], warnings: [] }
  );
});

test("rejects a missing destination", () => {
  const result = check({
    "/old": "/json-pointer/missing/"
  });

  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0], /\/json-pointer\/missing/);
});

test("warns for unavailable placeholder documentation", () => {
  const result = check({
    "/old": "/openapi/linting/rules/example/"
  });

  assert.equal(result.errors.length, 0);
  assert.equal(result.warnings.length, 1);
});

test("accepts a redirect chain with a valid destination", () => {
  assert.deepEqual(
    check({
      "/old": "/intermediate/",
      "/intermediate": "/cli/"
    }),
    { errors: [], warnings: [] }
  );
});

test("rejects a redirect chain with a missing destination", () => {
  const result = check({
    "/old": "/intermediate/",
    "/intermediate": "/missing/"
  });

  assert.ok(result.errors.length > 0);
});

test("detects circular redirects", () => {
  const result = check({
    "/first": "/second/",
    "/second": "/first/"
  });

  assert.equal(result.errors.length, 2);
  assert.match(result.errors[0], /cycle/i);
});

test("detects self redirects", () => {
  const result = check({
    "/old": "/old/"
  });

  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0], /cycle/i);
});

test("normalizes trailing slashes", () => {
  assert.deepEqual(
    check({
      "/old/": "/json-pointer/install/"
    }),
    { errors: [], warnings: [] }
  );
});

test("accepts an empty redirect configuration", () => {
  assert.deepEqual(
    check({}),
    { errors: [], warnings: [] }
  );
});
