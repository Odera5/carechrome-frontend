import assert from "node:assert/strict";
import test from "node:test";
import { getLatestAllowedDateOfBirth } from "../src/utils/dateOfBirth.js";

test("latest allowed birth date is one year ago", () => {
  assert.equal(
    getLatestAllowedDateOfBirth(new Date(2026, 11, 26)),
    "2025-12-26",
  );
});

test("latest allowed birth date clamps leap day to the prior month's last day", () => {
  assert.equal(
    getLatestAllowedDateOfBirth(new Date(2024, 1, 29)),
    "2023-02-28",
  );
});
