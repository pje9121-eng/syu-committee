"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Committee } from "@/lib/committees";

const STATUS_OPTIONS = [
  { value: "", label: "전체" },
  { value: "uploaded", label: "업로드됨" },
  { value: "reviewing", label: "검토중" },
  { value: "approved", label: "승인됨" },
];

interface MinutesFilterProps {
  initialStatus?: string;
  initialCommitteeId?: number;
  initialKeyword?: string;
  committees: Committee[];
}

export default function MinutesFilter({
  initialStatus,
  initialCommitteeId,
  initialKeyword,
  committees,
}: MinutesFilterProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState(initialStatus ?? "");
  const [committeeId, setCommitteeId] = useState<string>(
    initialCommitteeId ? String(initialCommitteeId) : "",
  );
  const [keyword, setKeyword] = useState(initialKeyword ?? "");

  const appliedFilters = useMemo(() => {
    return [
      status && STATUS_OPTIONS.find((s) => s.value === status)?.label,
      committeeId &&
        committees.find((committee) => committee.id === Number(committeeId))?.name,
    ]
      .filter(Boolean)
      .map((label) => label as string);
  }, [status, committeeId, committees]);

  const hasFilters = appliedFilters.length > 0 || keyword.length > 0;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const params = new URLSearchParams(searchParams.toString());
    if (status) {
      params.set("status", status);
    } else {
      params.delete("status");
    }
    if (committeeId) {
      params.set("committeeId", committeeId);
    } else {
      params.delete("committeeId");
    }
    if (keyword) {
      params.set("keyword", keyword);
    } else {
      params.delete("keyword");
    }

    router.push(`${pathname}?${params.toString()}`);
  };

  const handleReset = () => {
    setStatus("");
    setCommitteeId("");
    setKeyword("");
    router.push(pathname);
  };

  return (
    <Card className="border-su-border/80">
      <CardHeader className="space-y-2">
        <CardTitle className="text-lg">필터</CardTitle>
        <CardDescription>
          상태, 위원회, 키워드를 조합해 회의록을 빠르게 찾아보세요.
        </CardDescription>
        {hasFilters && (
          <div className="flex flex-wrap gap-2 pt-2 text-sm text-su-muted">
            {appliedFilters.map((filter) => (
              <Badge key={filter} variant="muted">
                {filter}
              </Badge>
            ))}
            {keyword && (
              <Badge variant="muted">
                키워드: <span className="ml-1 text-su-neutral">{keyword}</span>
              </Badge>
            )}
          </div>
        )}
      </CardHeader>
      <CardContent>
        <form
          onSubmit={handleSubmit}
          className="grid gap-4 md:grid-cols-[repeat(4,minmax(0,1fr))] md:items-end"
        >
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-su-neutral">상태</label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger>
                <SelectValue placeholder="전체" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-su-neutral">
              위원회
            </label>
            <Select value={committeeId} onValueChange={setCommitteeId}>
              <SelectTrigger>
                <SelectValue placeholder="전체 위원회" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">전체</SelectItem>
                {committees.map((committee) => (
                  <SelectItem key={committee.id} value={String(committee.id)}>
                    {committee.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2 md:col-span-1 md:flex-[2]">
            <label className="text-sm font-medium text-su-neutral">키워드</label>
            <Input
              placeholder="회의록 제목 검색"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
            />
          </div>
          <div className="flex items-center gap-2 md:justify-end">
            <Button type="submit">적용</Button>
            <Button type="button" variant="secondary" onClick={handleReset}>
              초기화
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}



