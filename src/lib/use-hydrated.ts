import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False during server rendering and before hydration, true once React runs in the browser.
 * Used to keep credential forms from submitting natively (as a GET with the password in the
 * URL) when someone on a slow connection taps "Log in" before the JavaScript has loaded.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
