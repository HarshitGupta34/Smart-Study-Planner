export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function isUuid(value) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function isIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function requireText(value, label, maxLength = 160) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw new HttpError(400, `${label} is required and must be at most ${maxLength} characters.`);
  }
  return value.trim();
}

export function requireOneOf(value, choices, label) {
  if (!choices.includes(value)) throw new HttpError(400, `${label} is invalid.`);
  return value;
}

export function databaseErrorStatus(error) {
  if (error?.code === "ER_DUP_ENTRY") return 409;
  if (["ER_ROW_IS_REFERENCED_2", "ER_NO_REFERENCED_ROW_2"].includes(error?.code)) return 409;
  return 500;
}

export function databaseErrorMessage(error, fallback = "The database request failed.") {
  if (error?.code === "ER_DUP_ENTRY") return "A record with those details already exists.";
  if (error?.code === "ER_ROW_IS_REFERENCED_2") return "This record is still used by other planner data.";
  if (error?.code === "ER_NO_REFERENCED_ROW_2") return "The selected related record does not exist.";
  return fallback;
}
