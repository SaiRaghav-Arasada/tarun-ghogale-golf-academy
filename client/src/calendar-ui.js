const timeZone = 'Asia/Kolkata';
const clock = new Intl.DateTimeFormat('en-IN', { timeZone, hour: 'numeric', minute: '2-digit', hour12: true });
const calendarDate = new Intl.DateTimeFormat('en-IN', { timeZone, day: 'numeric', month: 'short', year: 'numeric' });
const compactParts = timestamp => Object.fromEntries(clock.formatToParts(timestamp).map(part => [part.type, part.value]));

const dateKeyFormat = new Intl.DateTimeFormat('en', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
export const indiaDay = timestamp => {
  const { year, month, day } = Object.fromEntries(dateKeyFormat.formatToParts(timestamp).map(part => [part.type, part.value]));
  return `${year}-${month}-${day}`;
};
export const slotTime = slot => {
  const start = compactParts(slot.start);
  const end = compactParts(slot.end);
  const left = `${start.hour}:${start.minute}`;
  const right = `${end.hour}:${end.minute} ${end.dayPeriod.toLowerCase()}`;
  return start.dayPeriod === end.dayPeriod ? `${left}–${right}` : `${left} ${start.dayPeriod.toLowerCase()}–${right}`;
};
export const slotDate = slot => calendarDate.format(slot.start);
