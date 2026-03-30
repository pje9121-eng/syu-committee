import Link from "next/link";
import {
  BookOpen,
  FileText,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Calendar,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// 가이드라인 데이터 (실제로는 API에서 가져와야 함)
const guidelines = [
  {
    id: 1,
    title: "회의록 작성 가이드",
    description:
      "행정위원회 회의록을 작성할 때 참고해야 할 기본 양식과 주의사항을 안내합니다.",
    category: "작성법",
    updatedAt: "2025-03-10",
    tags: ["회의록", "양식", "기본"],
  },
  {
    id: 2,
    title: "안건 제출 절차 안내",
    description:
      "부서에서 안건을 제출하는 절차와 필요한 서류, 승인 과정을 상세히 설명합니다.",
    category: "절차",
    updatedAt: "2025-03-08",
    tags: ["안건", "제출", "절차"],
  },
  {
    id: 3,
    title: "PDF 업로드 규격",
    description:
      "회의록 PDF 파일 업로드 시 권장되는 파일 크기, 해상도, 형식 등의 규격을 안내합니다.",
    category: "기술",
    updatedAt: "2025-03-05",
    tags: ["PDF", "업로드", "규격"],
  },
  {
    id: 4,
    title: "오탈자 검증 프로세스",
    description:
      "LanguageTool과 OpenAI를 활용한 오탈자 검증 프로세스와 결과 해석 방법을 설명합니다.",
    category: "검증",
    updatedAt: "2025-02-28",
    tags: ["오탈자", "검증", "AI"],
  },
  {
    id: 5,
    title: "위원회 운영 정책 안내",
    description:
      "행정위원회 운영 절차, 투표 규칙, 참석 기준 등 위원회 운영 정책을 안내합니다.",
    category: "정책",
    updatedAt: "2025-02-25",
    tags: ["위원회", "운영", "정책"],
  },
];

// 자주 묻는 질문
const faqs = [
  {
    question: "회의록을 수정하려면 어떻게 해야 하나요?",
    answer:
      "업로드된 회의록은 관리자 권한이 있는 사용자만 수정할 수 있습니다. 대시보드에서 해당 회의록을 선택하여 수정하실 수 있습니다.",
  },
  {
    question: "오탈자 검증은 언제 실행되나요?",
    answer:
      "회의록 업로드 직후 자동으로 오탈자 검증이 실행됩니다. 필요시 관리자가 수동으로 재검증을 요청할 수도 있습니다.",
  },
  {
    question: "빠른 승인 점수는 어떻게 획득하나요?",
    answer:
      "회의록 업로드 후 48시간 이내에 승인을 완료하면 빠른 승인 점수(기본 +5점)가 자동으로 부여됩니다.",
  },
  {
    question: "오류 신고는 누가 할 수 있나요?",
    answer:
      "로그인한 모든 부서 담당자가 타 부서 안건의 오류를 신고할 수 있습니다. 관리자가 검증 후 점수가 반영됩니다.",
  },
];

function getCategoryColor(category: string) {
  switch (category) {
    case "작성법":
      return "bg-blue-100 text-blue-800";
    case "절차":
      return "bg-green-100 text-green-800";
    case "기술":
      return "bg-purple-100 text-purple-800";
    case "검증":
      return "bg-orange-100 text-orange-800";
    case "정책":
      return "bg-pink-100 text-pink-800";
    default:
      return "bg-gray-100 text-gray-800";
  }
}

export default function GuidelinesPage() {
  return (
    <div className="space-y-12 pb-16">
      <header className="space-y-6 rounded-[var(--radius-xl2)] bg-gradient-to-br from-su-bg to-su-bgsoft px-6 py-12 shadow-card md:px-12">
        <div className="space-y-3 text-center">
          <Badge variant="muted" className="mx-auto w-fit px-4 py-2">
            <BookOpen className="mr-2 h-4 w-4" />
            가이드라인
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight text-su-neutral md:text-4xl">
            안건 작성 기준 및 작성법 안내
          </h1>
          <p className="mx-auto max-w-2xl text-lg text-su-muted">
            회의록 작성, 안건 제출, 오탈자 검증 등 업무에 필요한 가이드라인을
            확인하세요. 관리자가 작성한 최신 기준을 제공합니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button asChild size="lg">
            <Link href="/guidelines/1">
              <FileText className="mr-2 h-4 w-4" />
              회의록 작성 가이드 보기
            </Link>
          </Button>
          <Button asChild variant="secondary" size="lg">
            <Link href="/laws">
              <BookOpen className="mr-2 h-4 w-4" />
              국계령 조항 보기
            </Link>
          </Button>
          <Button asChild variant="secondary" size="lg">
            <Link href="/admin/guidelines">
              <FileText className="mr-2 h-4 w-4" />
              가이드 편집 (관리자)
            </Link>
          </Button>
        </div>
      </header>

      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-semibold text-su-neutral">
            전체 가이드라인
          </h2>
          <div className="flex items-center gap-2 text-sm text-su-muted">
            <span>총 {guidelines.length}개</span>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {guidelines.map((guide) => (
            <Card
              key={guide.id}
              className="flex flex-col border-su-border/80 transition hover:shadow-md"
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${getCategoryColor(guide.category)}`}
                  >
                    {guide.category}
                  </span>
                  <div className="flex items-center gap-1 text-xs text-su-muted">
                    <Calendar className="h-3 w-3" />
                    {guide.updatedAt}
                  </div>
                </div>
                <CardTitle className="text-lg text-su-neutral">
                  {guide.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-between gap-4">
                <CardDescription>{guide.description}</CardDescription>
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1">
                    {guide.tags.map((tag) => (
                      <Badge key={tag} variant="muted" className="text-xs">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                  <Button
                    asChild
                    variant="secondary"
                    size="sm"
                    className="w-full"
                  >
                    <Link href={`/guidelines/${guide.id}`}>
                      자세히 보기
                      <ArrowRight className="ml-1 h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="text-2xl font-semibold text-su-neutral">
          자주 묻는 질문
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {faqs.map((faq, index) => (
            <Card key={index} className="border-su-border/80">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-start gap-2 text-base text-su-neutral">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-su-primary" />
                  {faq.question}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="flex items-start gap-2 text-sm text-su-muted">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-su-success" />
                  {faq.answer}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="text-2xl font-semibold text-su-neutral">빠른 링크</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="border-su-primary/30 bg-su-primary/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-su-primary">
                <FileText className="h-5 w-5" />
                회의록 관리
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-su-muted">
                회의록 업로드, 검토, 승인 현황을 확인하세요.
              </p>
              <Button asChild variant="secondary" size="sm">
                <Link href="/minutes">회의록 목록 보기</Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="border-su-secondary/30 bg-su-secondary/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-su-secondary">
                <BookOpen className="h-5 w-5" />
                국계령 조항
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-su-muted">
                자주 사용되는 국계령 조항을 참고하세요.
              </p>
              <Button asChild variant="secondary" size="sm">
                <Link href="/laws">조항 목록 보기</Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="border-su-accent/30 bg-su-accent/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-su-accent">
                <AlertCircle className="h-5 w-5" />
                관리자 문의
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-su-muted">
                추가 문의 사항이 있으시면 관리자에게 연락하세요.
              </p>
              <Button asChild variant="secondary" size="sm">
                <Link href="/support">문의하기</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}




