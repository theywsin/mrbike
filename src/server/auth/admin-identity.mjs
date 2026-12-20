export const adminEmailSuffix = "@admin.mrbike.invalid";

export function adminEmail(username) {
  const name = typeof username === "string" ? username.trim().toLowerCase() : "";
  return /^[a-z0-9][a-z0-9_-]{2,31}$/.test(name) ? name + adminEmailSuffix : null;
}
