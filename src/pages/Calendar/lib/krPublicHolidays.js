import holidayData from '../../../data/krPublicHolidays.json';

/** @type {Record<string, string>} */
const holidaysByIso = holidayData.holidays ?? {};

/** @param {string} iso YYYY-MM-DD */
export function getKrPublicHolidayName(iso) {
  const name = holidaysByIso[iso];
  return typeof name === 'string' && name.trim() ? name.trim() : null;
}