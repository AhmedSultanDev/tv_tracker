import { today } from "@/lib/dates";
import { buildBackup } from "@/lib/export";
import { getCurrentUserId } from "@/lib/user";

/** Download the whole library as a JSON backup file. */
export async function GET() {
  const userId = await getCurrentUserId();
  const backup = await buildBackup(userId);
  return new Response(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="ahmed-show-tracker-backup-${today()}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
