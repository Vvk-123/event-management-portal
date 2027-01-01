import { useState } from 'react';

// Some browsers still list these cities under their old names.
const currentNames = {
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Rangoon': 'Asia/Yangon',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Europe/Kiev': 'Europe/Kyiv',
};
const toCurrentName = (name) => currentNames[name] ?? name;

export const browserTimeZone = toCurrentName(
  Intl.DateTimeFormat().resolvedOptions().timeZone,
);

export const timeZones = [
  ...new Set(['UTC', browserTimeZone, ...Intl.supportedValuesOf('timeZone').map(toCurrentName)]),
].sort();

/** The timezone for viewing times. It is remembered in this browser. */
export function useViewTimeZone() {
  const [timeZone, setTimeZone] = useState(() => {
    const saved = localStorage.getItem('event-portal-time-zone');
    return timeZones.includes(saved) ? saved : browserTimeZone;
  });
  const change = (value) => {
    localStorage.setItem('event-portal-time-zone', value);
    setTimeZone(value);
  };
  return [timeZone, change];
}
