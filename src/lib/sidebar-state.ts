import { createIsomorphicFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/react-start/server";

/** Must match SIDEBAR_COOKIE_NAME in components/ui/sidebar.tsx, which writes it on toggle. */
const SIDEBAR_COOKIE = "sidebar_state";

/**
 * Whether the dashboard sidebar starts expanded. Read on the server too, so a collapsed
 * sidebar stays collapsed on reload instead of flashing open first.
 */
export const readSidebarOpen = createIsomorphicFn()
  .server(() => getCookie(SIDEBAR_COOKIE) !== "false")
  .client(() => !document.cookie.split("; ").includes(`${SIDEBAR_COOKIE}=false`));
