export interface RegisterForm { name: string; email: string; org: string; location: string; username: string; password: string; confirm: string }
export type FormErrors = Partial<Record<keyof RegisterForm, string>>;

export function validateRegistration(f: RegisterForm, taken: (username: string) => boolean): FormErrors {
  const e: FormErrors = {};
  if (f.name.trim().length < 2) e.name = "Enter your full name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "Enter a valid email address.";
  if (f.org.trim().length < 2) e.org = "Enter your organization or write Independent.";
  if (f.location.trim().length < 2) e.location = "Enter your municipality or barangay.";
  if (!/^[a-z0-9._-]{3,30}$/i.test(f.username.trim())) e.username = "3 to 30 letters, numbers, dot, dash or underscore. No spaces.";
  else if (taken(f.username.trim())) e.username = "That username is already used.";
  if (f.password.length < 8) e.password = "Use at least 8 characters.";
  if (f.confirm !== f.password) e.confirm = "Passwords do not match.";
  return e;
}
