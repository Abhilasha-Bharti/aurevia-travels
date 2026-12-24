import {
  EmailDeliveryError,
  type EmailDeliveryResult,
  type EmailProvider,
  type SendEmailInput,
} from '../email.types.js';

export interface ResendProviderConfig {
  apiKey: string;
  fromAddress: string;
  fromName: string;
  timeoutMs?: number;
  endpointUrl?: string;
  fetchImpl?: typeof fetch;
}

const DEFAULT_RESEND_ENDPOINT = 'https://api.resend.com/emails';
const DEFAULT_TIMEOUT_MS = 10_000;

/**
 * Transactional email provider backed by the Resend HTTPS API.
 * Uses native Node fetch over TLS so deployments work cleanly on Render without SMTP port blocks.
 */
export class ResendEmailProvider implements EmailProvider {
  public readonly name = 'resend';
  private readonly apiKey: string;
  private readonly fromAddress: string;
  private readonly fromName: string;
  private readonly timeoutMs: number;
  private readonly endpointUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: ResendProviderConfig) {
    this.apiKey = config.apiKey.trim();
    this.fromAddress = config.fromAddress.trim();
    this.fromName = config.fromName.trim() || 'Aurevia Travels';
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.endpointUrl = config.endpointUrl ?? DEFAULT_RESEND_ENDPOINT;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.fromAddress);
  }

  private formatSender(): string {
    const cleanName = this.fromName.replace(/[\r\n"<>]/g, '').trim();
    return cleanName ? `${cleanName} <${this.fromAddress}>` : this.fromAddress;
  }

  async send(input: SendEmailInput): Promise<EmailDeliveryResult> {
    if (!this.isConfigured()) {
      throw new EmailDeliveryError('Resend email credentials are missing', {
        code: 'EMAIL_PROVIDER_NOT_CONFIGURED',
        provider: this.name,
        retryable: false,
      });
    }

    let response: Response;
    try {
      response = await this.fetchImpl(this.endpointUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.formatSender(),
          to: [input.to],
          subject: input.subject,
          html: input.html,
          text: input.text,
          ...(input.replyTo ? { reply_to: input.replyTo } : {}),
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw new EmailDeliveryError('Email provider network request failed', {
        code: 'EMAIL_PROVIDER_UNAVAILABLE',
        provider: this.name,
        retryable: true,
      });
    }

    if (!response.ok) {
      const retryable = response.status >= 500 || response.status === 429;
      throw new EmailDeliveryError(
        `Email provider rejected delivery request with status ${response.status}`,
        {
          code: 'EMAIL_PROVIDER_REJECTED',
          provider: this.name,
          retryable,
        },
      );
    }

    let parsed: { id?: string } | null = null;
    try {
      parsed = (await response.json()) as { id?: string };
    } catch {
      parsed = null;
    }

    return {
      provider: this.name,
      messageId: parsed?.id || 'resend-accepted',
    };
  }
}
