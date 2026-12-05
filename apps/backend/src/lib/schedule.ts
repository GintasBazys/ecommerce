// True when `now` falls inside an optional start/end window.
export function isWithinSchedule(now: Date, startsAt?: Date | string | null, endsAt?: Date | string | null): boolean {
  if (startsAt && new Date(startsAt) > now) {
    return false;
  }

  if (endsAt && new Date(endsAt) < now) {
    return false;
  }

  return true;
}
