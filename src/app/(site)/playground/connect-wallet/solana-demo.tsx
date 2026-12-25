"use client";

import { useState } from "react";
import {
  ConnectionProvider,
  useConnection,
  useWallet,
  WalletProvider,
} from "@solana/wallet-adapter-react";
import {
  SendTransactionError,
  SystemProgram,
  Transaction,
  TransactionExpiredBlockheightExceededError,
  type BlockhashWithExpiryBlockHeight,
  type PublicKey,
} from "@solana/web3.js";
import {
  ConnectWallet,
  useWalletTransactions,
} from "@registry/new-york/components/connect-wallet/connect-wallet";
import { useSolanaWallet } from "@registry/new-york/components/connect-wallet/connect-wallet-solana";
import { TestTransactionButton } from "./test-transaction";

// What a developer already has in their own app. Installed wallets introduce
// themselves, so the list stays empty.
const NO_EXTRA_WALLETS: [] = [];
const MESSAGE = new TextEncoder().encode(
  "Kick UI playground: test signature. This sends no transaction and costs nothing.",
);

export function SolanaDemo({ need }: { need: "connect" | "sign" | "send" }) {
  return (
    <ConnectionProvider endpoint="https://api.devnet.solana.com">
      <WalletProvider
        wallets={NO_EXTRA_WALLETS}
        autoConnect
        // The pop-up already shows what went wrong.
        onError={() => {}}
      >
        {need === "send" ? (
          <SendButton />
        ) : need === "sign" ? (
          <SignInButton />
        ) : (
          <PlainButton />
        )}
      </WalletProvider>
    </ConnectionProvider>
  );
}

function PlainButton() {
  return <ConnectWallet wallet={useSolanaWallet()} />;
}

const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

/** The way Solana writes a signature. An app can use the bs58 package. */
function base58(bytes: Uint8Array) {
  const digits: number[] = [];
  for (const byte of bytes) {
    let carry = byte;
    for (let i = 0; i < digits.length || carry; i += 1) {
      carry += (digits[i] ?? 0) * 256;
      digits[i] = carry % 58;
      carry = Math.floor(carry / 58);
    }
  }
  const zeros = bytes.findIndex((byte) => byte !== 0);
  return (
    "1".repeat(zeros < 0 ? bytes.length : zeros) +
    digits
      .reverse()
      .map((digit) => BASE58[digit])
      .join("")
  );
}

type DevnetTransaction = BlockhashWithExpiryBlockHeight & {
  signature: string;
  explorerUrl: string;
};

function SendButton() {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const wallet = useSolanaWallet();
  const { transaction, activity, start } = useWalletTransactions({
    account: publicKey?.toBase58(),
    watch: async ({ signature, ...block }: DevnetTransaction) => {
      const outcome = (err: unknown) =>
        err ? "The network turned it down." : undefined;
      try {
        const { value } = await connection.confirmTransaction(
          { signature, ...block },
          "confirmed",
        );
        return outcome(value.err);
      } catch (cause) {
        if (!(cause instanceof TransactionExpiredBlockheightExceededError))
          throw cause;
        // No block can take it anymore, but an earlier one may have.
        const { value } = await connection.getSignatureStatus(signature, {
          searchTransactionHistory: true,
        });
        // Not final yet, so ask again.
        if (value?.confirmationStatus === "processed") throw cause;
        return value
          ? outcome(value.err)
          : "It expired before the network took it. Nothing was sent.";
      }
    },
  });
  const send = async (from: PublicKey): Promise<DevnetTransaction> => {
    if (!signTransaction)
      throw new Error("This wallet can’t sign transactions.");
    if (!(await connection.getBalance(from)))
      throw new Error("You need a little free devnet SOL for the fee.");
    const latest = await connection.getLatestBlockhash();
    // Signed for a recent devnet block, so no other network accepts it. We
    // hand it to devnet ourselves, whatever network the wallet is set to.
    const signed = await signTransaction(
      new Transaction({ feePayer: from, ...latest }).add(
        SystemProgram.transfer({
          fromPubkey: from,
          toPubkey: from,
          lamports: 1,
        }),
      ),
    );
    const signature = base58(signed.signature!);
    try {
      await connection.sendRawTransaction(signed.serialize());
    } catch (cause) {
      // Devnet refused it, so nothing was sent. After any other error, like a
      // lost connection, it may have arrived: watch it instead of offering to
      // send it twice.
      if (cause instanceof SendTransactionError)
        throw new Error(cause.transactionError.message);
    }
    return {
      ...latest,
      signature,
      explorerUrl: `https://solscan.io/tx/${signature}?cluster=devnet`,
    };
  };
  return (
    <>
      <ConnectWallet
        wallet={wallet}
        transaction={transaction}
        activity={activity}
      />
      <TestTransactionButton
        status={wallet.status}
        transaction={transaction}
        title="Send test SOL"
        onClick={() =>
          publicKey &&
          start({
            title: "Send test SOL",
            detail: "to yourself, on devnet",
            send: () => send(publicKey),
          })
        }
      />
    </>
  );
}

function SignInButton() {
  const { publicKey, signMessage } = useWallet();
  const address = publicKey?.toBase58();
  // A real app keeps this on its server.
  const [signedAs, setSignedAs] = useState<string>();
  const wallet = useSolanaWallet({
    signedIn: Boolean(address) && signedAs === address,
    signIn: async () => {
      if (!signMessage) throw new Error("This wallet can’t sign messages.");
      await signMessage(MESSAGE);
      setSignedAs(address);
    },
  });
  return (
    <ConnectWallet
      wallet={{
        ...wallet,
        disconnect: () => {
          setSignedAs(undefined);
          wallet.disconnect();
        },
      }}
    />
  );
}
