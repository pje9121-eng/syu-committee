import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function MinuteNotFound() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
      <h1 className="text-2xl font-semibold text-su-neutral">
        회의록을 찾을 수 없습니다.
      </h1>
      <p className="max-w-md text-su-muted">
        요청하신 회의록이 존재하지 않거나 삭제되었을 수 있습니다. 목록으로
        돌아가 다시 확인해 주세요.
      </p>
      <Button asChild>
        <Link href="/minutes">회의록 목록으로 이동</Link>
      </Button>
    </div>
  );
}



