import { env } from '../../config/env.js';
import {
  EmailDeliveryError,
  type EmailDeliveryResult,
  type EmailProvider,
  type EmailProviderType,
  type PasswordResetEmailParams,
} from './email.types.js';
import { DisabledEmailProvider } from './providers/disabled.provider.js';
import { ResendEmailProvider } from './providers/resend.provider.js';
import { buildPasswordResetEmail } from './templates/passwordReset.template.js';

export function createConfiguredEmailProvider(): EmailProvider {
  const providerType: EmailProviderType = env.email.provider;

  switch (providerType) {
    case 'resend':
      return new ResendEmailProvider({
        apiKey: env.email.apiKey,
        fromAddress: env.email.fromAddress,
        fromName: env.email.fromName,
        timeoutMs: env.email.requestTimeoutMs,
      });
    case 'disabled':
    default:
      return new DisabledEmailProvider();
  }
}

export class EmailService {
  private provider: EmailProvider;

  constructor(provider: EmailProvider = createConfiguredEmailProvider()) {
    this.provider = provider;
  }

  getProviderName(): string {
    return this.provider.name;
  }

  isConfigured(): boolean {
    return this.provider.isConfigured();
  }

  setProvider(provider: EmailProvider): void {
    this.provider = provider;
  }

  async sendPasswordResetEmail(
    params: PasswordResetEmailParams,
  ): Promise<EmailDeliveryResult> {
    if (!this.provider.isConfigured()) {
      throw new EmailDeliveryError('Email delivery provider is not configured', {
        code: 'EMAIL_PROVIDER_NOT_CONFIGURED',
        provider: this.provider.name,
        retryable: false,
      });
    }

    const rendered = buildPasswordResetEmail({
      recipientName: params.recipientName,
      resetUrl: params.resetUrl,
      expiresInMinutes: params.expiresInMinutes,
      portal: params.portal,
    });

    return this.provider.send({
      to: params.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });
  }
}

export const emailService = new EmailService();
