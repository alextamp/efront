import { z } from 'zod';

export const roleSchema = z.enum(['admin', 'teacher', 'student', 'parent']);
export type Role = z.infer<typeof roleSchema>;

/** Έγγραφο users/{uid} στο Firestore (χωρίς το id, που είναι το document id). */
export const userProfileSchema = z.object({
  role: roleSchema,
  fullName: z.string().min(1),
  email: z.string().default(''),
  phone: z.string().nullish(),
  avatarUrl: z.string().nullish(),
  /** Μόνο για γονείς: uid των παιδιών. Ενημερώνεται από τη function linkParentStudent. */
  childIds: z.array(z.string()).default([]),
  /** Μόνο για μαθητές: uid των γονέων. */
  parentIds: z.array(z.string()).default([]),
  active: z.boolean().default(true),
  mustChangePassword: z.boolean().default(false),
});

export type UserProfile = z.infer<typeof userProfileSchema> & { id: string };
