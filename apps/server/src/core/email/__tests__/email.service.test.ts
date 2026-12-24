import { describe, it, expect, vi } from 'vitest';
import {
  DisabledEmailProvider,
  EmailDeliveryError,
  EmailService,
  ResendEmailProvider,
  buildPasswordResetEmail,
  type EmailProvider,
} from '../index.js';

describe('Email Service & Provider Abstraction', () => {
  describe('buildPasswordResetEmail', () => {
    it('renders branded Aurevia Travels template with escaped HTML, secure link, expiry, and ignore notice', () => {
      const resetUrl = 'https://admin.aurevia.test/reset-password?token=raw-secret-token-value';
      const rendered = buildPasswordResetEmail({
        recipientName: 'Asha <Ops>',
        resetUrl,
        expiresInMinutes: 60,
      });

      expect(rendered.subject).toMatch(/Aurevia Travels/i);
      expect(rendered.html).toContain('Hello Asha &lt;Ops&gt;,');
      expect(rendered.html).toContain(resetUrl);
      expect(rendered.html).toContain('1 hour');
      expect(rendered.html).toMatch(/did not request a password reset/i);

      expect(rendered.text).toContain('Hello Asha <Ops>,');
      expect(rendered.text).toContain(resetUrl);
      expect(rendered.text).toContain('1 hour');
    });

    it('renders customer-facing wording for portal="client" while preserving Admin wording for default portal', () => {
      const resetUrl = 'https://aurevia.test/auth/reset-password?token=tok-client';
      const clientEmail = buildPasswordResetEmail({
        recipientName: 'Eleanor',
        resetUrl,
        expiresInMinutes: 60,
        portal: 'client',
      });

      expect(clientEmail.subject).toBe('Aurevia Travels — Password Reset Instructions');
      expect(clientEmail.html).toContain('Account Security Notice');
      expect(clientEmail.text).toContain('your Aurevia Travels account');
      expect(clientEmail.text).not.toContain('Admin account');
    });
  });

  describe('DisabledEmailProvider', () => {
    it('reports unconfigured and fails closed with EMAIL_PROVIDER_NOT_CONFIGURED', async () => {
      const provider = new DisabledEmailProvider();
      expect(provider.isConfigured()).toBe(false);

      await expect(
        provider.send({
          to: 'admin@aurevia.com',
          subject: 'Test',
          html: '<p>Hi</p>',
          text: 'Hi',
        }),
      ).rejects.toMatchObject({
        name: 'EmailDeliveryError',
        code: 'EMAIL_PROVIDER_NOT_CONFIGURED',
        retryable: false,
      });
    });
  });

  describe('ResendEmailProvider', () => {
    it('sends HTTPS request with Bearer key, formatted sender, and returns provider messageId', async () => {
      const mockFetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: 'msg_12345' }),
      }) as unknown as typeof fetch;

      const provider = new ResendEmailProvider({
        apiKey: 're_test_key_never_expose',
        fromAddress: 'no-reply@aureviatravels.com',
        fromName: 'Aurevia Travels',
        fetchImpl: mockFetch,
      });

      expect(provider.isConfigured()).toBe(true);

      const result = await provider.send({
        to: 'staff@aureviatravels.com',
        subject: 'Reset Subject',
        html: '<p>Link</p>',
        text: 'Link',
      });

      expect(result).toEqual({ provider: 'resend', messageId: 'msg_12345' });
      expect(mockFetch).toHaveBeenCalledOnce();
      const [url, init] = vi.mocked(mockFetch).mock.calls[0]!;
      expect(url).toBe('https://api.resend.com/emails');
      expect((init?.headers as Record<string, string>).Authorization).toBe(
        'Bearer re_test_key_never_expose',
      );
      expect(JSON.parse(String(init?.body))).toMatchObject({
        from: 'Aurevia Travels <no-reply@aureviatravels.com>',
        to: ['staff@aureviatravels.com'],
        subject: 'Reset Subject',
      });
    });

    it('throws EmailDeliveryError without leaking API key on provider HTTP rejection or network outage', async () => {
      const secretKey = 're_super_secret_do_not_leak';
      const rejectedFetch = vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 502,
      }) as unknown as typeof fetch;

      const provider = new ResendEmailProvider({
        apiKey: secretKey,
        fromAddress: 'no-reply@aureviatravels.com',
        fromName: 'Aurevia Travels',
        fetchImpl: rejectedFetch,
      });

      await expect(
        provider.send({
          to: 'staff@aureviatravels.com',
          subject: 'Reset',
          html: '<p>Link</p>',
          text: 'Link',
        }),
      ).rejects.toSatisfy((err: unknown) => {
        expect(err).toBeInstanceOf(EmailDeliveryError);
        const deliveryErr = err as EmailDeliveryError;
        expect(deliveryErr.code).toBe('EMAIL_PROVIDER_REJECTED');
        expect(deliveryErr.retryable).toBe(true);
        expect(deliveryErr.message).not.toContain(secretKey);
        return true;
      });

      const networkErrorFetch = vi
        .fn()
        .mockRejectedValueOnce(new Error('ECONNRESET')) as unknown as typeof fetch;
      const offlineProvider = new ResendEmailProvider({
        apiKey: secretKey,
        fromAddress: 'no-reply@aureviatravels.com',
        fromName: 'Aurevia Travels',
        fetchImpl: networkErrorFetch,
      });

      await expect(
        offlineProvider.send({
          to: 'staff@aureviatravels.com',
          subject: 'Reset',
          html: '<p>Link</p>',
          text: 'Link',
        }),
      ).rejects.toMatchObject({
        code: 'EMAIL_PROVIDER_UNAVAILABLE',
        retryable: true,
      });
    });

    it('fails closed when credentials are missing', async () => {
      const provider = new ResendEmailProvider({
        apiKey: '',
        fromAddress: 'no-reply@aureviatravels.com',
        fromName: 'Aurevia Travels',
      });
      expect(provider.isConfigured()).toBe(false);

      await expect(
        provider.send({
          to: 'staff@aureviatravels.com',
          subject: 'Reset',
          html: '<p>Link</p>',
          text: 'Link',
        }),
      ).rejects.toMatchObject({ code: 'EMAIL_PROVIDER_NOT_CONFIGURED' });
    });
  });

  describe('EmailService', () => {
    it('delegates password reset emails to the configured mock provider', async () => {
      const mockProvider: EmailProvider = {
        name: 'mock',
        isConfigured: vi.fn(() => true),
        send: vi.fn().mockResolvedValueOnce({ provider: 'mock', messageId: 'mock-id-1' }),
      };

      const service = new EmailService(mockProvider);
      const result = await service.sendPasswordResetEmail({
        to: 'admin@aurevia.com',
        recipientName: 'Aarav',
        resetUrl: 'https://admin.aurevia.test/reset-password?token=abc',
        expiresInMinutes: 60,
      });

      expect(result).toEqual({ provider: 'mock', messageId: 'mock-id-1' });
      expect(mockProvider.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'admin@aurevia.com',
          subject: 'Aurevia Travels Admin — Password Reset Instructions',
        }),
      );
    });

    it('rejects password reset delivery cleanly when provider is unconfigured', async () => {
      const service = new EmailService(new DisabledEmailProvider());
      await expect(
        service.sendPasswordResetEmail({
          to: 'admin@aurevia.com',
          resetUrl: 'https://admin.aurevia.test/reset-password?token=abc',
          expiresInMinutes: 60,
        }),
      ).rejects.toMatchObject({ code: 'EMAIL_PROVIDER_NOT_CONFIGURED' });
    });
  });
});
