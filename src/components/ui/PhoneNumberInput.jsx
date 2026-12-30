import React, { useEffect } from "react";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import {
  getNationalPhoneNumber,
  PHONE_COUNTRY_OPTIONS,
} from "../../utils/contactValidation";

export default function PhoneNumberInput({
  className = "",
  heightClassName = "h-11",
  disabled = false,
  error,
  icon: Icon,
  label,
  name,
  onChange,
  onCountryChange,
  region = "",
  required = false,
  showCountryCodeHint = true,
  value = "",
}) {
  const parsedValue = String(value).trim().startsWith("+")
    ? parsePhoneNumberFromString(value)
    : undefined;
  const internationalPhone = parsedValue?.isValid() ? parsedValue : undefined;
  const selectedRegion = internationalPhone?.country || region;
  const inputValue = internationalPhone?.nationalNumber || value;

  useEffect(() => {
    if (internationalPhone?.country && region !== internationalPhone.country) {
      onCountryChange?.(internationalPhone.country);
    }
  }, [internationalPhone?.country, onCountryChange, region]);

  const handleChange = (event) => {
    onChange?.({ target: { name, value: event.target.value } });
  };

  const handleBlur = () => {
    if (internationalPhone) {
      if (internationalPhone.country) {
        onCountryChange?.(internationalPhone.country);
      }
      onChange?.({
        target: { name, value: internationalPhone.nationalNumber },
      });
      return;
    }

    const nationalNumber = getNationalPhoneNumber(inputValue, selectedRegion);
    if (nationalNumber && nationalNumber !== inputValue) {
      onChange?.({ target: { name, value: nationalNumber } });
    }
  };

  const selectedCountry = PHONE_COUNTRY_OPTIONS.find(
    (country) => country.region === selectedRegion,
  );

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={`${name}-national-number`}
          className="mb-2 block text-sm font-medium text-slate-700"
        >
          {label}
          {required && (
            <span className="ml-1 text-red-600" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div className="flex w-full">
        <select
          aria-label="Country calling code"
          value={selectedRegion}
          onChange={(event) => {
            onCountryChange?.(event.target.value);
            if (internationalPhone) {
              onChange?.({
                target: { name, value: internationalPhone.nationalNumber },
              });
            }
          }}
          disabled={disabled}
          required={required}
          className={`${heightClassName} max-w-[132px] rounded-l-xl border border-r-0 border-surface-200 bg-white px-2 text-sm text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-50 ${
            error ? "border-red-500 focus-visible:ring-red-500" : ""
          }`}
          title={selectedCountry ? selectedCountry.name : "Select country code"}
        >
          <option value="">Code</option>
          {PHONE_COUNTRY_OPTIONS.map((country) => (
            <option key={country.region} value={country.region}>
              +{country.callingCode}
            </option>
          ))}
        </select>
        <div className="relative min-w-0 flex-1">
          {Icon && (
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <Icon size={18} />
            </div>
          )}
          <input
            id={`${name}-national-number`}
            name={name}
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            value={inputValue}
            onChange={handleChange}
            onBlur={handleBlur}
            required={required}
            disabled={disabled}
            pattern="[0-9(). -]+"
            maxLength={25}
            title="Enter the national number without its country code. A leading local trunk zero is removed when formatted."
            placeholder="National number"
            className={`flex ${heightClassName} w-full rounded-r-xl border border-surface-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-50 ${
              Icon ? "pl-10" : ""
            } ${error ? "border-red-500 focus-visible:ring-red-500" : ""} ${className}`}
          />
        </div>
      </div>
      {showCountryCodeHint && (
        <p className="mt-1 text-xs text-slate-500">
          Enter the number without its country code; the selected code is added automatically.
        </p>
      )}
      {error && <p className="mt-1 text-sm text-red-500">{error}</p>}
    </div>
  );
}
