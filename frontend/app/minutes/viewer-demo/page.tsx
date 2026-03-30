import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function ViewerDemoPage() {
  return (
    <div className="space-y-10 pb-20">
      <div className="space-y-4 text-center">
        <Badge variant="muted" className="px-4 py-2 text-sm">
          뷰어 프로토타입
        </Badge>
        <h1 className="text-3xl font-semibold text-su-neutral">
          회의록 뷰어 화면은 PDF 확인 및 점검 중심으로 설계되고 있습니다.
        </h1>
        <p className="mx-auto max-w-2xl text-su-muted">
          PDF 뷰어, 안건 리스트, 오탈자 결과, 승인/이슈 상태를 통합 탭으로
          제공하여 담당자가 단일 화면에서 점검을 마칠 수 있도록 구성합니다.
        </p>
        <Button asChild>
          <Link href="/minutes/1">예시 회의록 열기</Link>
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {[
          {
            title: "PDF 뷰어",
            description:
              "페이지 이동, 확대/축소, 텍스트 검색을 제공하며, 안건 페이지 범위와 연동됩니다.",
          },
          {
            title: "안건 탭",
            description:
              "회의록 안건을 제출 부서와 함께 열람하고, 부서별 점검 코멘트 UI를 추가할 예정입니다.",
          },
          {
            title: "오탈자/오류 탭",
            description:
              "오탈자 결과와 오류 신고를 확인하고, 담당자와 관리자 간 커뮤니케이션을 지원합니다.",
          },
          {
            title: "점수/승인 탭",
            description:
              "승인 처리 현황과 부서별 점수를 확인하고, 48시간 내 승인 여부를 한눈에 제공합니다.",
          },
        ].map((item) => (
          <Card key={item.title} className="border-su-border/80">
            <CardHeader>
              <CardTitle>{item.title}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-su-muted">
              {item.description}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-su-border/80 bg-su-bgsoft/60">
        <CardHeader>
          <CardTitle>향후 계획</CardTitle>
          <CardDescription>
            Supabase Storage 연동과 PDF 텍스트 추출 파이프라인이 준비되면 다음
            기능을 추가할 예정입니다.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm text-su-muted md:grid-cols-2">
          <div>
            <span className="font-semibold text-su-neutral">
              · PDF 텍스트 하이라이트
            </span>
            <p>
              오탈자 결과와 오류 신고 지점을 PDF 페이지에 직접 표시해 점검
              시간을 단축합니다.
            </p>
          </div>
          <div>
            <span className="font-semibold text-su-neutral">
              · Supabase Auth 연동
            </span>
            <p>
              사용자 역할에 따라 접근 가능한 탭/버튼을 다르게 노출하고, 활동
              이력을 추적합니다.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}



