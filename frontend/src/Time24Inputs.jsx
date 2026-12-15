import React from 'react';

const HOURS_24 = Array.from({ length: 24 }, (_, idx) => String(idx).padStart(2, '0'));
const MINUTES_60 = Array.from({ length: 60 }, (_, idx) => String(idx).padStart(2, '0'));

export function formatDateTime24(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}

function parseTimeParts(value) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value || '').trim());
  if (!match) return { hour: '09', minute: '00' };
  return { hour: match[1], minute: match[2] };
}

export function Time24Input({
  value = '09:00',
  onChange,
  disabled = false,
  ariaLabel = 'Saat (24 saatlik)'
}) {
  const { hour, minute } = parseTimeParts(value);

  const handleHourChange = (e) => {
    onChange?.(`${e.target.value}:${minute}`);
  };

  const handleMinuteChange = (e) => {
    onChange?.(`${hour}:${e.target.value}`);
  };

  return (
    <div
      className="flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-800 focus-within:border-[#003366]"
      aria-label={ariaLabel}
    >
      <select
        value={hour}
        onChange={handleHourChange}
        disabled={disabled}
        aria-label={`${ariaLabel} - Saat`}
        className="w-11 bg-transparent text-center font-semibold text-slate-800 outline-none disabled:cursor-not-allowed disabled:opacity-60"
      >
        {HOURS_24.map((h) => (
          <option key={h} value={h}>{h}</option>
        ))}
      </select>
      <span className="font-bold text-slate-400">:</span>
      <select
        value={minute}
        onChange={handleMinuteChange}
        disabled={disabled}
        aria-label={`${ariaLabel} - Dakika`}
        className="w-11 bg-transparent text-center font-semibold text-slate-800 outline-none disabled:cursor-not-allowed disabled:opacity-60"
      >
        {MINUTES_60.map((m) => (
          <option key={m} value={m}>{m}</option>
        ))}
      </select>
    </div>
  );
}

export function DateTime24Input({
  value = '',
  onChange,
  disabled = false,
  required = false,
  ariaLabel = 'Tarih ve saat'
}) {
  const [datePartRaw = '', timePartRaw = '09:00'] = String(value || '').split('T');
  const datePart = /^\d{4}-\d{2}-\d{2}$/.test(datePartRaw) ? datePartRaw : '';
  const timePart = /^([01]\d|2[0-3]):([0-5]\d)$/.test(timePartRaw.slice(0, 5))
    ? timePartRaw.slice(0, 5)
    : '09:00';

  const handleDateChange = (e) => {
    const nextDate = e.target.value;
    onChange?.(nextDate ? `${nextDate}T${timePart}` : '');
  };

  const handleTimeChange = (nextTime) => {
    if (!datePart) {
      const today = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
      onChange?.(`${todayStr}T${nextTime}`);
      return;
    }
    onChange?.(`${datePart}T${nextTime}`);
  };

  return (
    <div className="grid grid-cols-[1fr_auto] gap-2">
      <input
        type="date"
        required={required}
        disabled={disabled}
        value={datePart}
        onChange={handleDateChange}
        aria-label={`${ariaLabel} - Tarih`}
        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-[#003366] disabled:cursor-not-allowed disabled:opacity-60"
      />
      <Time24Input
        value={timePart}
        onChange={handleTimeChange}
        disabled={disabled}
        ariaLabel={`${ariaLabel} - Saat`}
      />
    </div>
  );
}
