"use client";

import { useCallback, useMemo, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { ChevronLeft, ChevronRight, Maximize, ZoomIn, ZoomOut, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

// react-pdf v10에서 권장하는 워커 설정
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface PdfViewerProps {
  url: string;
  initialScale?: number;
}

const MIN_SCALE = 0.5;
const MAX_SCALE = 2.5;
const SCALE_STEP = 0.25;

export function PdfViewer({ url, initialScale = 1.0 }: PdfViewerProps) {
  const [numPages, setNumPages] = useState<number | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(initialScale);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const handleDocumentLoadSuccess = useCallback(
    ({ numPages: nextNumPages }: { numPages: number }) => {
      setNumPages(nextNumPages);
      setPageNumber(1);
      setIsLoading(false);
      setError(null);
    },
    [],
  );

  const handleDocumentLoadError = useCallback((err: Error) => {
    console.error("PDF 로드 오류:", err);
    setError("PDF 파일을 불러올 수 없습니다.");
    setIsLoading(false);
  }, []);

  const handlePrevious = useCallback(() => {
    setPageNumber((prev) => Math.max(prev - 1, 1));
  }, []);

  const handleNext = useCallback(() => {
    setPageNumber((prev) => (numPages ? Math.min(prev + 1, numPages) : prev + 1));
  }, [numPages]);

  const handleZoomIn = useCallback(() => {
    setScale((prev) => Math.min(prev + SCALE_STEP, MAX_SCALE));
  }, []);

  const handleZoomOut = useCallback(() => {
    setScale((prev) => Math.max(prev - SCALE_STEP, MIN_SCALE));
  }, []);

  const handleFitWidth = useCallback(() => {
    setScale(1);
  }, []);

  const navigationDisabled = useMemo(
    () => numPages === null || numPages <= 1,
    [numPages],
  );

  // URL이 없으면 오류 표시
  if (!url) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-su-muted">
        <AlertCircle className="h-12 w-12 mb-4 opacity-50" />
        <p>PDF 파일 경로가 없습니다.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-full border border-su-border/80 bg-white px-3 py-2 shadow-sm">
        <div className="flex items-center gap-2 text-sm text-su-muted">
          <span>페이지</span>
          <span className="font-semibold text-su-neutral">
            {pageNumber}
          </span>
          <span className="text-su-muted">/ {numPages ?? "-"}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="icon"
            onClick={handleZoomOut}
            disabled={scale <= MIN_SCALE}
            aria-label="축소"
          >
            <ZoomOut className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            onClick={handleZoomIn}
            disabled={scale >= MAX_SCALE}
            aria-label="확대"
          >
            <ZoomIn className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            onClick={handleFitWidth}
            aria-label="기본 크기"
          >
            <Maximize className="h-4 w-4" />
          </Button>
          <div className="mx-2 h-4 w-px bg-su-border" />
          <Button
            variant="secondary"
            size="icon"
            onClick={handlePrevious}
            disabled={navigationDisabled || pageNumber <= 1}
            aria-label="이전 페이지"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            onClick={handleNext}
            disabled={navigationDisabled || (numPages ? pageNumber >= numPages : false)}
            aria-label="다음 페이지"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="relative overflow-auto rounded-[var(--radius-xl2)] border border-su-border bg-su-bgsoft min-h-[500px]">
        {error ? (
          <div className="flex flex-col items-center justify-center py-16 text-su-muted">
            <AlertCircle className="h-12 w-12 mb-4 text-red-400" />
            <p className="text-red-600 font-medium">{error}</p>
            <p className="text-sm mt-2">URL: {url}</p>
          </div>
        ) : (
          <div className="flex justify-center bg-su-bgsoft px-4 py-6">
            <Document 
              file={url} 
              onLoadSuccess={handleDocumentLoadSuccess}
              onLoadError={handleDocumentLoadError}
              loading={<PdfSkeleton />}
              error={
                <div className="flex flex-col items-center justify-center py-16 text-su-muted">
                  <AlertCircle className="h-12 w-12 mb-4 text-red-400" />
                  <p className="text-red-600">PDF 파일을 불러올 수 없습니다.</p>
                </div>
              }
            >
              <Page
                pageNumber={pageNumber}
                scale={scale}
                loading={<PdfSkeleton />}
                renderAnnotationLayer={true}
                renderTextLayer={true}
                className={cn(
                  "rounded-lg bg-white shadow-card transition-transform duration-200",
                )}
              />
            </Document>
          </div>
        )}
      </div>
    </div>
  );
}

function PdfSkeleton() {
  return (
    <div className="flex flex-col items-center justify-center h-[600px] w-[500px] rounded-lg border border-dashed border-su-border bg-white/70">
      <Loader2 className="h-8 w-8 animate-spin text-su-primary mb-4" />
      <p className="text-sm text-su-muted">PDF 페이지 로딩 중...</p>
    </div>
  );
}
