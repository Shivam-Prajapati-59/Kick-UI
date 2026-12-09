import type { Instrumentation } from "next";

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { logInfo, shutdownLogs } = await import("@/lib/posthog-logs");

  // Queue and move on: boot never waits on PostHog.
  logInfo("kick-ui server started", {
    node_env: process.env.NODE_ENV ?? "unknown",
  });

  // Flush queued lines only at shutdown.
  process.once("SIGTERM", () => {
    void shutdownLogs();
  });
}

export const onRequestError: Instrumentation.onRequestError = async (
  err,
  request,
  context,
) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { logError, flushLogs } = await import("@/lib/posthog-logs");

  // Only the error type and digest are sent: no message, headers, body or query string.
  const error = err as { name?: unknown; digest?: unknown };
  logError("server request error", {
    error_name: typeof error?.name === "string" ? error.name : "UnknownError",
    error_digest: typeof error?.digest === "string" ? error.digest : "",
    http_method: request.method,
    path: request.path.split("?")[0],
    route_path: context.routePath,
    route_type: context.routeType,
    router_kind: context.routerKind,
    render_source: context.renderSource ?? "",
  });
  await flushLogs();
};
