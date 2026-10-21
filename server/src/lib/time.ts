// Shop time is India (UTC+5:30).
const IST_MS = 5.5 * 3600 * 1000;
export const todayIST = () => new Date(Date.now() + IST_MS).toISOString().slice(0, 10);
/** Start of today in shop time, as a UTC Date. */
export const startOfTodayIST = () => new Date(Date.parse(`${todayIST()}T00:00:00Z`) - IST_MS);
