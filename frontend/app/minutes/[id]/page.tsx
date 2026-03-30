import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileWarning,
  Info,
  Sparkles,
  Users,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PdfViewer } from "@/components/minutes/pdf-viewer";
import { ReviewerManager } from "@/components/minutes/reviewer-manager";
import { TypoChecker } from "@/components/minutes/typo-checker";
import { API_BASE_URL } from "@/lib/api";
import { fetchMinuteById } from "@/lib/minutes";
import { formatAgendaTitleLine } from "@/lib/agenda-title-display";
import { SummaryStatusCard } from "@/components/minutes/summary-status-card";
import {
  formatDateTime,
  formatOptionalDate,
  issueBadgeVariant,
} from "@/lib/minute-utils";

interface MinuteViewerPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function MinuteViewerPage({
  params,
}: MinuteViewerPageProps) {
  const { id } = await params;
  const minuteId = Number(id);

  if (Number.isNaN(minuteId)) {
    notFound();
  }

  let minute;
  try {
    minute = await fetchMinuteById(minuteId);
  } catch (error) {
    console.error("회의록 상세를 불러오는 중 오류 발생:", error);
    notFound();
  }

  // Next.js rewrites를 통해 /uploads가 백엔드로 프록시됨
  // 클라이언트에서는 상대 경로 사용
  const pdfUrl = minute.pdfPath?.startsWith("http")
    ? minute.pdfPath
    : minute.pdfPath ?? "";

  return (
    <div className="space-y-8 pb-20">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-3 text-sm text-su-muted">
          <Link href="/minutes" className="nav-link px-3 py-1">
            회의록 목록
          </Link>
          <span>&middot;</span>
          <span>회의록 ID {minute.id}</span>
        </div>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-semibold text-su-neutral">
              {minute.title}
            </h1>
            <p className="text-su-muted">
              {minute.committee?.name ?? "위원회 미지정"} •{" "}
              {new Date(minute.meetingDate).toLocaleDateString("ko-KR")} • 등록일{" "}
              {new Date(minute.createdAt).toLocaleDateString("ko-KR")}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="muted" className="capitalize">
              {minute.status}
            </Badge>
            <Button asChild variant="secondary">
              <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                PDF 새창 열기
              </a>
            </Button>
            <Button asChild>
              <Link href={`/minutes/final/${minute.id}`}>
                최종회의록 작성
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">개요</TabsTrigger>
          <TabsTrigger value="pdf">PDF 뷰어</TabsTrigger>
          <TabsTrigger value="agenda">안건 목록</TabsTrigger>
          <TabsTrigger value="reviewers">
            <Users className="mr-1 h-4 w-4" />
            열람 부서
          </TabsTrigger>
          <TabsTrigger value="typo">오탈자 결과</TabsTrigger>
          <TabsTrigger value="reviews">검토/승인</TabsTrigger>
          <TabsTrigger value="issues">오류 신고</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>회의록 정보</CardTitle>
              <CardDescription>
                회의록 업로드 및 업데이트 정보를 확인할 수 있습니다.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2 text-sm">
              <div>
                <p className="text-su-muted">위원회</p>
                <p className="font-medium text-su-neutral">
                  {minute.committee?.name ?? "위원회 미지정"}
                </p>
              </div>
              <div>
                <p className="text-su-muted">회의 일자</p>
                <p className="font-medium text-su-neutral">
                  {new Date(minute.meetingDate).toLocaleDateString("ko-KR")}
                </p>
              </div>
              <div>
                <p className="text-su-muted">업로더</p>
                <p className="font-medium text-su-neutral">
                  {minute.uploadedBy
                    ? `${minute.uploadedBy.name} (${minute.uploadedBy.email})`
                    : "등록자 정보 없음"}
                </p>
              </div>
              <div>
                <p className="text-su-muted">상태</p>
                <Badge variant="muted" className="capitalize">
                  {minute.status}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>검증 · 승인 · 오류 현황</CardTitle>
              <CardDescription>
                회의록 점검 진행도를 한눈에 확인할 수 있는 요약입니다.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <SummaryStatusCard
                  icon={Sparkles}
                  title="오탈자 검증"
                  primary={`${minute.typoSummary.completed}건 완료`}
                  secondary={`대기 ${minute.typoSummary.queued}건 · 실패 ${minute.typoSummary.failed}건`}
                  caption={
                    minute.typoSummary.total > 0
                      ? `마지막 실행 ${formatOptionalDate(minute.typoSummary.lastCheckedAt)}`
                      : "아직 실행된 검증이 없습니다."
                  }
                  badge={`총 ${minute.typoSummary.total}회`}
                />
                <SummaryStatusCard
                  icon={ClipboardList}
                  title="검토/승인"
                  primary={`${minute.reviewSummary.approved}건 승인`}
                  secondary={`수정 요청 ${minute.reviewSummary.changesRequested}건`}
                  caption={
                    minute.reviewSummary.total > 0
                      ? `마지막 결정 ${formatOptionalDate(minute.reviewSummary.lastDecisionAt)}`
                      : "진행된 검토 기록이 없습니다."
                  }
                  badge={`총 ${minute.reviewSummary.total}회`}
                />
                <SummaryStatusCard
                  icon={AlertCircle}
                  title="오류 신고"
                  primary={`${minute.issueSummary.open}건 처리 대기`}
                  secondary={`확정 ${minute.issueSummary.verified}건 · 반려 ${minute.issueSummary.rejected}건`}
                  caption={
                    minute.issueSummary.total > 0
                      ? `마지막 업데이트 ${formatOptionalDate(minute.issueSummary.lastUpdatedAt)}`
                      : "등록된 오류 신고가 없습니다."
                  }
                  badge={`총 ${minute.issueSummary.total}건`}
                />
                {/* 점수 정책 기능 제거됨 */}
              </div>
            </CardContent>
          </Card>

        </TabsContent>

        <TabsContent value="pdf">
          <div className="space-y-4">
            <PdfViewer url={pdfUrl} />
            <div className="flex flex-wrap items-center justify-center gap-3 text-sm text-su-muted">
              <Button asChild>
                <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                  PDF 새창 열기
                </a>
              </Button>
              <Button asChild variant="secondary">
                <a href={pdfUrl} download>
                  PDF 다운로드
                </a>
              </Button>
              <p>PDF 파일은 관리자 업로드 경로를 기준으로 불러옵니다.</p>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="agenda" className="space-y-4">
          {minute.agendaItems.length === 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>등록된 안건이 없습니다.</CardTitle>
                <CardDescription>
                  백엔드에 안건 데이터가 연결되면 자동으로 표시됩니다.
                </CardDescription>
              </CardHeader>
            </Card>
          ) : (
            minute.agendaItems.map((agenda) => (
              <Card key={agenda.id} className="border-su-border/80">
                <CardHeader className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <CardTitle className="text-lg text-su-neutral">
                      {formatAgendaTitleLine(agenda.title, agenda.handlingDepartments)}
                    </CardTitle>
                    {agenda.submittingDepartment && (
                      <Badge variant="muted">
                        {agenda.submittingDepartment.name}
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="text-sm text-su-muted">
                  <p>
                    페이지 범위:{" "}
                    {agenda.pageFrom || agenda.pageTo
                      ? `${agenda.pageFrom ?? "?"} - ${agenda.pageTo ?? "?"}쪽`
                      : "정보 없음"}
                  </p>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="reviewers" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-su-primary" />
                열람 부서 관리
              </CardTitle>
              <CardDescription>
                이 회의록을 열람할 수 있는 부서를 관리합니다. 
                각 부서에 열람 가능 페이지 범위를 지정할 수 있습니다.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ReviewerManager minuteId={minute.id} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="typo" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-su-primary" />
                오탈자 검증
              </CardTitle>
              <CardDescription>
                회의록 PDF의 텍스트에서 맞춤법 및 문법 오류를 검증합니다.
                LanguageTool API를 사용하여 한국어 오탈자를 검사합니다.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TypoChecker minuteId={minute.id} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reviews" className="space-y-4">
          {minute.reviewSummary.total > 0 && (
            <p className="text-sm text-su-muted">
              총 {minute.reviewSummary.total}건 • 승인 {minute.reviewSummary.approved} • 수정 요청{" "}
              {minute.reviewSummary.changesRequested} •{" "}
              {minute.reviewSummary.lastDecisionAt
                ? `마지막 결정 ${formatOptionalDate(minute.reviewSummary.lastDecisionAt)}`
                : "검토 기록 없음"}
            </p>
          )}

          {minute.reviews.length === 0 ? (
            <Card className="border-su-border/80">
              <CardHeader>
                <CardTitle>승인 이력이 없습니다.</CardTitle>
                <CardDescription>
                  검토가 진행되면 승인/반려 정보가 여기에 기록됩니다.
                </CardDescription>
              </CardHeader>
            </Card>
          ) : (
            <div className="space-y-3">
              {minute.reviews.map((review) => (
                <Card key={review.id} className="border-su-border/80">
                  <CardHeader className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <CardTitle className="text-base text-su-neutral">
                        {review.reviewerDepartment?.name ?? "부서 미지정"}
                      </CardTitle>
                      <Badge
                        variant={review.decision === "approve" ? "success" : "warning"}
                      >
                        {review.decision === "approve" ? "승인" : "수정 요청"}
                      </Badge>
                    </div>
                    <CardDescription className="flex items-center gap-2 text-xs">
                      <CheckCircle2 className="h-4 w-4" />
                      {formatDateTime(review.createdAt)}
                    </CardDescription>
                  </CardHeader>
                  {review.comment && (
                    <CardContent className="text-sm text-su-muted">
                      <p>{review.comment}</p>
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="issues" className="space-y-4">
          {minute.issueSummary.total > 0 && (
            <p className="text-sm text-su-muted">
              총 {minute.issueSummary.total}건 • 처리 대기 {minute.issueSummary.open} • 확정{" "}
              {minute.issueSummary.verified} • 반려 {minute.issueSummary.rejected} •{" "}
              {minute.issueSummary.lastUpdatedAt
                ? `마지막 업데이트 ${formatOptionalDate(minute.issueSummary.lastUpdatedAt)}`
                : "오류 신고 기록 없음"}
            </p>
          )}

          {minute.issues.length === 0 ? (
            <Card className="border-su-border/80">
              <CardHeader>
                <CardTitle>오류 신고가 없습니다.</CardTitle>
                <CardDescription>
                  타 부서에서 오류 신고를 제출하면 결과가 여기에 표시됩니다.
                </CardDescription>
              </CardHeader>
            </Card>
          ) : (
            <div className="space-y-3">
              {minute.issues.map((issue) => (
                <Card key={issue.id} className="border-su-border/80">
                  <CardHeader className="space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <CardTitle className="text-base text-su-neutral">
                        {issue.reporterDepartment?.name ?? "신고 부서 미지정"}
                      </CardTitle>
                      <Badge variant={issueBadgeVariant(issue.status)}>
                        {issue.status}
                      </Badge>
                    </div>
                    <CardDescription className="flex items-center gap-2 text-xs">
                      <AlertCircle className="h-4 w-4" />
                      {formatDateTime(issue.createdAt)}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm text-su-muted">
                    <p>{issue.description}</p>
                    <div className="flex flex-wrap gap-4">
                      <span className="flex items-center gap-2">
                        <FileWarning className="h-4 w-4" />
                        대상 부서:{" "}
                        <strong className="text-su-neutral">
                          {issue.targetDepartment?.name ?? "미지정"}
                        </strong>
                      </span>
                      <span className="flex items-center gap-2">
                        <Info className="h-4 w-4" />
                        담당자:{" "}
                        <strong className="text-su-neutral">
                          {issue.manager
                            ? `${issue.manager.name} (${issue.manager.email})`
                            : "배정되지 않음"}
                        </strong>
                      </span>
                    </div>
                    {issue.resolvedAt && (
                      <p className="text-xs text-su-muted">
                        해결일: {formatDateTime(issue.resolvedAt)}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
