"use client";

import { useState, type FormEvent } from "react";
import { cn } from "@/lib/utils";
import { Spinner, type WalletEmail } from "./connect-wallet-parts";
import {
  focusRing,
  Heading,
  notReady,
  quiet,
  solid,
  wideButton,
} from "./connect-wallet-views";

const CODE_LENGTH = 6;
const field = cn(
  // 16px or more, or iPhones zoom in on the field.
  "h-[52px] w-full rounded-[calc(var(--cw-radius)*0.5625)] bg-(--cw-paper)/75 px-4 text-center text-[17px] shadow-[0_1px_2px_color-mix(in_oklab,var(--cw-shadow)_6%,transparent)] transition-colors duration-150 placeholder:text-(--cw-ink)/55 focus:bg-(--cw-paper)",
  focusRing,
  "focus-visible:ring-inset",
);

/** Email first, then the code from the email. The provider sends both. */
export function EmailLogin({
  email,
  active,
}: {
  email: WalletEmail;
  active: boolean;
}) {
  const [address, setAddress] = useState(email.address ?? "");
  const [code, setCode] = useState("");
  const [seen, setSeen] = useState(email.step);
  if (seen !== email.step) {
    setSeen(email.step);
    // A refused code is never worth keeping.
    if (email.step === "code") setCode("");
  }
  const asksCode = email.step === "code" || email.step === "checking";
  const incomplete = asksCode && code.length < CODE_LENGTH;
  const busy = email.step === "sending" || email.step === "checking";

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!asksCode) email.send(address.trim());
    else if (code.length === CODE_LENGTH) email.verify(code);
  }

  return (
    <form onSubmit={submit}>
      <div
        key={String(asksCode)}
        className="transition-[translate,opacity] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-safe:starting:translate-y-1.5"
      >
        <div className="px-2 pb-6 text-center">
          <Heading>
            {asksCode ? "Check your email" : "Continue with email"}
          </Heading>
          <p
            className={cn(
              "mt-2 text-sm text-pretty [overflow-wrap:anywhere]",
              quiet,
            )}
          >
            {asksCode
              ? `Enter the ${CODE_LENGTH}-digit code sent to ${address || "you"}.`
              : `We’ll send you a ${CODE_LENGTH}-digit code. No password needed.`}
          </p>
        </div>
        {asksCode ? (
          <input
            data-autofocus={active || undefined}
            aria-label="Code from the email"
            aria-invalid={Boolean(email.error)}
            aria-describedby="connect-wallet-email-error"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={CODE_LENGTH}
            placeholder={"•".repeat(CODE_LENGTH)}
            value={code}
            readOnly={busy}
            onChange={(event) => {
              const next = event.target.value.replace(/\D/g, "");
              setCode(next);
              if (next.length === CODE_LENGTH) email.verify(next);
            }}
            className={cn(
              field,
              // The extra space after the last digit would push them off center.
              "pl-[calc(1rem+0.4em)] text-[22px] tracking-[0.4em] tabular-nums",
            )}
          />
        ) : (
          <input
            data-autofocus={active || undefined}
            type="email"
            required
            aria-label="Email address"
            aria-invalid={Boolean(email.error)}
            aria-describedby="connect-wallet-email-error"
            autoComplete="email"
            placeholder="you@example.com"
            value={address}
            readOnly={busy}
            onChange={(event) => setAddress(event.target.value)}
            className={field}
          />
        )}
      </div>
      <p
        id="connect-wallet-email-error"
        role="alert"
        className="px-2 text-center text-sm text-red-800 not-empty:pt-3"
      >
        {email.error}
      </p>
      <button
        type="submit"
        disabled={busy || incomplete}
        className={cn(wideButton, incomplete ? notReady : solid, "mt-2")}
      >
        {busy ? <Spinner /> : null}
        {email.step === "sending"
          ? "Sending"
          : email.step === "checking"
            ? "Checking"
            : "Continue"}
      </button>
    </form>
  );
}
