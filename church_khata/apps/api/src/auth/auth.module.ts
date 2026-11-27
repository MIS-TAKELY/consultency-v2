import { Module, Global } from "@nestjs/common";
import { auth } from "./auth";

export const BETTER_AUTH = Symbol("BETTER_AUTH");

@Global()
@Module({
  providers: [
    {
      provide: BETTER_AUTH,
      useValue: auth,
    },
  ],
  exports: [BETTER_AUTH],
})
export class AuthModule {}
