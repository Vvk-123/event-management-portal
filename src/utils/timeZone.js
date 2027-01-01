const { DateTime, IANAZone } = require('luxon');

/** Accepts names such as Asia/Kolkata and UTC, but not plain offsets such as +05:30. */
const isValidTimeZone = (name) => /^[A-Za-z]/.test(name) && IANAZone.isValidZone(name);

/**
 * Converts a local date and time, such as 2027-01-02T18:00 in Asia/Kolkata, to a
 * UTC Date. Returns null if that time does not exist there, which happens for one
 * hour when clocks move forward. If clocks move back and the time happens twice,
 * the earlier one is used.
 */
function localToUtc(localDateTime, timeZone) {
  const parsed = DateTime.fromISO(localDateTime, { zone: timeZone });
  // Luxon moves a time that does not exist forward, so the hour no longer matches.
  const exists =
    parsed.isValid && parsed.toFormat("yyyy-MM-dd'T'HH:mm") === localDateTime.slice(0, 16);
  if (!exists) return null;

  const [earliest] = parsed
    .getPossibleOffsets()
    .sort((a, b) => a.toMillis() - b.toMillis());
  return earliest.toJSDate();
}

/** Shows a UTC Date in a timezone, as a value for code and as text for people. */
function toLocalTime(date, timeZone) {
  const local = DateTime.fromJSDate(date, { zone: timeZone }).setLocale('en');
  return {
    timeZone,
    dateTime: local.toISO({ suppressMilliseconds: true }),
    text: local.toFormat('d LLL yyyy, h:mm a ZZZZ'),
  };
}

module.exports = { isValidTimeZone, localToUtc, toLocalTime };
