/**
 * Formats a duration in milliseconds into "{hours}h {minutes}m".
 */
function formatDurationHoursMinutes(durationMs) {
  if (durationMs === null || durationMs === undefined || Number.isNaN(durationMs) || durationMs < 0) {
    return null;
  }

  const totalMinutes = Math.round(durationMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return {
    totalMinutes,
    hours,
    minutes,
    formatted: `${hours}h ${minutes}m`,
  };
}

module.exports = {
  formatDurationHoursMinutes,
};
