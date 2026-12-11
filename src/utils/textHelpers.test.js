import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  formatUzLocalInput,
  hasDuplicateUzPhone,
  isHashedSecret,
  isValidUzPhone,
  normalizeUzPhoneDigits,
  encodeSecret,
  verifySecret,
} from "./textHelpers.js";

describe("Uzbek phone normalization", () => {
  it("normalizes local and country-code formats to the same number", () => {
    assert.equal(normalizeUzPhoneDigits("90 123 45 67"), "901234567");
    assert.equal(normalizeUzPhoneDigits("+998 (90) 123-45-67"), "901234567");
    assert.equal(formatUzLocalInput("+998 (90) 123-45-67"), "90 123 45 67");
    assert.equal(formatUzLocalInput("998"), "");
  });

  describe("password storage", () => {
    it("uses salted PBKDF2 hashes and verifies them", async () => {
      const firstHash = await encodeSecret("strong passphrase");
      const secondHash = await encodeSecret("strong passphrase");

      assert.equal(isHashedSecret(firstHash), true);
      assert.notEqual(firstHash, secondHash);
      assert.equal(await verifySecret("strong passphrase", firstHash), true);
      assert.equal(await verifySecret("wrong", firstHash), false);
    });

    it("continues accepting legacy base64 values for migration", async () => {
      assert.equal(await verifySecret("admin123", "YWRtaW4xMjM="), true);
      assert.equal(await verifySecret("different", "YWRtaW4xMjM="), false);
    });

    it("rejects malformed PBKDF2 salt and hash lengths", async () => {
      assert.equal(
        await verifySecret("passphrase", "pbkdf2-sha256$310000$YQ==$YQ=="),
        false
      );
    });
  });

  it("rejects incomplete or extra digits instead of silently truncating", () => {
    assert.equal(isValidUzPhone("90 123 45 6"), false);
    assert.equal(isValidUzPhone("+998 90 123 45 678"), false);
  });

  it("detects duplicates across different phone formats and allows the edited row", () => {
    const customers = [
      { id: 1, phone: "+998 90 123 45 67" },
      { id: 2, phone: "91 234 56 78" },
    ];

    assert.equal(hasDuplicateUzPhone(customers, "90 123 45 67"), true);
    assert.equal(hasDuplicateUzPhone(customers, "90 123 45 67", 1), false);
    assert.equal(hasDuplicateUzPhone(customers, "93 345 67 89"), false);
  });
});
