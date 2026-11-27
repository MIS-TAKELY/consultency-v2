import type { CapturedEmail } from "./types";

export class MailCapture {
  private emails: CapturedEmail[] = [];
  private simulateFailureMessage: string | null = null;

  record(input: Omit<CapturedEmail, "timestamp" | "messageId"> & { messageId?: string }): CapturedEmail {
    if (this.simulateFailureMessage) {
      throw new Error(this.simulateFailureMessage);
    }
    const entry: CapturedEmail = {
      ...input,
      messageId: input.messageId || `<capture-${crypto.randomUUID()}@churchkhata.test>`,
      timestamp: new Date().toISOString(),
    };
    this.emails.push(entry);
    return entry;
  }

  getAll(): CapturedEmail[] {
    return [...this.emails];
  }

  getByRecipient(to: string): CapturedEmail[] {
    const normalized = to.trim().toLowerCase();
    return this.emails.filter((m) => m.to.trim().toLowerCase() === normalized);
  }

  getLast(): CapturedEmail | undefined {
    return this.emails[this.emails.length - 1];
  }

  count(): number {
    return this.emails.length;
  }

  clear(): void {
    this.emails = [];
  }

  setSimulateFailure(errorMessage: string | null): void {
    this.simulateFailureMessage = errorMessage;
  }

  getSimulatedFailure(): string | null {
    return this.simulateFailureMessage;
  }
}

export function extractResetToken(email: CapturedEmail): string | null {
  const combined = `${email.text}\n${email.html}`;
  const match = combined.match(/\/reset-password\?[^"'<\s]*token=([A-Za-z0-9._-]+)/);
  if (match?.[1]) {
    return match[1];
  }
  const alt = combined.match(/[?&]token=([A-Za-z0-9._-]+)/);
  return alt?.[1] ?? null;
}

export function extractResetUrl(email: CapturedEmail): string | null {
  const combined = `${email.text}\n${email.html}`;
  const match = combined.match(/https?:\/\/[^\s"'<>]+\/reset-password\?[^\s"'<>]+/);
  return match?.[0] ?? null;
}

export function extractTempPassword(email: CapturedEmail): string | null {
  const textMatch = email.text.match(/Temporary Password:\s*([^\s\n]+)/i);
  if (textMatch?.[1]) return textMatch[1].trim();
  const htmlMatch = email.html.match(/Temporary Password:[\s\S]*?<span[^>]*>([^<]+)<\/span>/i);
  return htmlMatch?.[1]?.trim() ?? null;
}

export function extractPin(email: CapturedEmail): string | null {
  const textMatch = email.text.match(/(?:Verifier PIN|Counter 2 PIN):\s*(\d{4})/i);
  if (textMatch?.[1]) return textMatch[1];
  const htmlMatch = email.html.match(/(?:Verifier PIN|Counter 2 PIN)[\s\S]*?(\d{4})/i);
  return htmlMatch?.[1] ?? null;
}
