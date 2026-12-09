import { SeverityNumber, type Logger } from "@opentelemetry/api-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import {
  BatchLogRecordProcessor,
  LoggerProvider,
} from "@opentelemetry/sdk-logs";

// Server-only. Dedicated logger for PostHog Logs: it carries only the lines this
// module's callers emit on purpose, not the app's existing console output.
const SERVICE_NAME = "kick-ui";

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim();

function warnMissing(name: string) {
  if (process.env.NODE_ENV !== "production") {
    console.warn(
      `${name} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${name} is configured`,
    );
  }
}

function createLoggerProvider(): LoggerProvider | null {
  if (!token) {
    warnMissing("NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN");
    return null;
  }
  if (!host) {
    warnMissing("NEXT_PUBLIC_POSTHOG_HOST");
    return null;
  }

  return new LoggerProvider({
    resource: resourceFromAttributes({
      "service.name": SERVICE_NAME,
      "deployment.environment.name": process.env.NODE_ENV ?? "unknown",
    }),
    processors: [
      new BatchLogRecordProcessor(
        new OTLPLogExporter({
          url: `${host.replace(/\/+$/, "")}/i/v1/logs`,
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          // Keep delivery from holding anything up when PostHog is slow.
          timeoutMillis: 3000,
        }),
      ),
    ],
  });
}

export const loggerProvider = createLoggerProvider();

// Taken from the provider we construct, not the global `logs` API.
const logger: Logger | null = loggerProvider?.getLogger(SERVICE_NAME) ?? null;

type LogAttributes = Record<string, string | number | boolean>;

/** Queue a log line for PostHog. Never throws and never waits on delivery. */
export function logInfo(body: string, attributes?: LogAttributes) {
  try {
    logger?.emit({
      body,
      severityNumber: SeverityNumber.INFO,
      severityText: "INFO",
      attributes,
    });
  } catch {
    // Logging must never affect the app.
  }
}

export function logError(body: string, attributes?: LogAttributes) {
  try {
    logger?.emit({
      body,
      severityNumber: SeverityNumber.ERROR,
      severityText: "ERROR",
      attributes,
    });
  } catch {
    // Logging must never affect the app.
  }
}

/** Flush queued lines with a short bound; swallows every failure. */
export async function flushLogs() {
  try {
    await loggerProvider?.forceFlush();
  } catch {
    // Delivery problems must not surface in the app.
  }
}

/** Flush and stop the exporter; call only at shutdown. */
export async function shutdownLogs() {
  try {
    await loggerProvider?.shutdown();
  } catch {
    // Delivery problems must not surface in the app.
  }
}
