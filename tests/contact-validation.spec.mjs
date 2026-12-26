import assert from "node:assert/strict";
import test from "node:test";
import {
  getPhoneRegion,
  getPhoneCallingCode,
  getPhoneNumberError,
  getNationalPhoneNumber,
  isValidEmailAddress,
  normalizePhoneNumber,
  PHONE_COUNTRY_OPTIONS,
} from "../src/utils/contactValidation.js";

test("phone validation rejects invalid numbers and normalizes using clinic country", () => {
  const nigeriaRegion = getPhoneRegion("Nigeria");
  assert.equal(nigeriaRegion, "NG");
  assert.equal(getPhoneCallingCode(nigeriaRegion), "234");
  assert.equal(getNationalPhoneNumber("0803 123 4567", nigeriaRegion), "8031234567");
  assert.ok(PHONE_COUNTRY_OPTIONS.some((country) => country.region === "US"));
  assert.notEqual(getPhoneNumberError("000", nigeriaRegion), "");
  assert.notEqual(getPhoneNumberError("0000000000", nigeriaRegion), "");
  assert.notEqual(getPhoneNumberError("123-ABC-4567", nigeriaRegion), "");
  assert.notEqual(getPhoneNumberError("08031234567", "US"), "");
});

test("Nigerian local and international numbers normalize to E.164", () => {
  assert.equal(
    normalizePhoneNumber("0803 123 4567", "NG"),
    "+2348031234567",
  );
  assert.equal(
    normalizePhoneNumber("+234 803 123 4567", "NG"),
    "+2348031234567",
  );
});

test("email validation accepts valid addresses and rejects invalid ones", () => {
  assert.equal(isValidEmailAddress("patient@example.com"), true);
  assert.equal(isValidEmailAddress("patient@"), false);
  assert.equal(isValidEmailAddress(""), false);
});
