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

function addOneMinuteToTime(timeStr) {
  const { hour, minute } = parseTimeParts(timeStr);
  const total = Number(hour) * 60 + Number(minute) + 1;
  if (total >= 24 * 60) return null;
  const h = String(Math.floor(total / 60)).padStart(2, '0');
  const m = String(total % 60).padStart(2, '0');
  return `${h}:${m}`;
}

function addOneDayToDate(dateStr) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
  if (!match) return '';
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function Time24Input({
  value = '09:00',
  onChange,
  disabled = false,
  minTime = '',
  ariaLabel = 'Saat (24 saatlik)'
}) {
  const { hour, minute } = parseTimeParts(value);
  const hasMin = /^([01]\d|2[0-3]):([0-5]\d)$/.test(String(minTime || '').trim());
  const minParts = hasMin ? parseTimeParts(minTime) : null;
  const minHourNum = minParts ? Number(minParts.hour) : -1;
  const minMinuteNum = minParts ? Number(minParts.minute) : -1;
  const currentHourNum = Number(hour);

  const handleHourChange = (e) => {
    const nextHour = e.target.value;
    let nextMinute = minute;
    if (hasMin && Number(nextHour) === minHourNum && Number(nextMinute) < minMinuteNum) {
      nextMinute = minParts.minute;
    }
    onChange?.(`${nextHour}:${nextMinute}`);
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
          <option key={h} value={h} disabled={hasMin && Number(h) < minHourNum}>
            {h}
          </option>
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
          <option
            key={m}
            value={m}
            disabled={hasMin && currentHourNum === minHourNum && Number(m) < minMinuteNum}
          >
            {m}
          </option>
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
  min = '',
  ariaLabel = 'Tarih ve saat'
}) {
  const [datePartRaw = '', timePartRaw = '09:00'] = String(value || '').split('T');
  const datePart = /^\d{4}-\d{2}-\d{2}$/.test(datePartRaw) ? datePartRaw : '';
  const timePart = /^([01]\d|2[0-3]):([0-5]\d)$/.test(timePartRaw.slice(0, 5))
    ? timePartRaw.slice(0, 5)
    : '09:00';

  const [minDateRaw = '', minTimeRaw = ''] = String(min || '').split('T');
  const hasMinDate = /^\d{4}-\d{2}-\d{2}$/.test(minDateRaw);
  const hasMinTime = /^([01]\d|2[0-3]):([0-5]\d)$/.test(minTimeRaw.slice(0, 5));
  const nextValidMinTime = hasMinDate && hasMinTime ? addOneMinuteToTime(minTimeRaw.slice(0, 5)) : null;

  // Eğer başlangıç 23:59 ise bitiş en erken ertesi gün 00:00 olabilir
  const effectiveMinDate = hasMinDate
    ? (hasMinTime && !nextValidMinTime ? addOneDayToDate(minDateRaw) : minDateRaw)
    : '';
  const effectiveMinTime = hasMinDate && datePart === effectiveMinDate
    ? (hasMinTime && nextValidMinTime ? nextValidMinTime : '00:00')
    : '';

  const handleDateChange = (e) => {
    const nextDate = e.target.value;
    if (!nextDate) {
      onChange?.('');
      return;
    }
    if (effectiveMinDate && nextDate < effectiveMinDate) {
      const clampedTime = hasMinTime && nextValidMinTime ? nextValidMinTime : '00:00';
      onChange?.(`${effectiveMinDate}T${clampedTime}`);
      return;
    }
    let nextTime = timePart;
    if (effectiveMinDate && nextDate === effectiveMinDate) {
      const floorTime = hasMinTime && nextValidMinTime ? nextValidMinTime : '00:00';
      if (nextTime < floorTime) {
        nextTime = floorTime;
      }
    }
    onChange?.(`${nextDate}T${nextTime}`);
  };

  const handleTimeChange = (nextTime) => {
    const targetDate = datePart || effectiveMinDate || (() => {
      const today = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      return `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    })();

    let clampedTime = nextTime;
    if (effectiveMinTime && targetDate === effectiveMinDate && clampedTime < effectiveMinTime) {
      clampedTime = effectiveMinTime;
    }
    onChange?.(`${targetDate}T${clampedTime}`);
  };

  return (
    <div className="grid grid-cols-[1fr_auto] gap-2">
      <input
        type="date"
        required={required}
        disabled={disabled}
        min={effectiveMinDate || undefined}
        value={datePart}
        onChange={handleDateChange}
        aria-label={`${ariaLabel} - Tarih`}
        className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-[#003366] disabled:cursor-not-allowed disabled:opacity-60"
      />
      <Time24Input
        value={timePart}
        onChange={handleTimeChange}
        disabled={disabled}
        minTime={effectiveMinTime}
        ariaLabel={`${ariaLabel} - Saat`}
      />
    </div>
  );
}
