export interface PasswordResetTemplateInput {
  recipientName?: string;
  resetUrl: string;
  expiresInMinutes: number;
  portal?: 'admin' | 'client';
}

export interface RenderedEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatExpiryLabel(minutes: number): string {
  if (minutes === 60) return '1 hour';
  if (minutes % 60 === 0 && minutes >= 120) {
    return `${minutes / 60} hours`;
  }
  return `${minutes} minutes`;
}

/**
 * Renders the Aurevia Travels Admin password-reset email template in HTML and plain-text.
 */
export function buildPasswordResetEmail(
  input: PasswordResetTemplateInput,
): RenderedEmailTemplate {
  const safeName = input.recipientName?.trim();
  const greetingText = safeName ? `Hello ${safeName},` : 'Hello,';
  const greetingHtml = safeName ? `Hello ${escapeHtml(safeName)},` : 'Hello,';
  const expiryLabel = formatExpiryLabel(input.expiresInMinutes);
  const safeUrlHtml = escapeHtml(input.resetUrl);
  const isClientPortal = input.portal === 'client';

  const subject = isClientPortal
    ? 'Aurevia Travels — Password Reset Instructions'
    : 'Aurevia Travels Admin — Password Reset Instructions';
  const accountLabel = isClientPortal
    ? 'Aurevia Travels account'
    : 'Aurevia Travels Admin account';
  const headerSubtitle = isClientPortal ? 'Account Security Notice' : 'Admin Security Notice';

  const text = [
    greetingText,
    '',
    `We received a request to reset the password for your ${accountLabel}.`,
    '',
    'Use the secure link below to choose a new password:',
    input.resetUrl,
    '',
    `This link will expire in ${expiryLabel} and can only be used once.`,
    '',
    'If you did not request a password reset, you can safely ignore this email. Your existing password will remain unchanged.',
    '',
    'Aurevia Travels Security Team',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F8F6F1;font-family:Arial,Helvetica,sans-serif;color:#1E293B;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E5DFD3;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="background-color:#0B2345;padding:24px 32px;">
                <span style="display:inline-block;font-size:18px;font-weight:700;letter-spacing:3px;color:#FFFFFF;text-transform:uppercase;">
                  Aurevia <span style="color:#D4AF37;">Travels</span>
                </span>
                <p style="margin:6px 0 0;font-size:12px;letter-spacing:1.2px;color:#CBD5E1;text-transform:uppercase;">
                  ${headerSubtitle}
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">${greetingHtml}</p>
                <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">
                  We received a request to reset the password for your ${accountLabel}.
                </p>
                <table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0;">
                  <tr>
                    <td style="border-radius:8px;background-color:#0B2345;">
                      <a href="${safeUrlHtml}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#FFFFFF;text-decoration:none;">
                        Reset Your Password
                      </a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#475569;">
                  If the button does not work, copy and paste this link into your browser:
                </p>
                <p style="margin:0 0 20px;font-size:12px;line-height:1.5;word-break:break-all;color:#0B2345;">
                  ${safeUrlHtml}
                </p>
                <p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#475569;">
                  This link will expire in <strong>${escapeHtml(expiryLabel)}</strong> and can only be used once.
                </p>
                <p style="margin:0;font-size:13px;line-height:1.6;color:#475569;">
                  If you did not request a password reset, you can safely ignore this email. Your existing password will remain unchanged.
                </p>
              </td>
            </tr>
            <tr>
              <td style="background-color:#F8F6F1;padding:16px 32px;border-top:1px solid #E5DFD3;">
                <p style="margin:0;font-size:12px;color:#64748B;">
                  Aurevia Travels &mdash; Automated Security Notification. Please do not reply to this email.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}
