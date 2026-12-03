import { useMemo, useState } from 'react';
import { ChevronDown, MapPin } from 'lucide-react';

const southAfricanPlaces = [
  'Remote',
  'South Africa',
  'Eastern Cape',
  'Free State',
  'Gauteng',
  'KwaZulu-Natal',
  'Limpopo',
  'Mpumalanga',
  'North West',
  'Northern Cape',
  'Western Cape',
  'Johannesburg',
  'Sandton',
  'Soweto',
  'Pretoria',
  'Centurion',
  'Midrand',
  'Cape Town',
  'Stellenbosch',
  'Paarl',
  'George',
  'Mossel Bay',
  'Durban',
  'Pietermaritzburg',
  'Richards Bay',
  'Bloemfontein',
  'Welkom',
  'Gqeberha',
  'East London',
  'Mthatha',
  'Kimberley',
  'Upington',
  'Polokwane',
  'Tzaneen',
  'Mbombela',
  'Nelspruit',
  'eMalahleni',
  'Rustenburg',
  'Mahikeng',
  'Potchefstroom',
  'Klerksdorp'
];

interface LocationAutocompleteProps {
  id: string;
  name?: string;
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
}

export default function LocationAutocomplete({
  id,
  name,
  value,
  placeholder = 'Type a city or province',
  onChange
}: LocationAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const options = useMemo(() => {
    const search = value.trim().toLocaleLowerCase();
    const matches = southAfricanPlaces.filter(place =>
      !search || place.toLocaleLowerCase().includes(search)
    );
    return matches.slice(0, 10);
  }, [value]);

  function choose(place: string) {
    onChange(place);
    setOpen(false);
    setActiveIndex(0);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex(index => Math.min(index + 1, options.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex(index => Math.max(index - 1, 0));
    } else if (event.key === 'Enter' && open && options[activeIndex]) {
      event.preventDefault();
      choose(options[activeIndex]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div className="location-autocomplete">
      <div className="location-autocomplete-input">
        <MapPin size={16} aria-hidden="true" />
        <input
          id={id}
          name={name}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && options.length > 0}
          aria-controls={`${id}-suggestions`}
          aria-activedescendant={open && options[activeIndex] ? `${id}-option-${activeIndex}` : undefined}
          autoComplete="off"
          value={value}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onChange={event => {
            onChange(event.target.value);
            setActiveIndex(0);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        />
        <button
          type="button"
          className="location-autocomplete-toggle"
          aria-label={open ? 'Hide location suggestions' : 'Show location suggestions'}
          aria-expanded={open}
          onMouseDown={event => event.preventDefault()}
          onClick={() => setOpen(current => !current)}
        >
          <ChevronDown size={17} className={open ? 'is-open' : ''} />
        </button>
      </div>
      {open && options.length > 0 && (
        <ul className="location-autocomplete-options" id={`${id}-suggestions`} role="listbox">
          {options.map((place, index) => (
            <li key={place} role="presentation">
              <button
                type="button"
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                className={index === activeIndex ? 'is-active' : ''}
                onMouseDown={event => event.preventDefault()}
                onClick={() => choose(place)}
              >
                <MapPin size={14} aria-hidden="true" />
                {place}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
