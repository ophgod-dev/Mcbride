import { z } from "zod";
import { QUESTION_KEYS } from "./questions";

export const scoreSchema = z.number().int().min(1).max(7);

// A full set of 8 scores for one resident (used at final submission).
const fullScoreSet = Object.fromEntries(
  QUESTION_KEYS.map((k) => [k, scoreSchema]),
) as Record<(typeof QUESTION_KEYS)[number], typeof scoreSchema>;

export const submissionResidentSchema = z.object({
  residentId: z.string().min(1),
  ...fullScoreSet,
});

export const submitSchema = z.object({
  ratings: z.array(submissionResidentSchema).min(1),
});

// Draft scores may be partial / null while in progress.
const partialScoreSet = Object.fromEntries(
  QUESTION_KEYS.map((k) => [k, scoreSchema.nullable().optional()]),
) as Record<(typeof QUESTION_KEYS)[number], z.ZodOptional<z.ZodNullable<typeof scoreSchema>>>;

export const draftResidentSchema = z.object({
  residentId: z.string().min(1),
  ...partialScoreSet,
});

export const draftSchema = z.object({
  ratings: z.array(draftResidentSchema),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
});

export const createRoundSchema = z.object({
  name: z.string().min(1).max(200),
  minResponses: z.number().int().min(1).max(100).optional(),
});

export const updateRoundSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  minResponses: z.number().int().min(1).max(100).optional(),
  status: z.enum(["DRAFT", "ACTIVE", "CLOSED"]).optional(),
});

export const evaluatorSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  role: z.string().min(1).max(50),
});

export const evaluatorUpdateSchema = evaluatorSchema.partial();

export const residentSchema = z.object({
  name: z.string().min(1).max(100),
});

export const residentUpdateSchema = residentSchema.partial();

export const bulkEvaluatorSchema = z.object({
  evaluators: z.array(evaluatorSchema).min(1).max(500),
});

export const bulkResidentSchema = z.object({
  residents: z.array(residentSchema).min(1).max(500),
});
