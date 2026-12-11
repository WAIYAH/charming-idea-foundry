import type { SessionUser } from "@/lib/domain";

export type AppBindings = {
  Bindings: Env;
  Variables: { user: SessionUser | null };
};
