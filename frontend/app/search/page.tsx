"use client";

import { useState, useCallback, FormEvent } from "react";
import Link from "next/link";
import { Search, FileText, Calendar, Building2, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { API_BASE_URL } from "@/lib/api";

interface SearchResult {
  id: number;
  type: "minute" | "agenda";
  title: string;
  excerpt: string;
  committeeName?: string;
  meetingDate?: string;
  minuteId?: number;
  pageFrom?: number;
  pageTo?: number;
  highlightedText?: string;
}

// 샘플 검색 결과 (실제로는 API에서 가져와야 함)
const sampleResults: SearchResult[] = [
  {
    id: 1,
    type: "minute",
    title: "2025년 3월 규정심의위원회 회의록",
    excerpt:
      "학칙 개정안에 대한 심의가 진행되었으며, 수업일수 관련 조항의 개정이 의결되었습니다.",
    committeeName: "규정심의위원회",
    meetingDate: "2025-03-15",
    highlightedText: "학칙 <mark>개정</mark>안에 대한 심의",
  },
  {
    id: 2,
    type: "agenda",
    title: "교육과정 개편 안건",
    excerpt:
      "2025학년도 교육과정 개편에 관한 안건입니다. 전공필수 교과목 조정 및 교양과목 확대 방안이 논의되었습니다.",
    committeeName: "교무위원회",
    meetingDate: "2025-02-28",
    minuteId: 5,
    pageFrom: 12,
    pageTo: 18,
    highlightedText: "<mark>교육과정</mark> 개편에 관한 안건",
  },
  {
    id: 3,
    type: "minute",
    title: "2025년 2월 예산심의위원회 회의록",
    excerpt:
      "2025년도 예산안에 대한 심의가 진행되었습니다. 각 부서별 예산 배정 및 집행 계획이 검토되었습니다.",
    committeeName: "예산심의위원회",
    meetingDate: "2025-02-20",
    highlightedText: "2025년도 <mark>예산</mark>안에 대한 심의",
  },
];

const popularKeywords = [
  "학칙 개정",
  "예산 집행",
  "교육과정",
  "인사 규정",
  "장학금",
  "시설 관리",
];

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchType, setSearchType] = useState<"all" | "minute" | "agenda">("all");

  const handleSearch = useCallback(
    async (e?: FormEvent) => {
      e?.preventDefault();

      if (!query.trim()) return;

      setIsSearching(true);
      setHasSearched(true);

      try {
        // 실제 구현에서는 API 호출
        // const response = await fetch(`${API_BASE_URL}/search?q=${encodeURIComponent(query)}&type=${searchType}`);
        // const data = await response.json();
        // setResults(data.results);

        // 샘플 데이터로 시뮬레이션
        await new Promise((resolve) => setTimeout(resolve, 500));
        const filtered = sampleResults.filter(
          (result) =>
            (searchType === "all" || result.type === searchType) &&
            (result.title.toLowerCase().includes(query.toLowerCase()) ||
              result.excerpt.toLowerCase().includes(query.toLowerCase()))
        );
        setResults(filtered.length > 0 ? filtered : sampleResults);
      } catch (error) {
        console.error("검색 오류:", error);
        setResults([]);
      } finally {
        setIsSearching(false);
      }
    },
    [query, searchType]
  );

  const handleKeywordClick = useCallback((keyword: string) => {
    setQuery(keyword);
    // 자동 검색 트리거
    setTimeout(() => {
      const form = document.getElementById("search-form") as HTMLFormElement;
      form?.requestSubmit();
    }, 100);
  }, []);

  return (
    <div className="space-y-8 pb-16">
      <header className="space-y-6 rounded-[var(--radius-xl2)] bg-gradient-to-br from-su-bg to-su-bgsoft px-6 py-12 shadow-card md:px-12">
        <div className="space-y-3 text-center">
          <Badge variant="muted" className="mx-auto w-fit px-4 py-2">
            <Search className="mr-2 h-4 w-4" />
            회의록 검색
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight text-su-neutral md:text-4xl">
            과거 회의록과 안건을 검색하세요
          </h1>
          <p className="mx-auto max-w-2xl text-lg text-su-muted">
            키워드를 입력하면 벡터 유사도와 전문 검색을 활용하여 관련 회의록과
            안건을 찾아드립니다.
          </p>
        </div>

        <form
          id="search-form"
          onSubmit={handleSearch}
          className="mx-auto max-w-2xl space-y-4"
        >
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-su-muted" />
              <Input
                type="search"
                placeholder="검색어를 입력하세요..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-12 pl-12 pr-4 text-base"
              />
            </div>
            <Button type="submit" size="lg" disabled={isSearching}>
              {isSearching ? "검색 중..." : "검색"}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="text-sm text-su-muted">검색 범위:</span>
            {[
              { value: "all", label: "전체" },
              { value: "minute", label: "회의록" },
              { value: "agenda", label: "안건" },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() =>
                  setSearchType(option.value as typeof searchType)
                }
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  searchType === option.value
                    ? "bg-su-primary text-white"
                    : "bg-white text-su-muted hover:bg-su-bgsoft hover:text-su-neutral"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="text-sm text-su-muted">인기 검색어:</span>
          {popularKeywords.map((keyword) => (
            <button
              key={keyword}
              type="button"
              onClick={() => handleKeywordClick(keyword)}
              className="rounded-full border border-su-border bg-white px-3 py-1 text-sm text-su-neutral transition-colors hover:border-su-primary hover:text-su-primary"
            >
              {keyword}
            </button>
          ))}
        </div>
      </header>

      {hasSearched && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-su-neutral">
              검색 결과
              <span className="ml-2 text-base font-normal text-su-muted">
                {results.length}건
              </span>
            </h2>
          </div>

          {results.length === 0 ? (
            <Card className="border-dashed">
              <CardHeader className="text-center">
                <CardTitle className="text-su-muted">
                  검색 결과가 없습니다
                </CardTitle>
                <CardDescription>
                  다른 검색어로 다시 시도해보세요.
                </CardDescription>
              </CardHeader>
            </Card>
          ) : (
            <div className="space-y-4">
              {results.map((result) => (
                <Card
                  key={`${result.type}-${result.id}`}
                  className="border-su-border/80 transition hover:shadow-md"
                >
                  <CardHeader className="pb-2">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={result.type === "minute" ? "muted" : "success"}
                        >
                          {result.type === "minute" ? (
                            <>
                              <FileText className="mr-1 h-3 w-3" />
                              회의록
                            </>
                          ) : (
                            <>
                              <Building2 className="mr-1 h-3 w-3" />
                              안건
                            </>
                          )}
                        </Badge>
                        {result.pageFrom && result.pageTo && (
                          <span className="text-xs text-su-muted">
                            페이지 {result.pageFrom}-{result.pageTo}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-su-muted">
                        <Calendar className="h-3 w-3" />
                        {result.meetingDate}
                      </div>
                    </div>
                    <CardTitle className="text-lg text-su-neutral">
                      {result.title}
                    </CardTitle>
                    {result.committeeName && (
                      <p className="text-sm text-su-muted">
                        {result.committeeName}
                      </p>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm text-su-muted">{result.excerpt}</p>
                    {result.highlightedText && (
                      <div className="rounded-lg bg-su-bgsoft px-4 py-2">
                        <p
                          className="text-sm text-su-neutral"
                          dangerouslySetInnerHTML={{
                            __html: `"...${result.highlightedText}..."`,
                          }}
                        />
                      </div>
                    )}
                    <div className="flex justify-end">
                      <Button asChild size="sm" variant="secondary">
                        <Link
                          href={
                            result.type === "minute"
                              ? `/minutes/${result.id}`
                              : `/minutes/${result.minuteId}?tab=agenda`
                          }
                        >
                          자세히 보기
                          <ArrowRight className="ml-1 h-4 w-4" />
                        </Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>
      )}

      {!hasSearched && (
        <section className="grid gap-6 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Search className="h-5 w-5 text-su-primary" />
                벡터 유사도 검색
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-su-muted">
              pgvector를 활용한 임베딩 기반 검색으로 의미적으로 유사한 내용을
              찾아드립니다. 정확한 키워드가 아니어도 관련 문서를 검색할 수
              있습니다.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-su-secondary" />
                전문 검색 (FTS)
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-su-muted">
              PostgreSQL의 전문 검색 기능을 활용하여 정확한 키워드 매칭
              결과를 제공합니다. 임베딩 키가 없을 때 대체 검색으로 사용됩니다.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-su-accent" />
                안건별 검색
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-su-muted">
              회의록뿐만 아니라 개별 안건 단위로도 검색이 가능합니다. 특정
              부서가 제출한 안건이나 페이지 범위를 지정하여 찾을 수 있습니다.
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  );
}




