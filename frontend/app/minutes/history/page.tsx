import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function MinutesHistoryPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 py-20 text-center">
      <h1 className="text-3xl font-semibold text-su-neutral">
        회의록 전체 기록 (준비 중)
      </h1>
      <p className="text-su-muted">
        전체 회의록 아카이브 페이지는 검색 기능과 연계하여 구현될 예정입니다.
        백엔드 API가 준비되면 날짜/위원회/상태별 필터와 페이지네이션을 제공할
        계획입니다.
      </p>
      <Button asChild>
        <Link href="/minutes">회의록 목록으로 돌아가기</Link>
      </Button>
    </div>
  );
}



