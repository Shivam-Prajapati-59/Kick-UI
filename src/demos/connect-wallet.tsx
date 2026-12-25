"use client";

import { ConnectWallet } from "@registry/new-york/components/connect-wallet/connect-wallet";
import {
  FAKE_SENDS,
  FakeSendButton,
  useFakeSend,
  useFakeWallet,
} from "@/demos/shared/fake-wallet";

export default function ConnectWalletDemo() {
  const wallet = useFakeWallet();
  const pay = useFakeSend(wallet, FAKE_SENDS.evm);

  return (
    <div className="flex w-full flex-wrap items-center justify-center gap-3 px-4">
      <ConnectWallet
        wallet={wallet}
        transaction={pay.transaction}
        activity={pay.activity}
      />
      <FakeSendButton
        wallet={wallet}
        title={pay.title}
        busy={pay.busy}
        onSend={pay.send}
      />
    </div>
  );
}
