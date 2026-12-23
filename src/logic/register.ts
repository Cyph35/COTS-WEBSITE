// Fields of the USER table (manuscript Table 30); UC-18: "a name, a username, a location note, and a password".
export interface AccountForm { name: string; username: string; password: string; confirm: string }
export interface RegisterForm extends AccountForm { location: string }
export type FormErrors = Partial<Record<keyof RegisterForm, string>>;

// Full name and username: every account has them (UC-15, UC-18).
export function validateIdentity(f: Pick<AccountForm, "name" | "username">, taken: (username: string) => boolean): FormErrors {
  const e: FormErrors = {};
  if (f.name.trim().length < 2) e.name = "Enter your full name.";
  if (!/^[a-z0-9._-]{3,30}$/i.test(f.username.trim())) e.username = "3 to 30 letters, numbers, dot, dash or underscore. No spaces.";
  else if (taken(f.username.trim())) e.username = "That username is already used.";
  return e;
}

export function validateAccount(f: AccountForm, taken: (username: string) => boolean): FormErrors {
  const e = validateIdentity(f, taken);
  if (f.password.length < 8) e.password = "Use at least 8 characters.";
  if (f.confirm !== f.password) e.confirm = "Passwords do not match.";
  return e;
}

// UC-18 2a: a missing field (the location note included) is highlighted and nothing is saved.
export function validateRegistration(f: RegisterForm, taken: (username: string) => boolean): FormErrors {
  const e = validateAccount(f, taken);
  if (f.location.trim().length < 2) e.location = "Say where you are based, for example your barangay or municipality.";
  return e;
}
