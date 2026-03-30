import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, User, Tag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// 가이드라인 상세 데이터 (실제로는 API에서 가져와야 함)
const guidelinesData: Record<
  string,
  {
    id: number;
    title: string;
    category: string;
    updatedAt: string;
    updatedBy: string;
    tags: string[];
    content: string;
  }
> = {
  "1": {
    id: 1,
    title: "회의록 작성 가이드",
    category: "작성법",
    updatedAt: "2025-03-10",
    updatedBy: "관리자",
    tags: ["회의록", "양식", "기본"],
    content: `
# 회의록 작성 가이드

행정위원회 회의록을 작성할 때 참고해야 할 기본 양식과 주의사항을 안내합니다.

## 1. 기본 구성 요소

회의록은 다음 항목을 반드시 포함해야 합니다:

- **회의 일시**: YYYY년 MM월 DD일 HH:MM 형식
- **회의 장소**: 구체적인 장소 명시
- **참석자**: 직위와 성명 기재
- **안건**: 번호와 제목 명시
- **심의 내용**: 각 안건별 논의 내용 요약
- **의결 사항**: 가결/부결/보류 등 명확히 기재

## 2. 작성 원칙

### 2.1 객관성 유지
- 개인적인 의견이나 해석을 배제합니다.
- 발언 내용을 있는 그대로 기록합니다.

### 2.2 명확성
- 전문용어 사용 시 괄호 안에 설명을 추가합니다.
- 약어는 첫 등장 시 풀어서 기재합니다.

### 2.3 일관성
- 동일한 용어를 일관되게 사용합니다.
- 문서 전체에서 같은 형식을 유지합니다.

## 3. PDF 업로드 시 주의사항

- 파일 크기: 50MB 이하 권장
- 해상도: 300dpi 이상 권장
- 형식: PDF/A 형식 권장 (장기 보존용)
- 파일명: [위원회명]_[회의일자]_회의록.pdf

## 4. 체크리스트

업로드 전 다음 항목을 확인하세요:

- [ ] 모든 필수 항목이 작성되었는가?
- [ ] 오탈자가 없는가?
- [ ] 페이지 번호가 올바르게 매겨져 있는가?
- [ ] 첨부 자료가 누락되지 않았는가?
- [ ] 문서 보안 등급이 적절한가?
    `,
  },
  "2": {
    id: 2,
    title: "안건 제출 절차 안내",
    category: "절차",
    updatedAt: "2025-03-08",
    updatedBy: "관리자",
    tags: ["안건", "제출", "절차"],
    content: `
# 안건 제출 절차 안내

부서에서 안건을 제출하는 절차와 필요한 서류, 승인 과정을 상세히 설명합니다.

## 1. 제출 자격

안건을 제출할 수 있는 자격은 다음과 같습니다:

- 각 부서의 부서장 또는 부서장이 지정한 담당자
- 시스템에 등록된 부서 담당자 계정 보유자

## 2. 제출 절차

### 2.1 사전 준비
1. 안건 내용 검토 및 관련 자료 수집
2. 부서 내 사전 협의 완료
3. 필요시 관련 부서와 사전 조율

### 2.2 시스템 등록
1. 포털 로그인
2. 회의록 뷰어에서 해당 회의록 선택
3. '안건 추가' 버튼 클릭
4. 안건 정보 입력:
   - 안건 제목
   - 요약 (선택사항)
   - 페이지 범위
   - 제출 부서 선택

### 2.3 검토 및 승인
1. 관리자가 제출된 안건 검토
2. 필요시 수정 요청
3. 최종 승인 후 반영

## 3. 제출 기한

- 정기 회의: 회의 개최 7일 전까지
- 임시 회의: 회의 개최 3일 전까지
- 긴급 안건: 회의 당일 오전까지 (사전 승인 필요)

## 4. 주의사항

- 제출 후 수정이 필요한 경우 관리자에게 요청
- 민감한 안건은 보안 등급 확인 후 제출
- 첨부 자료는 PDF 형식으로 통일
    `,
  },
};

interface GuidelineDetailPageProps {
  params: {
    id: string;
  };
}

export default function GuidelineDetailPage({
  params,
}: GuidelineDetailPageProps) {
  const { id } = params;
  const guideline = guidelinesData[id];

  if (!guideline) {
    notFound();
  }

  return (
    <div className="space-y-8 pb-16">
      <header className="space-y-4">
        <Button asChild variant="secondary" size="sm">
          <Link href="/guidelines">
            <ArrowLeft className="mr-2 h-4 w-4" />
            가이드라인 목록
          </Link>
        </Button>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="muted">{guideline.category}</Badge>
            <div className="flex items-center gap-2 text-sm text-su-muted">
              <Calendar className="h-4 w-4" />
              {guideline.updatedAt} 업데이트
            </div>
            <div className="flex items-center gap-2 text-sm text-su-muted">
              <User className="h-4 w-4" />
              {guideline.updatedBy}
            </div>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-su-neutral">
            {guideline.title}
          </h1>
          <div className="flex flex-wrap gap-2">
            {guideline.tags.map((tag) => (
              <Badge key={tag} variant="muted" className="text-xs">
                <Tag className="mr-1 h-3 w-3" />
                {tag}
              </Badge>
            ))}
          </div>
        </div>
      </header>

      <Card className="border-su-border">
        <CardContent className="prose prose-sm max-w-none p-6 md:p-8">
          <div
            className="space-y-4 text-su-neutral"
            dangerouslySetInnerHTML={{
              __html: guideline.content
                .replace(/^# (.+)$/gm, '<h1 class="text-2xl font-bold mt-6 mb-4">$1</h1>')
                .replace(/^## (.+)$/gm, '<h2 class="text-xl font-semibold mt-5 mb-3">$1</h2>')
                .replace(/^### (.+)$/gm, '<h3 class="text-lg font-medium mt-4 mb-2">$1</h3>')
                .replace(/^- \[ \] (.+)$/gm, '<label class="flex items-center gap-2"><input type="checkbox" class="rounded" /> $1</label>')
                .replace(/^- (.+)$/gm, '<li class="ml-4">$1</li>')
                .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
                .replace(/\n\n/g, '</p><p class="my-3">')
                .replace(/^\d+\. (.+)$/gm, '<li class="ml-4 list-decimal">$1</li>'),
            }}
          />
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <Button asChild variant="secondary">
          <Link href="/guidelines">
            <ArrowLeft className="mr-2 h-4 w-4" />
            목록으로
          </Link>
        </Button>
        <div className="flex gap-2">
          <Button asChild variant="secondary">
            <Link href="/minutes">회의록 목록</Link>
          </Button>
          <Button asChild>
            <Link href="/admin">관리자 페이지</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}




