export {
  EmailDeliveryError,
  type EmailDeliveryResult,
  type EmailProvider,
  type EmailProviderType,
  type PasswordResetEmailParams,
  type SendEmailInput,
} from './email.types.js';
export { DisabledEmailProvider } from './providers/disabled.provider.js';
export { ResendEmailProvider, type ResendProviderConfig } from './providers/resend.provider.js';
export {
  buildPasswordResetEmail,
  type PasswordResetTemplateInput,
  type RenderedEmailTemplate,
} from './templates/passwordReset.template.js';
export { EmailService, createConfiguredEmailProvider, emailService } from './email.service.js';
