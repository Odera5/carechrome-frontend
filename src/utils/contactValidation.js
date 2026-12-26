import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
} from "libphonenumber-js";
import { COUNTRIES } from "../constants/countries.js";

const supportedRegions = new Set(getCountries());

const regionFromFlag = (flag) => {
  // Country flag emoji encode the two-letter region used by libphonenumber-js.
  const indicators = Array.from(flag || "")
    .map((character) => character.codePointAt(0))
    .filter((codePoint) => codePoint >= 0x1f1e6 && codePoint <= 0x1f1ff);

  if (indicators.length !== 2) return "";
  return indicators
    .map((codePoint) => String.fromCharCode(codePoint - 0x1f1e6 + 65))
    .join("");
};

export const PHONE_COUNTRY_OPTIONS = COUNTRIES.flatMap((country) => {
  const region = regionFromFlag(country.flag);
  if (!supportedRegions.has(region)) return [];

  return [
    {
      ...country,
      region,
      callingCode: getCountryCallingCode(region),
    },
  ];
});

export function getPhoneRegion(country) {
  const value = String(country || "").trim();
  if (/^[a-z]{2}$/i.test(value)) {
    const region = value.toUpperCase();
    return supportedRegions.has(region) ? region : "";
  }

  const selectedCountry = PHONE_COUNTRY_OPTIONS.find(
    (item) => item.name.toLowerCase() === value.toLowerCase(),
  );
  return selectedCountry?.region || "";
}

export function getPhoneCallingCode(region) {
  return (
    PHONE_COUNTRY_OPTIONS.find((country) => country.region === region)
      ?.callingCode || ""
  );
}

const parseValidPhoneNumber = (value, defaultCountry) => {
  const phone = String(value ?? "").trim();
  if (!phone) return undefined;

  const parsed = parsePhoneNumberFromString(phone, defaultCountry || undefined);
  return parsed?.isValid() ? parsed : undefined;
};

export function getPhoneNumberError(value, defaultCountry) {
  if (!String(value ?? "").trim()) return "Phone number is required.";
  if (!parseValidPhoneNumber(value, defaultCountry)) {
    return defaultCountry
      ? "Enter a valid phone number for the clinic's country."
      : "Enter a valid international phone number with a country code.";
  }
  return "";
}

export function normalizePhoneNumber(value, defaultCountry) {
  return parseValidPhoneNumber(value, defaultCountry)?.number || "";
}

export function getNationalPhoneNumber(value, defaultCountry) {
  return parseValidPhoneNumber(value, defaultCountry)?.nationalNumber || "";
}

export function isValidEmailAddress(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? "").trim());
}
