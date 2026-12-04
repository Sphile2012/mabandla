import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, MapPin } from 'lucide-react';

export interface AddressLocation {
  country: string;
  province: string;
  city: string;
  postalCode: string;
}

const southAfricanLocationSuggestions: AddressLocation[] = [
  { country: 'South Africa', province: 'Gauteng', city: 'Johannesburg', postalCode: '2000' },
  { country: 'South Africa', province: 'Gauteng', city: 'Sandton', postalCode: '2196' },
  { country: 'South Africa', province: 'Gauteng', city: 'Soweto', postalCode: '1868' },
  { country: 'South Africa', province: 'Gauteng', city: 'Pretoria', postalCode: '0002' },
  { country: 'South Africa', province: 'Gauteng', city: 'Centurion', postalCode: '0157' },
  { country: 'South Africa', province: 'Western Cape', city: 'Cape Town', postalCode: '8001' },
  { country: 'South Africa', province: 'Western Cape', city: 'Stellenbosch', postalCode: '7600' },
  { country: 'South Africa', province: 'Western Cape', city: 'George', postalCode: '6530' },
  { country: 'South Africa', province: 'KwaZulu-Natal', city: 'Durban', postalCode: '4001' },
  { country: 'South Africa', province: 'KwaZulu-Natal', city: 'Pietermaritzburg', postalCode: '3201' },
  { country: 'South Africa', province: 'Free State', city: 'Bloemfontein', postalCode: '9301' },
  { country: 'South Africa', province: 'Eastern Cape', city: 'Gqeberha', postalCode: '6001' },
  { country: 'South Africa', province: 'Eastern Cape', city: 'East London', postalCode: '5201' },
  { country: 'South Africa', province: 'Northern Cape', city: 'Kimberley', postalCode: '8301' },
  { country: 'South Africa', province: 'Limpopo', city: 'Polokwane', postalCode: '0699' },
  { country: 'South Africa', province: 'Mpumalanga', city: 'Mbombela', postalCode: '1200' },
  { country: 'South Africa', province: 'North West', city: 'Rustenburg', postalCode: '0299' }
];

const countryOptions = [
  'South Africa',
  'Botswana',
  'Namibia',
  'Zimbabwe',
  'Mozambique',
  'Lesotho',
  'Eswatini',
  'Kenya',
  'Nigeria',
  'United Kingdom',
  'United States'
];

const provinceOptions = [
  'Eastern Cape',
  'Free State',
  'Gauteng',
  'KwaZulu-Natal',
  'Limpopo',
  'Mpumalanga',
  'North West',
  'Northern Cape',
  'Western Cape'
];

interface SearchableSelectProps {
  id: string;
  label: string;
  value: string;
  options: string[];
  placeholder: string;
  allowCustom?: boolean;
  onChange: (value: string) => void;
}

