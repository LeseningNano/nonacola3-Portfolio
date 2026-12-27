import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { fail, ok, success } from "@/lib/api-utils";

type Settings = Record<string, string | boolean>;
type Store = Prisma.TransactionClient;

type SettingWrite<T extends Settings> = {
  expected?: T;
  read: (store: Store) => Promise<T>;
  write: (store: Store) => Promise<T>;
  revalidate: () => void;
};

function conflict<T>(current: T) {
  return ok({ error: "其他页面更新了这些设置，请核对后再保存。", current }, 409);
}

export async function saveSetting<T extends Settings>({ expected, read, write, revalidate }: SettingWrite<T>) {
  try {
    // Older clients still submit unversioned updates and expect a simple acknowledgement.
    if (!expected) {
      await write(db);
      revalidate();
      return success();
    }

    // A concurrent update or first creation between the read and upsert must not
    // win silently. Check inside the same transaction, then return the winning row.
    const result = await db.$transaction(async (tx) => {
      const current = await read(tx);
      if (Object.keys(current).some(key => current[key] !== expected[key])) {
        return { success: false, current };
      }
      return { success: true, current: await write(tx) };
    }, { isolationLevel: "Serializable" });
    if (!result.success) return conflict(result.current);
    revalidate();
    return ok(result);
  } catch (error) {
    if (expected && error && typeof error === "object" && "code" in error &&
      (error.code === "P2034" || error.code === "P2002")) {
      return conflict(await read(db));
    }
    return fail("设置保存失败，请稍后重试。", 500);
  }
}
