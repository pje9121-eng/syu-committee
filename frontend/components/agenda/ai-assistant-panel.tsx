"use client";

import { useState } from "react";
import { X, Sparkles, FileText, Edit3, BookOpen, Wand2, Copy, Check, ChevronRight } from "lucide-react";

interface AIAssistantPanelProps {
  isOpen: boolean;
  onClose: () => void;
  currentContent?: string;
  onApplyText?: (text: string) => void;
}

const PROMPT_TEMPLATES = [
  {
    id: "summarize",
    label: "요약/정리",
    icon: FileText,
    description: "작성한 내용을 간결하게 요약합니다",
    prompt: "아래 내용을 핵심 위주로 간결하게 요약해주세요.",
  },
  {
    id: "polish",
    label: "문장 다듬기",
    icon: Edit3,
    description: "문장을 자연스럽고 명확하게 수정합니다",
    prompt: "아래 문장을 더 자연스럽고 명확하게 다듬어주세요.",
  },
  {
    id: "formal",
    label: "공문체로 변환",
    icon: BookOpen,
    description: "일상 문장을 공식 문서 형식으로 변환합니다",
    prompt: "아래 내용을 행정 공문 형식에 맞게 변환해주세요.",
  },
  {
    id: "expand",
    label: "내용 확장",
    icon: Wand2,
    description: "간단한 내용을 상세하게 확장합니다",
    prompt: "아래 내용을 더 상세하고 구체적으로 확장해주세요.",
  },
];

