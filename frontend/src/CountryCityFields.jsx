import React, { useState, useEffect } from 'react';
import SelectField from './SelectField.jsx';
import {
  COUNTRY_NAMES,
  OTHER_OPTION,
  getCitiesForCountry,
  getCityOptionsForCountry,
  inferCountryForCity,
  isKnownCountry
} from './locationData.js';

export default function CountryCityFields({
  countryLabel,
  cityLabel,
  countryName,
  cityName,
  countryValue,
  cityValue,
  onFieldChange
}) {
  const effectiveCountry = countryValue || inferCountryForCity(cityValue);
  const countryIsCustom = Boolean(countryValue) && !isKnownCountry(countryValue);

  const [customCountryMode, setCustomCountryMode] = useState(
    () => countryValue === OTHER_OPTION || countryIsCustom
  );
  const [customCityMode, setCustomCityMode] = useState(false);

  useEffect(() => {
    if (countryValue && !isKnownCountry(countryValue)) {
      setCustomCountryMode(true);
    }
  }, [countryValue]);

  const selectedCountryDropdownValue = customCountryMode ? OTHER_OPTION : effectiveCountry;
  const cityOptions = customCountryMode
    ? [OTHER_OPTION]
    : getCityOptionsForCountry(effectiveCountry, customCityMode ? '' : cityValue);

  const emitChange = (name, value) => {
    onFieldChange({ target: { name, value } });
  };

  const handleCountrySelect = (e) => {
    const nextCountry = e.target.value;
    if (nextCountry === OTHER_OPTION) {
      setCustomCountryMode(true);
      setCustomCityMode(true);
      emitChange(countryName, '');
      emitChange(cityName, '');
      return;
    }
    setCustomCountryMode(false);
    setCustomCityMode(false);
    emitChange(countryName, nextCountry);
    const nextCities = getCitiesForCountry(nextCountry);
    if (cityValue && !nextCities.includes(cityValue)) {
      emitChange(cityName, '');
    }
  };

  const handleCitySelect = (e) => {
    const nextCity = e.target.value;
    if (nextCity === OTHER_OPTION) {
      setCustomCityMode(true);
      emitChange(cityName, '');
      return;
    }
    setCustomCityMode(false);
    emitChange(cityName, nextCity);
  };

  return (
    <>
      <div className="space-y-1.5">
        <label className="block text-sm font-semibold text-[#333333]">{countryLabel}</label>
        <SelectField
          name={countryName}
          value={selectedCountryDropdownValue}
          onChange={handleCountrySelect}
        >
          {COUNTRY_NAMES.map((country) => (
            <option key={country} value={country}>{country}</option>
          ))}
        </SelectField>
        {customCountryMode && (
          <input
            type="text"
            name={countryName}
            value={countryValue === OTHER_OPTION ? '' : (countryValue || '')}
            onChange={(e) => emitChange(countryName, e.target.value)}
            placeholder="Ülke adını yazınız"
            className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-[#333333] focus:outline-none focus:ring-2 focus:ring-[#003366]"
          />
        )}
      </div>

      <div className="space-y-1.5">
        <label className="block text-sm font-semibold text-[#333333]">{cityLabel}</label>
        {customCountryMode ? (
          <input
            type="text"
            name={cityName}
            value={cityValue === OTHER_OPTION ? '' : (cityValue || '')}
            onChange={(e) => emitChange(cityName, e.target.value)}
            placeholder="Şehir / eyalet adını yazınız"
            className="w-full rounded border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#333333] focus:outline-none focus:ring-2 focus:ring-[#003366]"
          />
        ) : (
          <>
            <SelectField
              name={cityName}
              value={customCityMode ? OTHER_OPTION : (cityValue || '')}
              onChange={handleCitySelect}
            >
              <option value="">Şehir seçiniz...</option>
              {cityOptions.map((city) => (
                <option key={city} value={city}>{city}</option>
              ))}
            </SelectField>
            {customCityMode && (
              <input
                type="text"
                name={cityName}
                value={cityValue === OTHER_OPTION ? '' : (cityValue || '')}
                onChange={(e) => emitChange(cityName, e.target.value)}
                placeholder="Şehir adını yazınız"
                className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-[#333333] focus:outline-none focus:ring-2 focus:ring-[#003366]"
              />
            )}
          </>
        )}
      </div>
    </>
  );
}
