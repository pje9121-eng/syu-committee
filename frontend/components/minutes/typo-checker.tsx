"use client";

import { useState, useEffect } from "react";
import { Sparkles, RefreshCw, CheckCircle, XCircle, Clock, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { authFetch } from "@/lib/auth";

interface TypoMatch {
  message: string;
  offset: number;
  length: number;
  replacements: string[];
  context: string;
  rule: string;
}

interface TypoResult {
  matches?: TypoMatch[];
  totalErrors?: number;
  error?: string;
}

interface TypoCheck {
  id: number;
  provider: string;
  status: "queued" | "done" | "error";
  resultJson: TypoResult | null;
  createdAt: string;
  updatedAt?: string;
}

interface TypoCheckerProps {
  minuteId: number;
  initialChecks?: TypoCheck[];
}

const statusConfig = {
  queued: { icon: Clock, label: "검증 중", color: "bg-yellow-100 text-yellow-700" },
  done: { icon: CheckCircle, label: "완료", color: "bg-green-100 text-green-700" },
  error: { icon: XCircle, label: "오류", color: "bg-red-100 text-red-700" },
};

export function TypoChecker({ minuteId, initialChecks = [] }: TypoCheckerProps) {
  const [checks, setChecks] = useState<TypoCheck[]>(initialChecks);
  const [isLoading, setIsLoading] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    loadChecks();
  }, [minuteId]);

  // 검증 중인 항목이 있으면 주기적으로 새로고침
  useEffect(() => {
    const hasQueued = checks.some((c) => c.status === "queued");
    if (hasQueued) {
      const interval = setInterval(() => {
        loadChecks();
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [checks]);

  const loadChecks = async () => {
    try {
      const response = await fetch(`/api/minutes/${minuteId}/typo-checks`);
      if (response.ok) {
        const data = await response.json();
        setChecks(data);
      }
    } catch (error) {
      console.error("오탈자 검증 결과 로드 실패:", error);
    }
  };

  const handleRunCheck = async () => {
    setIsRunning(true);
    try {
      await authFetch(`minutes/${minuteId}/typo-checks`, {
        method: "POST",
      });
      // 잠시 대기 후 결과 로드
      setTimeout(() => {
        loadChecks();
        setIsRunning(false);
      }, 1000);
    } catch (error) {
      alert(error instanceof Error ? error.message : "오탈자 검증 실행에 실패했습니다.");
      setIsRunning(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 액션 버튼 */}
      <div className="flex flex-wrap gap-3">
        <Button onClick={handleRunCheck} disabled={isRunning}>
          <Sparkles className="mr-2 h-4 w-4" />
          {isRunning ? "검증 중..." : "오탈자 검증 실행"}
        </Button>
        <Button variant="secondary" onClick={loadChecks} disabled={isLoading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
          새로고침
        </Button>
      </div>

      {/* 검증 결과 목록 */}
      {checks.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <Sparkles className="mx-auto h-12 w-12 text-su-muted opacity-50" />
            <p className="mt-4 text-su-muted">오탈자 검증 결과가 없습니다.</p>
            <p className="text-sm text-su-muted">
              "오탈자 검증 실행" 버튼을 클릭하여 검증을 시작하세요.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {checks.map((check) => {
            const status = statusConfig[check.status];
            const StatusIcon = status.icon;

            return (
              <Card key={check.id} className="border-su-border/80">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <StatusIcon className="h-5 w-5" />
                      {check.provider === "languagetool" ? "LanguageTool" : "OpenAI"} 검증
                    </CardTitle>
                    <Badge className={status.color}>{status.label}</Badge>
                  </div>
                  <CardDescription>
                    {new Date(check.createdAt).toLocaleString("ko-KR")}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {check.status === "queued" && (
                    <div className="flex items-center gap-3 text-sm text-su-muted">
                      <div className="animate-spin h-4 w-4 border-2 border-su-primary border-t-transparent rounded-full"></div>
                      검증이 진행 중입니다. 잠시만 기다려주세요...
                    </div>
                  )}

                  {check.status === "error" && check.resultJson?.error && (
                    <div className="flex items-start gap-3 text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                      <AlertTriangle className="h-5 w-5 flex-shrink-0" />
                      <p>{check.resultJson.error}</p>
                    </div>
                  )}

                  {check.status === "done" && check.resultJson && (
                    <div className="space-y-4">
                      <div className="flex items-center gap-4 text-sm">
                        <span className="font-medium">
                          발견된 오류: {check.resultJson.totalErrors ?? 0}건
                        </span>
                      </div>

                      {check.resultJson.matches && check.resultJson.matches.length > 0 ? (
                        <div className="space-y-3">
                          {check.resultJson.matches.map((match, index) => (
                            <div
                              key={index}
                              className="border border-su-border rounded-lg p-3 bg-white"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex-1">
                                  <p className="font-medium text-su-neutral">
                                    {match.message}
                                  </p>
                                  <p className="text-sm text-su-muted mt-1">
                                    규칙: {match.rule}
                                  </p>
                                  <p className="text-sm text-su-muted mt-1 font-mono bg-gray-50 p-2 rounded">
                                    &quot;{match.context}&quot;
                                  </p>
                                </div>
                              </div>
                              {match.replacements.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-2">
                                  <span className="text-sm text-su-muted">추천 수정:</span>
                                  {match.replacements.map((rep, i) => (
                                    <Badge key={i} variant="muted" className="font-mono">
                                      {rep}
                                    </Badge>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-4 bg-green-50 rounded-lg">
                          <CheckCircle className="mx-auto h-8 w-8 text-green-600" />
                          <p className="mt-2 text-green-700 font-medium">
                            오탈자가 발견되지 않았습니다!
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}


