const { isValidTimeZone, localToUtc, toLocalTime } = require('../src/utils/timeZone');

const utc = (local, timeZone) => localToUtc(local, timeZone)?.toISOString();

test.each([
  ['Asia/Kolkata', true],
  ['Europe/London', true],
  ['America/New_York', true],
  ['UTC', true],
  ['+05:30', false],
  ['Mars/Base', false],
  ['', false],
])('isValidTimeZone(%j) is %s', (name, expected) => {
  expect(isValidTimeZone(name)).toBe(expected);
});

describe('localToUtc', () => {
  test.each([
    ['India', '2027-01-02T18:00', 'Asia/Kolkata', '2027-01-02T12:30:00.000Z'],
    ['London in winter', '2027-01-02T18:00', 'Europe/London', '2027-01-02T18:00:00.000Z'],
    ['London in summer', '2027-07-02T18:00', 'Europe/London', '2027-07-02T17:00:00.000Z'],
    ['New York, next day in UTC', '2027-01-02T22:00', 'America/New_York', '2027-01-03T03:00:00.000Z'],
  ])('converts %s', (_label, local, timeZone, expected) => {
    expect(utc(local, timeZone)).toBe(expected);
  });

  test('returns null for a time skipped when clocks move forward', () => {
    expect(localToUtc('2027-03-28T01:30', 'Europe/London')).toBeNull();
  });

  test('uses the earlier time when clocks move back', () => {
    expect(utc('2027-10-31T01:30', 'Europe/London')).toBe('2027-10-31T00:30:00.000Z');
  });

  test('returns null for a date that does not exist', () => {
    expect(localToUtc('2027-02-30T10:00', 'UTC')).toBeNull();
  });
});

test('6 PM in India is shown as the matching time in London', () => {
  const date = localToUtc('2027-07-02T18:00', 'Asia/Kolkata');
  expect(toLocalTime(date, 'Europe/London')).toEqual({
    timeZone: 'Europe/London',
    dateTime: '2027-07-02T13:30:00+01:00',
    text: '2 Jul 2027, 1:30 PM GMT+1',
  });
});
