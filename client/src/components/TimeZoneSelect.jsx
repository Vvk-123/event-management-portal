import { timeZones } from '../lib/timeZones.js';

export default function TimeZoneSelect({ value, onChange, ...props }) {
  return (
    <select {...props} value={value} onChange={(event) => onChange(event.target.value)}>
      {timeZones.map((name) => (
        <option key={name} value={name}>
          {name.replaceAll('_', ' ')}
        </option>
      ))}
    </select>
  );
}
