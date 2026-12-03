import React, { useEffect, useId, useRef, useState } from 'react';

export default function SelectField({
  children,
  className = '',
  wrapperClassName = '',
  value = '',
  name,
  onChange,
  disabled = false,
  id,
  ...props
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef(null);
  const listRef = useRef(null);
  const generatedId = useId();
  const triggerId = id || `${generatedId}-trigger`;
  const listId = `${generatedId}-options`;
  const options = React.Children.toArray(children)
    .filter((child) => React.isValidElement(child) && child.type === 'option')
    .map((option, index) => ({
      key: option.key ?? index,
      value: String(option.props.value ?? ''),
      label: option.props.children,
      disabled: Boolean(option.props.disabled)
    }));
  const selectedIndex = options.findIndex((option) => option.value === String(value ?? ''));
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;

  useEffect(() => {
    if (!open) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector('[data-active="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  const findEnabledIndex = (startIndex, direction) => {
    for (let offset = 0; offset < options.length; offset += 1) {
      const index = (startIndex + direction * offset + options.length) % options.length;
      if (!options[index].disabled) return index;
    }
    return -1;
  };

  const openMenu = (direction = 1) => {
    const startIndex = selectedIndex >= 0 ? selectedIndex : (direction > 0 ? 0 : options.length - 1);
    setActiveIndex(findEnabledIndex(startIndex, direction));
    setOpen(true);
  };

  const selectOption = (option) => {
    if (disabled || option.disabled) return;
    onChange?.({ target: { name, value: option.value, type: 'select-one' } });
    setOpen(false);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      if (!open) {
        openMenu(direction);
      } else {
        setActiveIndex((current) => findEnabledIndex(
          (current + direction + options.length) % options.length,
          1
        ));
      }
      return;
    }

    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      setActiveIndex(findEnabledIndex(event.key === 'Home' ? 0 : options.length - 1,
        event.key === 'Home' ? 1 : -1));
      setOpen(true);
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!open) {
        openMenu();
      } else if (options[activeIndex]) {
        selectOption(options[activeIndex]);
      }
      return;
    }

    if (event.key === 'Escape' && open) {
      event.preventDefault();
      setOpen(false);
      return;
    }

    if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className={`relative min-w-0 ${wrapperClassName}`}>
      {name && <input type="hidden" name={name} value={value ?? ''} />}
      <button
        {...props}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className={`app-select ${className}`}
      >
        <span className="app-select__value">
          {selectedOption?.label ?? <span className="text-slate-400">Seçiniz</span>}
        </span>
        <svg
          aria-hidden="true"
          className={`app-select__chevron ${open ? 'app-select__chevron--open' : ''}`}
          fill="none"
          viewBox="0 0 20 20"
        >
          <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75" />
        </svg>
      </button>
      {open && (
        <div
          id={listId}
          ref={listRef}
          role="listbox"
          aria-labelledby={triggerId}
          aria-label={props['aria-label']}
          className="app-select__menu"
        >
          {options.map((option, index) => (
            <div
              key={option.key}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === selectedIndex}
              aria-disabled={option.disabled || undefined}
              data-active={index === activeIndex}
              data-selected={index === selectedIndex}
              className="app-select__option"
              onMouseMove={() => setActiveIndex(index)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => selectOption(option)}
            >
              {option.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
