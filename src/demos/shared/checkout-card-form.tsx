"use client";

import {
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export type CardFormHandle = {
  /** Checks the form. Returns a label like "Visa ending 4242", or undefined and shows the first error. */
  check: () => string | undefined;
};

type Field = "num" | "exp" | "cvc";
type Brand = "visa" | "mastercard" | "amex";
type FieldError = { at: Field; text: string };

const BRAND_NAME: Record<Brand, string> = {
  visa: "Visa",
  mastercard: "Mastercard",
  amex: "Amex",
};
const VISA_PATH =
  "M9.112 8.262L5.97 15.758H3.92L2.374 9.775c-.094-.368-.175-.503-.461-.658C1.447 8.864.677 8.627 0 8.479l.046-.217h3.3a.904.904 0 01.894.764l.817 4.338 2.018-5.102zm8.033 5.049c.008-1.979-2.736-2.088-2.717-2.972.006-.269.262-.555.822-.628a3.66 3.66 0 011.913.336l.34-1.59a5.207 5.207 0 00-1.814-.333c-1.917 0-3.266 1.02-3.278 2.479-.012 1.079.963 1.68 1.698 2.04.756.367 1.01.603 1.006.931-.005.504-.602.725-1.16.734-.975.015-1.54-.263-1.992-.473l-.351 1.642c.453.208 1.289.39 2.156.398 2.037 0 3.37-1.006 3.377-2.564m5.061 2.447H24l-1.565-7.496h-1.656a.883.883 0 00-.826.55l-2.909 6.946h2.036l.405-1.12h2.488zm-2.163-2.656l1.02-2.815.588 2.815zm-8.16-4.84l-1.603 7.496H8.34l1.605-7.496z";

const digits = (value: string) => value.replace(/\D/g, "");

function brandOf(number: string): Brand | undefined {
  if (/^4/.test(number)) return "visa";
  if (/^(5[1-5]|2[2-7])/.test(number)) return "mastercard";
  if (/^3[47]/.test(number)) return "amex";
  return undefined;
}

function numberLength(number: string) {
  return brandOf(number) === "amex" ? 15 : 16;
}

/** Spaces the number in groups: 4-6-5 for Amex, 4-4-4-4 for the rest. */
function groupNumber(number: string) {
  const sizes = brandOf(number) === "amex" ? [4, 6, 5] : [4, 4, 4, 4];
  const groups: string[] = [];
  let rest = number;
  for (const size of sizes) {
    groups.push(rest.slice(0, size));
    rest = rest.slice(size);
  }
  return groups.filter(Boolean).join(" ");
}

/** Where the caret goes after the given number of digits, so edits in the middle stay put. */
function caretAfter(formatted: string, count: number) {
  if (count === 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (/\d/.test(formatted[i]) && ++seen === count) return i + 1;
  }
  return formatted.length;
}

/** Reads MM/YY, MM/YYYY and typed digits; a four-digit year becomes its last two. */
function formatExpiry(raw: string, previous: string, adding: boolean) {
  const slash = raw.indexOf("/");
  let month: string;
  let year: string | undefined;
  if (slash >= 0) {
    month = digits(raw.slice(0, slash)).slice(0, 2);
    // A one-digit month is padded at once only when it is being typed fresh;
    // inside an existing date it stays as typed until blur.
    if (month.length === 1 && !previous.includes("/"))
      month = month.padStart(2, "0");
    year = digits(raw.slice(slash + 1));
  } else {
    let value = digits(raw);
    if (/^[2-9]/.test(value)) value = `0${value}`;
    month = value.slice(0, 2);
    year = value.length > 2 ? value.slice(2, 6) : undefined;
  }
  if (year !== undefined)
    year = year.length >= 4 ? year.slice(2, 4) : year.slice(0, 2);
  if (year !== undefined) return `${month}/${year}`;
  return adding && month.length === 2 ? `${month}/` : month;
}

/** Pads a one-digit month on blur, so "1/29" becomes "01/29". */
function padMonth(value: string) {
  return value.indexOf("/") === 1 ? `0${value}` : value;
}

function luhn(number: string) {
  let sum = 0;
  let double = false;
  for (let i = number.length - 1; i >= 0; i--) {
    let digit = Number(number[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

function validate(
  number: string,
  expiry: string,
  cvc: string,
): FieldError | null {
  const n = digits(number);
  if (!n) return { at: "num", text: "Enter your card number." };
  if (n.length < numberLength(n))
    return { at: "num", text: "Enter the full card number." };
  if (!luhn(n))
    return { at: "num", text: "Check the card number. A digit looks wrong." };
  // Reads the month from what is on screen, so "8/29" is August.
  const [monthText = "", yearText = ""] = expiry.split("/");
  const month = Number(digits(monthText).padStart(2, "0"));
  const year = 2000 + Number(digits(yearText));
  if (digits(yearText).length !== 2 || month < 1 || month > 12)
    return { at: "exp", text: "Enter the expiry date, like 08/29." };
  const now = new Date();
  if (
    year < now.getFullYear() ||
    (year === now.getFullYear() && month < now.getMonth() + 1)
  )
    return { at: "exp", text: "This card has expired." };
  if (digits(cvc).length !== (brandOf(n) === "amex" ? 4 : 3))
    return { at: "cvc", text: "Enter the security code from your card." };
  return null;
}

function brandLabel(number: string) {
  const brand = brandOf(number);
  return `${brand ? BRAND_NAME[brand] : "Card"} ending ${number.slice(-4)}`;
}

export function CheckoutCardForm({ ref }: { ref?: Ref<CardFormHandle> }) {
  const [number, setNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [error, setError] = useState<FieldError | null>(null);
  const errorId = useId();
  const numRef = useRef<HTMLInputElement>(null);
  const expRef = useRef<HTMLInputElement>(null);
  const cvcRef = useRef<HTMLInputElement>(null);
  const refs = { num: numRef, exp: expRef, cvc: cvcRef };

  useImperativeHandle(ref, () => ({
    check() {
      const found = validate(number, expiry, cvc);
      setError(found);
      if (found) {
        refs[found.at].current?.focus();
        return undefined;
      }
      return brandLabel(digits(number));
    },
  }));

  function onNumber(event: ChangeEvent<HTMLInputElement>) {
    const el = event.target;
    const before = digits(
      el.value.slice(0, el.selectionStart ?? el.value.length),
    );
    const raw = digits(el.value);
    const trimmed = raw.slice(0, numberLength(raw));
    const adding = raw.length > digits(number).length;
    const complete = adding && trimmed.length === numberLength(trimmed);
    const formatted = groupNumber(trimmed);
    const caret = caretAfter(
      formatted,
      Math.min(before.length, trimmed.length),
    );
    el.value = formatted;
    el.setSelectionRange(caret, caret);
    setNumber(formatted);
    if (complete && !luhn(trimmed)) {
      setError({
        at: "num",
        text: "Check the card number. A digit looks wrong.",
      });
    } else {
      setError(null);
    }
    if (complete && luhn(trimmed)) expRef.current?.focus();
  }

  function onExpiry(event: ChangeEvent<HTMLInputElement>) {
    const adding = digits(event.target.value).length > digits(expiry).length;
    const next = formatExpiry(event.target.value, expiry, adding);
    setExpiry(next);
    setError(null);
    if (adding && digits(expiry).length < 4 && digits(next).length === 4)
      cvcRef.current?.focus();
  }

  function onCvc(event: ChangeEvent<HTMLInputElement>) {
    const max = brandOf(digits(number)) === "amex" ? 4 : 3;
    setCvc(digits(event.target.value).slice(0, max));
    setError(null);
  }

  function backToPrevious(
    event: KeyboardEvent<HTMLInputElement>,
    previous: RefObject<HTMLInputElement | null>,
  ) {
    if (event.key !== "Backspace" || event.currentTarget.value !== "") return;
    event.preventDefault();
    previous.current?.focus();
  }

  function fillTestCard() {
    const year = (new Date().getFullYear() + 3) % 100;
    setNumber(groupNumber("4242424242424242"));
    setExpiry(`08/${String(year).padStart(2, "0")}`);
    setCvc("123");
    setError(null);
  }

  const brand = brandOf(digits(number));

  return (
    <div className="@container">
      <div className="border-input bg-popover overflow-hidden rounded-[14px] border">
        <Cell
          field="num"
          label="Card number"
          value={number}
          placeholder="1234 1234 1234 1234"
          error={error}
          errorId={errorId}
          inputRef={numRef}
          autoComplete="cc-number"
          onChange={onNumber}
          className="rounded-t-[13px]"
          extra={<BrandMarks brand={brand} />}
          hideExtra={!brand}
          extraClassName="@max-[20rem]:top-2.5 @max-[20rem]:bottom-auto"
        />
        <div className="border-input grid grid-cols-2 border-t">
          <Cell
            field="exp"
            label="Expires"
            value={expiry}
            placeholder="MM/YY"
            error={error}
            errorId={errorId}
            inputRef={expRef}
            autoComplete="cc-exp"
            onChange={onExpiry}
            onBlur={() => setExpiry(padMonth)}
            onKeyDown={(event) => backToPrevious(event, numRef)}
            className="rounded-bl-[13px]"
          />
          <Cell
            field="cvc"
            label="Security code"
            value={cvc}
            placeholder={brand === "amex" ? "1234" : "123"}
            error={error}
            errorId={errorId}
            inputRef={cvcRef}
            autoComplete="cc-csc"
            onChange={onCvc}
            onKeyDown={(event) => backToPrevious(event, expRef)}
            className="border-input rounded-br-[13px] border-l"
            extra={<CvcHint />}
          />
        </div>
      </div>
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="mt-3 flex min-h-5 gap-2 px-0.5 text-sm leading-5"
        >
          <CircleAlert
            className="text-destructive mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          {error.text}
        </p>
      ) : (
        <p className="mt-3 flex min-h-5 items-center px-0.5 text-sm leading-5">
          <button
            type="button"
            onClick={fillTestCard}
            className="text-muted-foreground hover:text-foreground text-sm underline-offset-4 transition-colors hover:underline"
          >
            Use a test card
          </button>
        </p>
      )}
    </div>
  );
}

type CellProps = {
  field: Field;
  label: string;
  value: string;
  placeholder: string;
  error: FieldError | null;
  errorId: string;
  inputRef: RefObject<HTMLInputElement | null>;
  autoComplete: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onBlur?: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  className?: string;
  extra?: ReactNode;
  /** Hides the extra from screen readers, so the label reads alone. */
  hideExtra?: boolean;
  /** Classes for the extra's position. */
  extraClassName?: string;
};

function Cell({
  field,
  label,
  value,
  placeholder,
  error,
  errorId,
  inputRef,
  autoComplete,
  onChange,
  onBlur,
  onKeyDown,
  className,
  extra,
  hideExtra,
  extraClassName,
}: CellProps) {
  const bad = error?.at === field;
  return (
    <label
      className={cn(
        "relative block h-[58px] px-3.5 pt-2.5",
        bad
          ? "ring-destructive z-10 ring-[1.5px] ring-inset"
          : "focus-within:ring-foreground focus-within:z-10 focus-within:ring-[1.5px] focus-within:ring-inset",
        className,
      )}
    >
      <span
        className={cn(
          "block text-xs leading-4",
          bad ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {label}
      </span>
      <input
        ref={inputRef}
        value={value}
        placeholder={placeholder}
        inputMode="numeric"
        autoComplete={autoComplete}
        aria-invalid={bad}
        aria-describedby={bad ? errorId : undefined}
        onChange={onChange}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        className="placeholder:text-muted-foreground/60 block w-full bg-transparent text-base leading-6 tracking-[0.01em] tabular-nums outline-none"
      />
      {extra ? (
        <span
          aria-hidden={hideExtra || undefined}
          className={cn(
            "absolute right-3.5 bottom-[13px] flex items-center gap-1.5",
            extraClassName,
          )}
        >
          {extra}
        </span>
      ) : null}
    </label>
  );
}

function BrandMarks({ brand }: { brand?: Brand }) {
  return (
    <span
      className={cn(
        "flex items-center gap-2",
        !brand && "opacity-45 grayscale",
      )}
    >
      {(!brand || brand === "visa") && (
        <svg
          width="34"
          height="11"
          viewBox="0 8 24 8"
          role="img"
          aria-label="Visa"
        >
          <path className="fill-[#1434CB] dark:fill-white" d={VISA_PATH} />
        </svg>
      )}
      {(!brand || brand === "mastercard") && (
        <svg
          width="25"
          height="16"
          viewBox="6 4.5 20 12"
          role="img"
          aria-label="Mastercard"
        >
          <circle cx="12.7" cy="10.5" r="6" fill="#EB001B" />
          <circle cx="19.3" cy="10.5" r="6" fill="#F79E1B" />
          <path d="M16 5.5a6 6 0 0 1 0 10 6 6 0 0 1 0-10Z" fill="#FF5F00" />
        </svg>
      )}
      {(!brand || brand === "amex") && (
        <span className="rounded-[3px] bg-[#016FD0] px-1 py-0.5 text-[9px] leading-none font-bold tracking-wide text-white">
          AMEX
        </span>
      )}
    </span>
  );
}

function CvcHint() {
  return (
    <svg
      width="26"
      height="18"
      viewBox="0 0 26 18"
      className="text-muted-foreground"
      aria-hidden="true"
    >
      <rect
        x=".75"
        y=".75"
        width="24.5"
        height="16.5"
        rx="3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M1 5.5h24" stroke="currentColor" strokeWidth="3" />
      <rect
        x="14"
        y="10"
        width="8"
        height="4.5"
        rx="1"
        className="fill-foreground"
      />
    </svg>
  );
}
