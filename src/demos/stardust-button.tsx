import { StardustButton } from "@registry/new-york/components/stardust-button/stardust-button";
import { DemoHint } from "@/components/docs/DemoHint";

export default function StardustButtonDemo() {
  return (
    <div className="flex flex-col items-center gap-4">
      <StardustButton className="h-[105px] w-[330px] max-w-full text-[33px]">
        Get Started
      </StardustButton>
      <DemoHint action="hover" />
    </div>
  );
}
