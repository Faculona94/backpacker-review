import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isDisposableEmail } from "./auth-rules";

describe("isDisposableEmail", () => {
  it("blocks listed temporary inboxes, any case", () => {
    assert.equal(isDisposableEmail("test@mailinator.com"), true);
    assert.equal(isDisposableEmail("Test@YOPMAIL.com"), true);
    assert.equal(isDisposableEmail("a@guerrillamail.com."), true);
  });

  it("blocks subdomains of listed domains", () => {
    assert.equal(isDisposableEmail("a@x.mailinator.com"), true);
  });

  it("lets regular inboxes in", () => {
    assert.equal(isDisposableEmail("someone@gmail.com"), false);
    assert.equal(isDisposableEmail("me@outlook.com.au"), false);
    // Que contenga el nombre no alcanza: tiene que ser el dominio.
    assert.equal(isDisposableEmail("me@notmailinator.com"), false);
  });

  it("ignores empty or malformed values", () => {
    assert.equal(isDisposableEmail(null), false);
    assert.equal(isDisposableEmail(""), false);
    assert.equal(isDisposableEmail("mailinator.com"), false);
  });
});
