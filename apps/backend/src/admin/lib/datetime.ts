// Converts a stored ISO date into a `datetime-local` input value in the admin's time zone.
export const toDateTimeLocalValue = (value?: string | null) => {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const timezoneOffset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - timezoneOffset).toISOString().slice(0, 16);
};

// `datetime-local` values carry no time zone, so send them as UTC ISO strings; the server would otherwise read them in its own zone.
export const toIsoDateTime = (value: string) => (value ? new Date(value).toISOString() : null);