export default function AIAssistantPanel({
  isOpen,
  onClose,
  currentContent = "",
  onApplyText,
}: AIAssistantPanelProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleTemplateClick = (templateId: string) => {
    setSelectedTemplate(templateId);
    setIsProcessing(true);
    
    // TODO: 실제 AI API 연동 시 이 부분을 교체
    // 현재는 데모용 시뮬레이션
    setTimeout(() => {
      const template = PROMPT_TEMPLATES.find((t) => t.id === templateId);
      if (template) {
        // 데모용 응답 생성
        let demoResult = "";
        switch (templateId) {
          case "summarize":
            demoResult = currentContent
              ? `[요약]\n${currentContent.substring(0, 100)}...에 대한 요약 내용입니다.`
              : "요약할 내용이 없습니다. 먼저 안건 내용을 작성해주세요.";
            break;
          case "polish":
            demoResult = currentContent
              ? `[다듬어진 문장]\n${currentContent.replace(/입니다/g, "됩니다").replace(/합니다/g, "하겠습니다")}`
              : "다듬을 내용이 없습니다. 먼저 안건 내용을 작성해주세요.";
            break;
          case "formal":
            demoResult = currentContent
              ? `[공문체 변환]\n상기 건에 대하여 다음과 같이 제안하오니 심의하여 주시기 바랍니다.\n\n1. 제안 배경\n${currentContent.substring(0, 50)}...\n\n2. 제안 내용\n(내용 기재)`
              : "변환할 내용이 없습니다. 먼저 안건 내용을 작성해주세요.";
            break;
          case "expand":
            demoResult = currentContent
              ? `[확장된 내용]\n\n개요:\n${currentContent}\n\n상세 설명:\n위 내용에 대한 구체적인 설명과 배경, 기대효과 등이 여기에 포함됩니다.\n\n참고사항:\n- 관련 규정 및 지침\n- 예산 현황\n- 일정 계획`
              : "확장할 내용이 없습니다. 먼저 안건 내용을 작성해주세요.";
            break;
        }
        setAiResult(demoResult);
      }
      setIsProcessing(false);
    }, 1500);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(aiResult);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApply = () => {
    if (onApplyText && aiResult) {
      onApplyText(aiResult);
      alert("AI 제안 내용이 적용되었습니다.");
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        right: 0,
        width: 400,
        height: "100vh",
        background: "white",
        borderLeft: "1px solid var(--su-border)",
        boxShadow: "-4px 0 20px rgba(0,0,0,0.1)",
        zIndex: 1000,
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "20px 24px",
          borderBottom: "1px solid var(--su-border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #3663B5 0%, #5B8DEF 100%)",
          color: "white",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Sparkles size={24} />
          <div>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>AI 도우미</h3>
            <p style={{ margin: 0, fontSize: 12, opacity: 0.9 }}>안건 작성을 도와드립니다</p>
          </div>
        </div>
        <button
          onClick={onClose}
          style={{
            background: "rgba(255,255,255,0.2)",
            border: "none",
            borderRadius: 8,
            padding: 8,
            cursor: "pointer",
            color: "white",
          }}
        >
          <X size={20} />
        </button>
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflow: "auto", padding: 24 }}>
        {/* 안내 문구 */}
        <div
          style={{
            background: "#FEF3C7",
            border: "1px solid #F59E0B",
            borderRadius: 12,
            padding: 16,
            marginBottom: 24,
          }}
        >
          <p style={{ margin: 0, fontSize: 13, color: "#92400E", lineHeight: 1.6 }}>
            <strong>안내:</strong> 현재는 UI만 제공되며, AI 기능은 추후 연동 예정입니다.
            아래 버튼을 클릭하면 데모 결과를 확인할 수 있습니다.
          </p>
        </div>

        {/* 현재 내용 미리보기 */}
        <div style={{ marginBottom: 24 }}>
          <h4 style={{ fontSize: 14, fontWeight: 600, color: "#374151", marginBottom: 12 }}>
            현재 작성 중인 내용
          </h4>
          <div
            style={{
              background: "#F9FAFB",
              border: "1px solid #E5E7EB",
              borderRadius: 8,
              padding: 16,
              maxHeight: 120,
              overflow: "auto",
              fontSize: 13,
              color: "#6B7280",
              lineHeight: 1.6,
            }}
          >
            {currentContent || "작성된 내용이 없습니다. 안건 내용을 먼저 입력해주세요."}
          </div>
        </div>

        {/* 프롬프트 템플릿 */}
        <div style={{ marginBottom: 24 }}>
          <h4 style={{ fontSize: 14, fontWeight: 600, color: "#374151", marginBottom: 12 }}>
            AI 기능 선택
          </h4>
          <div style={{ display: "grid", gap: 12 }}>
            {PROMPT_TEMPLATES.map((template) => {
              const Icon = template.icon;
              const isSelected = selectedTemplate === template.id;
              return (
                <button
                  key={template.id}
                  onClick={() => handleTemplateClick(template.id)}
                  disabled={isProcessing}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: 16,
                    background: isSelected ? "#EFF6FF" : "white",
                    border: isSelected ? "2px solid #3B82F6" : "1px solid #E5E7EB",
                    borderRadius: 12,
                    cursor: isProcessing ? "not-allowed" : "pointer",
                    textAlign: "left",
                    transition: "all 0.2s",
                    opacity: isProcessing && !isSelected ? 0.5 : 1,
                  }}
                >
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      background: isSelected ? "#3B82F6" : "#F3F4F6",
                      borderRadius: 10,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon size={20} color={isSelected ? "white" : "#6B7280"} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: "#111827", marginBottom: 2 }}>
                      {template.label}
                    </div>
                    <div style={{ fontSize: 12, color: "#6B7280" }}>{template.description}</div>
                  </div>
                  <ChevronRight size={16} color="#9CA3AF" />
                </button>
              );
            })}
          </div>
        </div>

        {/* AI 결과 */}
        {(isProcessing || aiResult) && (
          <div style={{ marginBottom: 24 }}>
            <h4 style={{ fontSize: 14, fontWeight: 600, color: "#374151", marginBottom: 12 }}>
              AI 제안
            </h4>
            {isProcessing ? (
              <div
                style={{
                  background: "#F9FAFB",
                  border: "1px solid #E5E7EB",
                  borderRadius: 12,
                  padding: 32,
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    border: "3px solid #E5E7EB",
                    borderTopColor: "#3B82F6",
                    borderRadius: "50%",
                    animation: "spin 1s linear infinite",
                    margin: "0 auto 16px",
                  }}
                />
                <p style={{ margin: 0, fontSize: 14, color: "#6B7280" }}>AI가 분석 중입니다...</p>
                <style>{`
                  @keyframes spin {
                    to { transform: rotate(360deg); }
                  }
                `}</style>
              </div>
            ) : (
              <div
                style={{
                  background: "#F0FDF4",
                  border: "1px solid #86EFAC",
                  borderRadius: 12,
                  padding: 16,
                }}
              >
                <pre
                  style={{
                    margin: 0,
                    fontSize: 13,
                    color: "#166534",
                    lineHeight: 1.6,
                    whiteSpace: "pre-wrap",
                    fontFamily: "inherit",
                  }}
                >
                  {aiResult}
                </pre>
                <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
                  <button
                    onClick={handleCopy}
                    style={{
                      flex: 1,
                      padding: "10px 16px",
                      background: "white",
                      border: "1px solid #D1D5DB",
                      borderRadius: 8,
                      fontSize: 13,
                      fontWeight: 500,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                    }}
                  >
                    {copied ? <Check size={14} color="#10B981" /> : <Copy size={14} />}
                    {copied ? "복사됨" : "복사하기"}
                  </button>
                  <button
                    onClick={handleApply}
                    style={{
                      flex: 1,
                      padding: "10px 16px",
                      background: "#3B82F6",
                      color: "white",
                      border: "none",
                      borderRadius: 8,
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    적용하기
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div
        style={{
          padding: 16,
          borderTop: "1px solid var(--su-border)",
          background: "#F9FAFB",
        }}
      >
        <p style={{ margin: 0, fontSize: 11, color: "#9CA3AF", textAlign: "center" }}>
          AI 도우미는 참고용으로만 사용해주세요. 최종 내용은 반드시 직접 검토하시기 바랍니다.
        </p>
      </div>
    </div>
  );
}
