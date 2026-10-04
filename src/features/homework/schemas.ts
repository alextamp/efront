import { z } from 'zod';

import { t } from '@/i18n';

export const homeworkFormSchema = z.object({
  title: z.string().trim().min(2, t('validation.required')).max(120),
  description: z.string().trim().max(2000),
  dueDate: z.string().trim().min(1, t('validation.required')),
  dueTime: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, t('homework.invalidTime')),
});
export type HomeworkFormValues = z.infer<typeof homeworkFormSchema>;
