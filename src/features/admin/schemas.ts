import { z } from 'zod';

import { t } from '@/i18n';
import { enrollmentModeSchema } from '@/types/firestore';
import { roleSchema } from '@/types/user';

const phone = z
  .string()
  .trim()
  .max(20, t('validation.phone'))
  .regex(/^[+\d\s()-]*$/, t('validation.phone'));

const fullName = z.string().trim().min(2, t('validation.nameMin')).max(100);

export const createUserSchema = z.object({
  role: roleSchema,
  fullName,
  email: z.string().trim().min(1, t('validation.required')).email(t('validation.email')),
  phone,
});
export type CreateUserForm = z.infer<typeof createUserSchema>;

export const editUserSchema = z.object({ fullName, phone });
export type EditUserForm = z.infer<typeof editUserSchema>;

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, t('validation.time'));

const slotSchema = z
  .object({ day: z.number().int().min(1).max(7), start: time, end: time })
  .refine((slot) => slot.end > slot.start, { path: ['end'], message: t('validation.timeOrder') });

export const classFormSchema = z
  .object({
    name: z.string().trim().min(2, t('validation.required')).max(80),
    subjectId: z.string().min(1, t('validation.required')),
    schoolYear: z.string().trim().max(20),
    room: z.string().trim().max(40),
    teacherIds: z.array(z.string()).min(1, t('admin.classes.teacherRequired')),
    studentIds: z.array(z.string()),
    schedule: z.array(slotSchema),
    enrollmentMode: enrollmentModeSchema,
    enrollmentCode: z.string().trim().max(40),
  })
  .superRefine((value, ctx) => {
    if (value.enrollmentMode === 'code' && value.enrollmentCode.length < 4) {
      ctx.addIssue({
        code: 'custom',
        path: ['enrollmentCode'],
        message: t('admin.classes.codeMin'),
      });
    }
  });
export type ClassFormValues = z.infer<typeof classFormSchema>;
