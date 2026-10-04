import { z } from 'zod';

import { t } from '@/i18n';

const email = z.string().trim().min(1, t('validation.required')).email(t('validation.email'));

export const loginSchema = z.object({
  email,
  password: z.string().min(1, t('validation.required')),
});
export type LoginForm = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordForm = z.infer<typeof forgotPasswordSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, t('validation.required')),
    newPassword: z.string().min(8, t('validation.passwordMin')),
    confirmPassword: z.string().min(1, t('validation.required')),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ['confirmPassword'],
    message: t('validation.passwordMismatch'),
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    path: ['newPassword'],
    message: t('validation.passwordSame'),
  });
export type ChangePasswordForm = z.infer<typeof changePasswordSchema>;
