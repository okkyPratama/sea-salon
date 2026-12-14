// Client-side checks for the booking forms. The server repeats all of them
// (in the salon's time zone); these only give the user faster feedback.

export interface BookingBranch {
  opening_time: string; // "HH:MM:SS"
  closing_time: string;
  services: Array<{ name: string; duration: string }>;
}

const pad = (n: number) => String(n).padStart(2, "0");

// "HH:MM[:SS]" -> minutes since midnight
const toMinutes = (time: string): number => {
  const [h = 0, m = 0] = time.split(":").map(Number);
  return h * 60 + m;
};

const formatMinutes = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

// Current local time in the format of <input type="datetime-local">, for its `min`.
export const nowForDateTimeInput = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// Returns an error message, or null when the booking looks valid.
export const validateBooking = (
  dateTime: string,
  branch: BookingBranch | undefined,
  serviceName: string
): string | null => {
  if (!dateTime) return null;
  if (dateTime <= nowForDateTimeInput()) {
    return "Please choose a date and time in the future.";
  }
  if (!branch) return null;

  const opening = toMinutes(branch.opening_time);
  const closing = toMinutes(branch.closing_time);
  const start = toMinutes(dateTime.slice(11, 16));
  const service = branch.services.find((s) => s.name.toLowerCase() === serviceName.toLowerCase());
  const end = start + (service ? toMinutes(service.duration) : 0);
  const hours = `${formatMinutes(opening)}-${formatMinutes(closing)}`;

  if (start < opening || start >= closing) {
    return `This branch is open ${hours}.`;
  }
  if (end > closing) {
    return `${service?.name} ends at ${formatMinutes(end)}, after closing time (${formatMinutes(closing)}). Please choose an earlier time.`;
  }
  return null;
};
