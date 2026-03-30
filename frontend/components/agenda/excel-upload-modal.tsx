"use client";

import { useState, useRef, useEffect } from "react";
import {
  X,
  Upload,
  FileSpreadsheet,
  Download,
  AlertTriangle,
  CheckCircle,
  Info,
} from "lucide-react";
import * as XLSX from "xlsx";
import { AgendaSection } from "./section-card";

interface TemplateItem {
  id: number;
  name: string;
  description?: string;
  contentJson: {
    blocks: any[];
  };
}

interface ExcelUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (sections: AgendaSection[]) => void;
  /** 선택된 템플릿 ID (검증용) */
  selectedTemplateId?: number | "";
  /** DB 템플릿 목록 */
  templates?: TemplateItem[];
}

interface ParsedRow {
  항목키: string;
  내용: string;
  순서?: number;
}

interface ValidationResult {
  valid: boolean;
  matchedColumns: string[];
  missingColumns: string[];
  extraColumns: string[];
  message: string;
}

export default function ExcelUploadModal({
  isOpen,
  onClose,
  onImport,
  selectedTemplateId,
  templates,
}: ExcelUploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ParsedRow[]>([]);
  const [rawHeaders, setRawHeaders] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 모달 닫힐 때 초기화
  useEffect(() => {
    if (!isOpen) {
      setFile(null);
      setPreview([]);
      setRawHeaders([]);
      setError("");
      setValidation(null);
    }
  }, [isOpen]);

  /**
   * 선택된 템플릿에서 기대하는 컬럼명 추출
   * - 표 블록의 헤더 행 → 컬럼명 목록
   * - 텍스트 블록이 있으면 '항목키', '내용' 기본 추가
   */
  const getExpectedColumns = (): string[] => {
    if (!selectedTemplateId || !templates) return [];

    const template = templates.find((t) => t.id === selectedTemplateId);
    if (!template) return [];

    const columns: string[] = [];
    for (const block of template.contentJson.blocks) {
      if (block.type === "table" && block.rows?.[0]) {
        for (const cell of block.rows[0]) {
          if (cell.isHeader && cell.text) {
            columns.push(cell.text.replace(/\s/g, ""));
          }
        }
      }
    }

    // 표가 없으면 기본 "항목키/내용" 검증
    if (columns.length === 0) {
      return ["항목키", "내용"];
    }
    return columns;
  };

  /**
   * 업로드된 엑셀 헤더와 템플릿 컬럼 매칭 검증
   */
  const validateAgainstTemplate = (headers: string[]): ValidationResult => {
    const expected = getExpectedColumns();
    if (expected.length === 0) {
      return {
        valid: true,
        matchedColumns: headers,
        missingColumns: [],
        extraColumns: [],
        message: "템플릿 검증 건너뜀 (템플릿 미선택)",
      };
    }

    const normalizedHeaders = headers.map((h) => h.replace(/\s/g, ""));
    const normalizedExpected = expected.map((e) => e.replace(/\s/g, ""));

    const matched = normalizedExpected.filter((col) =>
      normalizedHeaders.some(
        (h) => h === col || h.includes(col) || col.includes(h)
      )
    );
    const missing = normalizedExpected.filter(
      (col) =>
        !normalizedHeaders.some(
          (h) => h === col || h.includes(col) || col.includes(h)
        )
    );
    const extra = normalizedHeaders.filter(
      (h) =>
        !normalizedExpected.some(
          (col) => h === col || h.includes(col) || col.includes(h)
        )
    );

    const valid = missing.length === 0;
    let message = "";
    if (valid && extra.length === 0) {
      message = `모든 컬럼이 일치합니다 (${matched.length}개)`;
    } else if (valid && extra.length > 0) {
      message = `필수 컬럼 일치, 추가 컬럼 ${extra.length}개 (무시됨)`;
    } else {
      message = `누락된 컬럼 ${missing.length}개: ${missing.join(", ")}`;
    }

    return { valid, matchedColumns: matched, missingColumns: missing, extraColumns: extra, message };
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    // 파일 형식 검증
    if (
      !selectedFile.name.endsWith(".xlsx") &&
      !selectedFile.name.endsWith(".xls")
    ) {
      setError("엑셀 파일(.xlsx, .xls)만 업로드할 수 있습니다.");
      return;
    }

    // 파일 크기 검증 (5MB)
    if (selectedFile.size > 5 * 1024 * 1024) {
      setError("파일 크기는 5MB 이하여야 합니다.");
      return;
    }

    setFile(selectedFile);
    setError("");
    setLoading(true);
    setValidation(null);

    try {
      const { rows, headers } = await readExcelFile(selectedFile);
      setPreview(rows);
      setRawHeaders(headers);

      // 템플릿 매칭 검증
      if (selectedTemplateId && templates) {
        const result = validateAgainstTemplate(headers);
        setValidation(result);
      }
    } catch (err: any) {
      setError(err.message || "파일을 읽는 중 오류가 발생했습니다.");
      setPreview([]);
      setRawHeaders([]);
    } finally {
      setLoading(false);
    }
  };

  const readExcelFile = (
    file: File
  ): Promise<{ rows: ParsedRow[]; headers: string[] }> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = (e) => {
        try {
          const data = e.target?.result;
          const workbook = XLSX.read(data, { type: "binary" });

          // 시트 찾기
          let sheetName = workbook.SheetNames.find(
            (name) =>
              name === "안건" ||
              name.toLowerCase() === "agenda"
          );
          if (!sheetName) {
            sheetName = workbook.SheetNames[0];
          }
          if (!sheetName) {
            reject(new Error("시트를 찾을 수 없습니다."));
            return;
          }

          const worksheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet) as any[];

          if (jsonData.length === 0) {
            reject(new Error("데이터가 비어 있습니다."));
            return;
          }

          // 헤더 추출
          const headers = Object.keys(jsonData[0]);

          // 컬럼 검증 (최소한 키/내용이 있어야 함)
          const firstRow = jsonData[0];
          const hasKey =
            "항목키" in firstRow ||
            "항목" in firstRow ||
            "제목" in firstRow;
          const hasContent =
            "내용" in firstRow || "본문" in firstRow;

          if (!hasKey || !hasContent) {
            reject(
              new Error(
                "필수 컬럼이 없습니다. '항목키'(또는 '항목', '제목')와 '내용'(또는 '본문') 컬럼이 필요합니다."
              )
            );
            return;
          }

          // 데이터 정규화
          const normalizedData: ParsedRow[] = jsonData.map((row) => ({
            항목키: row["항목키"] || row["항목"] || row["제목"] || "",
            내용: row["내용"] || row["본문"] || "",
            순서: row["순서"] ? Number(row["순서"]) : undefined,
          }));

          // 순서가 있으면 정렬
          normalizedData.sort((a, b) => {
            if (a.순서 !== undefined && b.순서 !== undefined)
              return a.순서 - b.순서;
            if (a.순서 !== undefined) return -1;
            if (b.순서 !== undefined) return 1;
            return 0;
          });

          resolve({ rows: normalizedData, headers });
        } catch (err) {
          reject(
            new Error(
              "엑셀 파일 파싱 오류: " + (err as Error).message
            )
          );
        }
      };

      reader.onerror = () => {
        reject(new Error("파일을 읽는 중 오류가 발생했습니다."));
      };

      reader.readAsBinaryString(file);
    });
  };

  const handleImport = () => {
    if (preview.length === 0) {
      setError("가져올 데이터가 없습니다.");
      return;
    }

    const sections: AgendaSection[] = preview.map(
      (row, index) => ({
        id: `section-${Date.now()}-${index}`,
        title: row.항목키,
        content: row.내용,
        order: index,
        isRequired: ["사업명", "사업내용"].includes(row.항목키),
      })
    );

    onImport(sections);
    handleClose();
  };

  const handleClose = () => {
    setFile(null);
    setPreview([]);
    setRawHeaders([]);
    setError("");
    setValidation(null);
    onClose();
  };

  // 예시 엑셀 다운로드 (선택된 템플릿에서)
  const handleDownloadTemplate = async () => {
    // DB 템플릿이 있으면 서버에서 생성
    if (selectedTemplateId && templates) {
      try {
        const token =
          localStorage.getItem("accessToken") ||
          localStorage.getItem("token");
        if (!token) return;

        const res = await fetch(
          `/api/agenda-templates/${selectedTemplateId}/example-xlsx`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!res.ok) throw new Error("다운로드 실패");

        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "안건양식.xlsx";
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        return;
      } catch {
        // fallback to local generation
      }
    }

    // Fallback: 로컬 생성
    try {
      const templateData = [
        {
          항목키: "사업명",
          내용: "주요 언론사 뉴스 저작물 사용 계약 연장",
          순서: 1,
        },
        {
          항목키: "사업내용",
          내용: "본교 홍보를 위한 주요 언론사 뉴스 저작물 사용 계약 연장",
          순서: 2,
        },
        {
          항목키: "업체선정방법",
          내용: "수의계약 (저작권 독점 제공 업체)",
          순서: 3,
        },
        {
          항목키: "계약기간",
          내용: "2024.01.01 ~ 2024.12.31 (1년)",
          순서: 4,
        },
        {
          항목키: "계약금액",
          내용: "5,000,000원 (VAT 포함)",
          순서: 5,
        },
        {
          항목키: "계정과목",
          내용: "대외협력비",
          순서: 6,
        },
      ];

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(templateData);
      ws["!cols"] = [{ wch: 15 }, { wch: 50 }, { wch: 8 }];
      XLSX.utils.book_append_sheet(wb, ws, "안건");
      XLSX.writeFile(wb, "agenda-template.xlsx");
    } catch (err) {
      console.error("템플릿 다운로드 오류:", err);
      alert("템플릿 다운로드 중 오류가 발생했습니다.");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <style jsx>{`
        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          padding: 20px;
        }
        .modal {
          background: white;
          border-radius: 16px;
          max-width: 700px;
          width: 100%;
          max-height: 90vh;
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }
        .modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 20px 24px;
          border-bottom: 1px solid #e5e7eb;
        }
        .modal-title {
          font-size: 18px;
          font-weight: 600;
          color: #1f2937;
          margin: 0;
        }
        .close-btn {
          padding: 8px;
          background: none;
          border: none;
          cursor: pointer;
          color: #6b7280;
          border-radius: 8px;
        }
        .close-btn:hover {
          background: #f3f4f6;
        }
        .modal-body {
          padding: 24px;
          overflow-y: auto;
          flex: 1;
        }
        .upload-zone {
          border: 2px dashed #d1d5db;
          border-radius: 12px;
          padding: 40px;
          text-align: center;
          cursor: pointer;
          transition: all 0.2s;
        }
        .upload-zone:hover {
          border-color: #3b82f6;
          background: #f0f9ff;
        }
        .upload-zone.has-file {
          border-color: #22c55e;
          background: #f0fdf4;
        }
        .upload-icon {
          color: #9ca3af;
          margin-bottom: 12px;
        }
        .upload-text {
          font-size: 14px;
          color: #6b7280;
          margin: 0 0 16px 0;
        }
        .file-name {
          font-size: 14px;
          font-weight: 500;
          color: #22c55e;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }
        .template-link {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          margin-top: 16px;
          color: #3b82f6;
          font-size: 13px;
          cursor: pointer;
          padding: 6px 12px;
          border-radius: 6px;
          background: #eff6ff;
          border: 1px solid #bfdbfe;
          transition: all 0.15s;
        }
        .template-link:hover {
          background: #dbeafe;
        }
        .error-box {
          background: #fef2f2;
          border: 1px solid #fecaca;
          border-radius: 8px;
          padding: 12px 16px;
          margin-top: 16px;
          display: flex;
          align-items: flex-start;
          gap: 12px;
        }
        .error-icon {
          color: #dc2626;
          flex-shrink: 0;
        }
        .error-text {
          font-size: 14px;
          color: #991b1b;
          margin: 0;
        }
        .validation-box {
          border-radius: 8px;
          padding: 12px 16px;
          margin-top: 16px;
          display: flex;
          align-items: flex-start;
          gap: 12px;
        }
        .validation-box.success {
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
        }
        .validation-box.warning {
          background: #fffbeb;
          border: 1px solid #fde68a;
        }
        .validation-box.error {
          background: #fef2f2;
          border: 1px solid #fecaca;
        }
        .validation-text {
          font-size: 13px;
          margin: 0;
        }
        .validation-text.success { color: #166534; }
        .validation-text.warning { color: #92400e; }
        .validation-text.error { color: #991b1b; }
        .validation-detail {
          font-size: 12px;
          color: #6b7280;
          margin: 4px 0 0 0;
        }
        .preview-section {
          margin-top: 24px;
        }
        .preview-title {
          font-size: 14px;
          font-weight: 600;
          color: #374151;
          margin: 0 0 12px 0;
        }
        .preview-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
        }
        .preview-table th,
        .preview-table td {
          border: 1px solid #e5e7eb;
          padding: 10px 12px;
          text-align: left;
        }
        .preview-table th {
          background: #f9fafb;
          font-weight: 600;
          color: #374151;
        }
        .preview-table td {
          color: #4b5563;
        }
        .preview-table td.content {
          max-width: 300px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .modal-footer {
          display: flex;
          justify-content: flex-end;
          gap: 12px;
          padding: 16px 24px;
          border-top: 1px solid #e5e7eb;
          background: #f9fafb;
        }
        .btn {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 10px 20px;
          border: none;
          border-radius: 8px;
          font-size: 14px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s;
        }
        .btn-cancel {
          background: white;
          color: #374151;
          border: 1px solid #d1d5db;
        }
        .btn-cancel:hover {
          background: #f9fafb;
        }
        .btn-import {
          background: #3b82f6;
          color: white;
        }
        .btn-import:hover {
          background: #2563eb;
        }
        .btn-import:disabled {
          background: #9ca3af;
          cursor: not-allowed;
        }
        .help-text {
          margin-top: 16px;
          padding: 12px;
          background: #f0f9ff;
          border-radius: 8px;
          font-size: 13px;
          color: #0369a1;
        }
        .help-text ul {
          margin: 8px 0 0 0;
          padding-left: 20px;
        }
        .help-text li {
          margin: 4px 0;
        }
      `}</style>

      <div className="modal">
        <div className="modal-header">
          <h3 className="modal-title">엑셀 파일로 안건 가져오기</h3>
          <button className="close-btn" onClick={handleClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {/* 업로드 영역 */}
          <div
            className={`upload-zone ${file ? "has-file" : ""}`}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileChange}
              style={{ display: "none" }}
            />
            {file ? (
              <>
                <CheckCircle
                  size={48}
                  className="upload-icon"
                  style={{ color: "#22c55e" }}
                />
                <p className="file-name">
                  <FileSpreadsheet size={18} />
                  {file.name} ({(file.size / 1024).toFixed(1)}KB)
                </p>
              </>
            ) : (
              <>
                <Upload size={48} className="upload-icon" />
                <p className="upload-text">
                  엑셀 파일을 드래그하거나 클릭하여 업로드하세요.
                  <br />
                  (.xlsx, .xls 형식, 5MB 이하)
                </p>
              </>
            )}
          </div>

          {/* 예시 엑셀 다운로드 */}
          <div
            className="template-link"
            onClick={handleDownloadTemplate}
          >
            <Download size={16} />
            {selectedTemplateId && templates
              ? `${templates.find((t) => t.id === selectedTemplateId)?.name || ""} 예시 엑셀 다운로드`
              : "예시 엑셀 다운로드"}
          </div>

          {/* 도움말 */}
          <div className="help-text">
            <strong>파일 형식 안내</strong>
            <ul>
              <li>시트명: &quot;안건&quot; (없으면 첫 번째 시트 사용)</li>
              <li>필수 컬럼: 항목키(또는 항목/제목), 내용(또는 본문)</li>
              <li>선택 컬럼: 순서 (숫자, 정렬 기준)</li>
              {selectedTemplateId && (
                <li style={{ color: "#7c3aed", fontWeight: 500 }}>
                  선택된 템플릿의 표 헤더와 컬럼명을 맞춰주세요
                </li>
              )}
            </ul>
          </div>

          {/* 템플릿 매칭 검증 결과 */}
          {validation && (
            <div
              className={`validation-box ${
                validation.valid
                  ? validation.extraColumns.length > 0
                    ? "warning"
                    : "success"
                  : "error"
              }`}
            >
              {validation.valid ? (
                <CheckCircle
                  size={20}
                  style={{
                    color:
                      validation.extraColumns.length > 0
                        ? "#d97706"
                        : "#16a34a",
                    flexShrink: 0,
                  }}
                />
              ) : (
                <AlertTriangle
                  size={20}
                  style={{ color: "#dc2626", flexShrink: 0 }}
                />
              )}
              <div>
                <p
                  className={`validation-text ${
                    validation.valid
                      ? validation.extraColumns.length > 0
                        ? "warning"
                        : "success"
                      : "error"
                  }`}
                >
                  {validation.message}
                </p>
                {validation.matchedColumns.length > 0 && (
                  <p className="validation-detail">
                    일치: {validation.matchedColumns.join(", ")}
                  </p>
                )}
                {validation.extraColumns.length > 0 && (
                  <p className="validation-detail">
                    추가: {validation.extraColumns.join(", ")}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* 에러 표시 */}
          {error && (
            <div className="error-box">
              <AlertTriangle size={20} className="error-icon" />
              <p className="error-text">{error}</p>
            </div>
          )}

          {/* 미리보기 */}
          {preview.length > 0 && (
            <div className="preview-section">
              <p className="preview-title">
                미리보기 ({preview.length}개 항목)
              </p>
              <table className="preview-table">
                <thead>
                  <tr>
                    <th style={{ width: "40px" }}>#</th>
                    <th style={{ width: "120px" }}>항목키</th>
                    <th>내용</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((row, index) => (
                    <tr key={index}>
                      <td>{index + 1}</td>
                      <td>{row.항목키}</td>
                      <td className="content" title={row.내용}>
                        {row.내용}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-cancel" onClick={handleClose}>
            취소
          </button>
          <button
            className="btn btn-import"
            onClick={handleImport}
            disabled={preview.length === 0 || loading}
          >
            {loading
              ? "처리 중..."
              : `${preview.length}개 섹션 가져오기`}
          </button>
        </div>
      </div>
    </div>
  );
}
