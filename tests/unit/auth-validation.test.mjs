import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { emailSchema, indianPhoneSchema } from "../../src/lib/validation.ts";

describe("Registration Phone Number Standard Validation", () => {
  it("accepts valid 10-digit Indian mobile numbers starting with 6-9", () => {
    for (const phone of ["9876543210", "8123456789", "7001234567", "6543210987"]) {
      const result = indianPhoneSchema.safeParse(phone);
      assert.equal(result.success, true, `Expected ${phone} to be valid`);
    }
  });

  it("rejects alphabets, symbols, or mixed alphanumeric values", () => {
    for (const phone of ["98765abcde", "abcdefghij", "98765-4321", "+919876543210", "98765 43210"]) {
      const result = indianPhoneSchema.safeParse(phone);
      assert.equal(result.success, false, `Expected ${phone} to be rejected`);
    }
  });

  it("rejects numbers that do not start with 6, 7, 8, or 9 or have wrong length", () => {
    for (const phone of ["5876543210", "0123456789", "1234567890", "987654321", "98765432101"]) {
      const result = indianPhoneSchema.safeParse(phone);
      assert.equal(result.success, false, `Expected ${phone} to be rejected`);
    }
  });

  it("rejects repeated single-digit dummy numbers", () => {
    for (const phone of ["9999999999", "8888888888", "7777777777", "6666666666"]) {
      const result = indianPhoneSchema.safeParse(phone);
      assert.equal(result.success, false, `Expected ${phone} to be rejected`);
    }
  });
});

describe("Registration Email Standard Validation", () => {
  it("accepts and normalizes valid email addresses", () => {
    const result = emailSchema.safeParse("  Ananya.Deshmukh@Example.IN  ");
    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data, "ananya.deshmukh@example.in");
    }
  });

  it("rejects malformed emails without valid domain or TLD", () => {
    for (const email of ["not-an-email", "user@localhost", "user@domain.c", "user name@example.com"]) {
      const result = emailSchema.safeParse(email);
      assert.equal(result.success, false, `Expected ${email} to be rejected`);
    }
  });
});
