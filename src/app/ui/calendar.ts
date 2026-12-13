// Use civil dates in UTC to avoid daylight-saving transitions in the viewer's time zone.
const year = 2026;
export const weekends = Array.from({ length: 12 }, (_, month) => {
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  let saturdays = 0;
  let sundays = 0;
  for (let day = 1; day <= days; day++) {
    const weekday = new Date(Date.UTC(year, month, day)).getUTCDay();
    if (weekday === 6) saturdays++;
    if (weekday === 0) sundays++;
  }
  const weekdays = days - saturdays - sundays;
  return {
    label: `${month + 1}月`,
    days,
    weekdays,
    saturdays,
    sundays,
    value: saturdays + sundays,
  };
});

export const dayTypes = [
  { label: "週一至週五", value: weekends.reduce((sum, m) => sum + m.weekdays, 0) },
  { label: "週六", value: weekends.reduce((sum, m) => sum + m.saturdays, 0) },
  { label: "週日", value: weekends.reduce((sum, m) => sum + m.sundays, 0) },
];

export const monthDeviation = weekends.map((m) => ({
  label: m.label,
  value: m.days - 30,
}));

export const halfYearSplit = weekends.slice(0, 6).map((m) => ({
  label: m.label,
  value: m.saturdays,
  comparison: m.sundays,
}));

export const fullYearSplit = weekends.map((m) => ({
  label: m.label,
  value: m.weekdays,
  comparison: m.value,
}));

export const quarters = [0, 1, 2, 3].map((q) => {
  const slice = weekends.slice(q * 3, q * 3 + 3);
  return {
    label: `第 ${q + 1} 季`,
    value: slice.reduce((sum, m) => sum + m.value, 0),
    comparison: slice.reduce((sum, m) => sum + m.weekdays, 0),
    days: slice.reduce((sum, m) => sum + m.days, 0),
  };
});
