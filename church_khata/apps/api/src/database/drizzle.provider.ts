import { Provider } from "@nestjs/common";
import { getDb, DrizzleDb as DrizzleDbType } from "@church-khata/db";

export const DRIZZLE_DB = Symbol("DRIZZLE_DB");
export const DrizzleDb = Symbol("DrizzleDb");
export type DrizzleDb = DrizzleDbType;

export const drizzleProvider: Provider = {
  provide: DRIZZLE_DB,
  useFactory: (): DrizzleDbType => {
    return getDb();
  },
};
