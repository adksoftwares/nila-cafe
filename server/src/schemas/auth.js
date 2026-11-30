import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().min(1, 'Username or email is required'),
  password: z.string().min(1, 'Password is required')
});

export const pinCheckSchema = z.object({
  pin: z.string().min(4, 'PIN must be at least 4 digits').max(8, 'PIN cannot exceed 8 digits')
});
