import { z } from 'zod';

export const loginSchema = z.object({
  phone: z.string().trim().regex(/^\+?\d{10,13}$/, 'Enter a valid mobile number'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});
