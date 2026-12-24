export type EmailProviderType = 'disabled' | 'resend';

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

export interface EmailDeliveryResult {
  provider: string;
  messageId: string;
}

export interface EmailProvider {
  readonly name: string;
  isConfigured(): boolean;
  send(input: SendEmailInput): Promise<EmailDeliveryResult>;
}

export interface PasswordResetEmailParams {
  to: string;
  recipientName?: string;
  resetUrl: string;
  expiresInMinutes: number;
  portal?: 'admin' | 'client';
}

export class EmailDeliveryError extends Error {
  public readonly code: string;
  public readonly provider: string;
  public readonly retryable: boolean;

  constructor(
    message: string,
    options: {
      code?: string;
      provider: string;
      retryable?: boolean;
    },
  ) {
    super(message);
    this.name = 'EmailDeliveryError';
    this.code = options.code ?? 'EMAIL_DELIVERY_FAILED';
    this.provider = options.provider;
    this.retryable = options.retryable ?? false;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