function SearchableSelect({ id, label, value, options, placeholder, allowCustom = false, onChange }: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(value);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setSearch(value);
  }, [value]);

  const matches = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return options.filter(option => !term || option.toLocaleLowerCase().includes(term)).slice(0, 20);
  }, [options, search]);

  function choose(option: string) {
    onChange(option);
    setSearch(option);
    setOpen(false);
    setActiveIndex(0);
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="location-autocomplete">
        <div className="location-autocomplete-input">
          <input
            id={id}
            type="search"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={`${id}-options`}
            aria-activedescendant={open && matches[activeIndex] ? `${id}-option-${activeIndex}` : undefined}
            value={search}
            placeholder={placeholder}
            autoComplete="off"
            onFocus={() => setOpen(true)}
            onChange={event => {
              setSearch(event.target.value);
              setActiveIndex(0);
              setOpen(true);
              if (allowCustom) onChange(event.target.value);
            }}
            onKeyDown={event => {
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                setOpen(true);
                setActiveIndex(index => Math.min(index + 1, matches.length - 1));
              } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                setActiveIndex(index => Math.max(index - 1, 0));
              } else if (event.key === 'Enter' && open && matches[activeIndex]) {
                event.preventDefault();
                choose(matches[activeIndex]);
              } else if (event.key === 'Escape') {
                setOpen(false);
              }
            }}
            onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          />
          <button
            type="button"
            className="location-autocomplete-toggle"
            aria-label={open ? `Hide ${label.toLowerCase()} options` : `Show ${label.toLowerCase()} options`}
            aria-expanded={open}
            onMouseDown={event => event.preventDefault()}
            onClick={() => setOpen(current => !current)}
          >
            <ChevronDown size={17} className={open ? 'is-open' : ''} />
          </button>
        </div>
        {open && matches.length > 0 && (
          <ul className="location-autocomplete-options" id={`${id}-options`} role="listbox">
            {matches.map((option, index) => (
              <li key={option} role="presentation">
                <button
                  type="button"
                  id={`${id}-option-${index}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  className={index === activeIndex ? 'is-active' : ''}
                  onMouseDown={event => event.preventDefault()}
                  onClick={() => choose(option)}
                >
                  <MapPin size={14} aria-hidden="true" />
                  {option}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

interface AddressFieldsProps {
  value: AddressLocation;
  onChange: (value: AddressLocation) => void;
  idPrefix: string;
  compact?: boolean;
}

export default function AddressFields({ value, onChange, idPrefix, compact = false }: AddressFieldsProps) {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const suggestions = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return southAfricanLocationSuggestions
      .filter(item => !term || `${item.city} ${item.province} ${item.country} ${item.postalCode}`.toLocaleLowerCase().includes(term))
      .slice(0, 8);
  }, [search]);

  function update(field: keyof AddressLocation, fieldValue: string) {
    onChange({ ...value, [field]: fieldValue });
  }

  const cityOptions = useMemo(() => {
    if (value.country !== 'South Africa') return [] as string[];
    return Array.from(new Set(
      southAfricanLocationSuggestions
        .filter(item => !value.province || item.province === value.province)
        .map(item => item.city)
    ));
  }, [value.country, value.province]);

  const postalOptions = useMemo(() => {
    if (value.country !== 'South Africa') return [] as string[];
    return southAfricanLocationSuggestions
      .filter(item => (!value.province || item.province === value.province)
        && (!value.city || item.city === value.city))
      .map(item => item.postalCode);
  }, [value.country, value.province, value.city]);

  function updateProvince(province: string) {
    const firstMatch = southAfricanLocationSuggestions.find(item => item.province === province);
    onChange({
      country: 'South Africa',
      province,
      city: firstMatch?.city || '',
      postalCode: firstMatch?.postalCode || ''
    });
  }

  function updateCity(city: string) {
    const match = southAfricanLocationSuggestions.find(item =>
      item.city === city && (!value.province || item.province === value.province)
    ) || southAfricanLocationSuggestions.find(item => item.city === city);
    onChange(match
      ? { country: 'South Africa', province: match.province, city: match.city, postalCode: match.postalCode }
      : { ...value, city });
  }

  function updatePostalCode(postalCode: string) {
    const match = southAfricanLocationSuggestions.find(item => item.postalCode === postalCode);
    onChange(match
      ? { country: 'South Africa', province: match.province, city: match.city, postalCode: match.postalCode }
      : { ...value, postalCode });
  }

  function choose(suggestion: AddressLocation) {
    onChange(suggestion);
    setSearch(`${suggestion.city}, ${suggestion.province} ${suggestion.postalCode}`);
    setOpen(false);
    setActiveIndex(0);
  }

  return (
    <div className="stack-sm" style={{ gridColumn: '1 / -1' }}>
      <div className="field">
        <label htmlFor={`${idPrefix}-location-search`}>Find a city or postal code</label>
        <div className="location-autocomplete">
          <div className="location-autocomplete-input">
            <MapPin size={16} aria-hidden="true" />
            <input
              id={`${idPrefix}-location-search`}
              type="search"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={open && suggestions.length > 0}
              aria-controls={`${idPrefix}-location-suggestions`}
              aria-activedescendant={open && suggestions[activeIndex] ? `${idPrefix}-location-option-${activeIndex}` : undefined}
              autoComplete="off"
              value={search}
              placeholder="Search by city or postal code, e.g. 2000"
              onFocus={() => setOpen(true)}
              onChange={event => {
                setSearch(event.target.value);
                setActiveIndex(0);
                setOpen(true);
              }}
              onKeyDown={event => {
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  setOpen(true);
                  setActiveIndex(index => Math.min(index + 1, suggestions.length - 1));
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  setActiveIndex(index => Math.max(index - 1, 0));
                } else if (event.key === 'Enter' && open && suggestions[activeIndex]) {
                  event.preventDefault();
                  choose(suggestions[activeIndex]);
                } else if (event.key === 'Escape') {
                  setOpen(false);
                }
              }}
              onBlur={() => window.setTimeout(() => setOpen(false), 120)}
            />
            <button
              type="button"
              className="location-autocomplete-toggle"
              aria-label={open ? 'Hide address suggestions' : 'Show address suggestions'}
              aria-expanded={open}
              onMouseDown={event => event.preventDefault()}
              onClick={() => setOpen(current => !current)}
            >
              <ChevronDown size={17} className={open ? 'is-open' : ''} />
            </button>
          </div>
          {open && suggestions.length > 0 && (
            <ul className="location-autocomplete-options" id={`${idPrefix}-location-suggestions`} role="listbox">
              {suggestions.map((suggestion, index) => (
                <li key={`${suggestion.city}-${suggestion.postalCode}`} role="presentation">
                  <button
                    type="button"
                    id={`${idPrefix}-location-option-${index}`}
                    role="option"
                    aria-selected={index === activeIndex}
                    className={index === activeIndex ? 'is-active' : ''}
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => choose(suggestion)}
                  >
                    <MapPin size={14} aria-hidden="true" />
                    {suggestion.city}, {suggestion.province} · {suggestion.postalCode}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {!compact && <small className="muted">Suggestions are common South African city-centre postcodes; verify your exact street address. All four fields can be edited.</small>}
      </div>
        {!compact && <div className="grid2">
        <SearchableSelect
          id={`${idPrefix}-country`}
          label="Country"
          value={value.country}
          options={countryOptions}
          placeholder="Search or select country"
          allowCustom
          onChange={country => {
            if (country === 'South Africa') update('country', country);
            else onChange({ country, province: '', city: '', postalCode: '' });
          }}
        />
        {value.country === 'South Africa' ? (
          <SearchableSelect
            id={`${idPrefix}-province`}
            label="Province"
            value={value.province}
            options={provinceOptions}
            placeholder="Search or select province"
            allowCustom
            onChange={updateProvince}
          />
        ) : (
          <SearchableSelect
            id={`${idPrefix}-province`}
            label="Province / State"
            value={value.province}
            options={[]}
            placeholder="Type province or state"
            allowCustom
            onChange={province => update('province', province)}
          />
        )}
        {value.country === 'South Africa' ? (
          <SearchableSelect
            id={`${idPrefix}-city`}
            label="City / Town"
            value={value.city}
            options={cityOptions}
            placeholder="Search or select city"
            allowCustom
            onChange={updateCity}
          />
        ) : (
          <SearchableSelect
            id={`${idPrefix}-city`}
            label="City / Town"
            value={value.city}
            options={[]}
            placeholder="Type city or town"
            allowCustom
            onChange={city => update('city', city)}
          />
        )}
        {value.country === 'South Africa' ? (
          <SearchableSelect
            id={`${idPrefix}-postal-code`}
            label="Postal code"
            value={value.postalCode}
            options={postalOptions}
            placeholder="Search postal code"
            allowCustom
            onChange={updatePostalCode}
          />
        ) : (
          <SearchableSelect
            id={`${idPrefix}-postal-code`}
            label="Postal code"
            value={value.postalCode}
            options={[]}
            placeholder="Type postal code"
            allowCustom
            onChange={postalCode => update('postalCode', postalCode)}
          />
        )}
      </div>}
    </div>
  );
}
