import { z } from 'zod';

export const sourceSchema = z.object({
  name: z.string().min(1),
  author: z.string().optional(),
  url: z.string().optional(),
  license: z.string().min(1),
});

export const glossaryTermSchema = z.object({
  term: z.string().min(1),
  translation: z.string().min(1),
  definition: z.string().optional(),
});

export const contentSegmentSchema = z.object({
  index: z.number().int().nonnegative(),
  en: z.string().min(1),
  es: z.string().optional(),
});

export const contentTextInputSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1).optional(),
  title: z.string().min(1),
  titleEs: z.string().optional(),
  language: z.enum(['en', 'es']),
  level: z.enum(['beginner', 'intermediate', 'advanced']),
  difficulty: z.number().int().min(1).max(5).optional(),
  topic: z.enum(['architecture', 'story', 'general', 'drill', 'vocabulary']),
  tags: z.array(z.string()).optional(),
  estimatedMinutes: z.number().positive().optional(),
  source: sourceSchema,
  segments: z.array(contentSegmentSchema).min(1),
  glossary: z.array(glossaryTermSchema).optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
  builtIn: z.boolean().optional(),
});

export type ContentTextInput = z.infer<typeof contentTextInputSchema>;

export const contentBundleSchema = z.object({
  schema: z.literal('ContentTextBundle@1'),
  texts: z.array(contentTextInputSchema),
});

export const drillSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  titleEn: z.string().optional(),
  description: z.string().optional(),
  language: z.enum(['en', 'es']),
  kind: z.enum(['lesson', 'drill']),
  level: z.enum(['beginner', 'intermediate', 'advanced']),
  order: z.number(),
  policy: z.enum(['strict', 'tolerant', 'free']),
  minAccuracy: z.number().min(0).max(100),
  estimatedMinutes: z.number().positive(),
  tags: z.array(z.string()),
  altCodeHints: z.boolean(),
  targetTexts: z.array(z.string().min(1)).min(1),
});

export const drillBundleSchema = z.object({
  schema: z.literal('DrillBundle@1'),
  drills: z.array(drillSchema),
});
