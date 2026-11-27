import { Global, Module } from "@nestjs/common";
import { drizzleProvider, DRIZZLE_DB } from "./drizzle.provider";

@Global()
@Module({
  providers: [drizzleProvider],
  exports: [DRIZZLE_DB],
})
export class DatabaseModule {}
