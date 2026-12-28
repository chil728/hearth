export function timeLabel(value: string, format: "12h" | "24h" = "24h") {
  if (format === "24h") return value;
  const [hour, minutes] = value.split(":");
  return `${Number(hour) % 12 || 12}:${minutes} ${Number(hour) < 12 ? "AM" : "PM"}`;
}
