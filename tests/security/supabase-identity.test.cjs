/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const { toSupabaseProviderIdentity } = require("../../.security-build/security/supabase-identity.js");

const issuer = "https://example-project.supabase.co/auth/v1";

test("maps verified issuer and subject to the stable provider identity", () => {
  assert.deepEqual(
    toSupabaseProviderIdentity({ iss: issuer, sub: "auth-user-123", email: "guest@example.com" }, issuer),
    { issuer, subject: "auth-user-123" },
  );
});

test("rejects a token issued by a different Supabase project", () => {
  assert.equal(
    toSupabaseProviderIdentity({ iss: "https://other-project.supabase.co/auth/v1", sub: "auth-user-123" }, issuer),
    null,
  );
});

test("rejects missing or blank subjects", () => {
  assert.equal(toSupabaseProviderIdentity({ iss: issuer }, issuer), null);
  assert.equal(toSupabaseProviderIdentity({ iss: issuer, sub: "   " }, issuer), null);
});

test("rejects absent claims and issuer mismatch", () => {
  assert.equal(toSupabaseProviderIdentity(null, issuer), null);
  assert.equal(toSupabaseProviderIdentity({ sub: "auth-user-123" }, issuer), null);
});
