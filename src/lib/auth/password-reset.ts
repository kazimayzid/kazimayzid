export const MIN_ADMIN_PASSWORD_LENGTH = 8;
export const MAX_ADMIN_PASSWORD_LENGTH = 128;

export function validateAdminPassword(password: string, confirmation: string): string | null {
  if (password.length < MIN_ADMIN_PASSWORD_LENGTH) return "Password must contain at least 8 characters.";
  if (password.length > MAX_ADMIN_PASSWORD_LENGTH) return "Password cannot exceed 128 characters.";
  if (password !== confirmation) return "Passwords do not match.";
  return null;
}

export class SubmissionGate {
  private pending = false;

  begin(): boolean {
    if (this.pending) return false;
    this.pending = true;
    return true;
  }

  end(): void {
    this.pending = false;
  }
}

export async function submitPasswordResetRequest(
  email: string,
  clearEmail: () => void,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  const response = await fetcher("/api/admin/auth/password-reset", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Password recovery could not be completed. Try again later.");
  clearEmail();
}
