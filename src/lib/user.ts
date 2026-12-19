import { cache } from "react";
import { connection } from "next/server";
import { db } from "@/lib/db";

/**
 * The signed-in user. Until accounts are added (with the social features)
 * everything belongs to one local user. Every per-user read goes through
 * here, so this is the single place to plug real authentication in.
 */
export const getCurrentUserId = cache(async (): Promise<number> => {
  // Library data is personal and changes constantly: never prerender it.
  await connection();
  const user = await db.user.upsert({
    where: { id: 1 },
    create: { id: 1, name: "Me" },
    update: {},
    select: { id: true },
  });
  return user.id;
});

export async function getSettings(userId: number) {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { region: true, alertsSeenAt: true },
  });
  return user;
}
