"use client";

import {
  openConnectWallet,
  type WalletConnection,
  type WalletTransaction,
} from "@registry/new-york/components/connect-wallet/connect-wallet";

/** The app's own button. It leads to the wallet first when one is missing. */
export function TestTransactionButton({
  status,
  transaction,
  title,
  onClick,
}: {
  status: WalletConnection["status"];
  transaction?: WalletTransaction;
  title: string;
  onClick: () => void;
}) {
  const connected = status === "connected";
  // Another one can go out while the first is on its way.
  const busy =
    connected &&
    (transaction?.status === "confirm" ||
      (transaction?.status === "pending" &&
        !!transaction.allow &&
        transaction.allow.step !== "done"));
  return (
    <button
      type="button"
      disabled={busy || status === "checking"}
      onClick={connected ? onClick : openConnectWallet}
      className="border-border h-11 rounded-[15px] border px-4 text-[15px] font-medium transition-[scale,opacity] duration-150 active:scale-[0.97] disabled:opacity-50"
    >
      {status === "wrong-network"
        ? "Switch network to send"
        : connected
          ? title
          : "Connect to send"}
    </button>
  );
}
