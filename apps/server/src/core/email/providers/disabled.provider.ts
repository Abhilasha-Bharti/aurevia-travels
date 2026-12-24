import {
  EmailDeliveryError,
  type EmailDeliveryResult,
  type EmailProvider,
  type SendEmailInput,
} from '../email.types.js';

/**
 * Fail-closed placeholder provider used when EMAIL_PROVIDER is set to 'disabled'.
 * Ensures recovery emails cannot silently succeed without an active delivery integration.
 */
export class DisabledEmailProvider implements EmailProvider {
  public readonly name = 'disabled';

  isConfigured(): boolean {
    return false;
  }

  async send(_input: SendEmailInput): Promise<EmailDeliveryResult> {
    throw new EmailDeliveryError('Email delivery provider is not configured', {
      code: 'EMAIL_PROVIDER_NOT_CONFIGURED',
      provider: this.name,
      retryable: false,
    });
  }
}
