import { prisma } from "./db";
import { hashToken } from "./tokens";

/**
 * Resolve an evaluator from a raw invite token by comparing token hashes.
 * Returns the evaluator with its round + residents, or null if not found.
 */
export async function resolveEvaluatorByToken(token: string) {
  if (!token || token.length < 16 || token.length > 200) return null;
  const tokenHash = hashToken(token);
  return prisma.evaluator.findUnique({
    where: { tokenHash },
    include: {
      round: {
        include: { residents: { orderBy: { name: "asc" } } },
      },
      drafts: true,
    },
  });
}
