"use client";

import { useState } from "react";
import { Mail, Send, Users, FileText } from "lucide-react";

export default function MailerPage() {
  const [formData, setFormData] = useState({
    subject: "",
    body: "",
    targetType: "all",
    departments: [] as string[],
  });
  const [isSending, setIsSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSending(true);
    
    // 시뮬레이션
    await new Promise((resolve) => setTimeout(resolve, 1500));
    alert("메일 발송이 완료되었습니다. (시뮬레이션)");
    setIsSending(false);
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4 }}>
          메일 발송
        </h1>
        <p style={{ color: "var(--su-text-muted)", fontSize: 14 }}>
          부서 담당자에게 일괄 메일을 발송합니다.
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: 24 }}>
        {/* 메일 작성 */}
        <div className="card">
          <div
            style={{
              padding: "16px 24px",
              borderBottom: "1px solid var(--su-border-light)",
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
              <Mail size={20} />
              메일 작성
            </h2>
          </div>
          <form onSubmit={handleSubmit} style={{ padding: 24 }}>
            <div style={{ marginBottom: 16 }}>
              <label style={{ display: "block", marginBottom: 6, fontSize: 14, fontWeight: 600 }}>
                수신 대상
              </label>
              <select
                value={formData.targetType}
                onChange={(e) => setFormData({ ...formData, targetType: e.target.value })}
                className="input"
                style={{ cursor: "pointer" }}
              >
                <option value="all">전체 부서</option>
                <option value="selected">선택한 부서</option>
                <option value="minute">특정 회의록 관련 부서</option>
              </select>
            </div>
            <div style={{ marginBottom: 16 }}>
              <label style={{ display: "block", marginBottom: 6, fontSize: 14, fontWeight: 600 }}>
                제목 *
              </label>
              <input
                type="text"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                className="input"
                required
                placeholder="메일 제목을 입력하세요"
              />
            </div>
            <div style={{ marginBottom: 24 }}>
              <label style={{ display: "block", marginBottom: 6, fontSize: 14, fontWeight: 600 }}>
                내용 *
              </label>
              <textarea
                value={formData.body}
                onChange={(e) => setFormData({ ...formData, body: e.target.value })}
                className="input"
                rows={10}
                required
                placeholder="메일 내용을 입력하세요"
                style={{ resize: "vertical" }}
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSending}
              style={{ width: "100%" }}
            >
              {isSending ? (
                "발송 중..."
              ) : (
                <>
                  <Send size={18} />
                  메일 발송
                </>
              )}
            </button>
          </form>
        </div>

        {/* 사이드바 */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="card" style={{ padding: 20 }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, display: "flex", alignItems: "center", gap: 8 }}>
              <Users size={18} />
              발송 대상
            </h3>
            <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 4 }}>24</div>
            <div style={{ fontSize: 13, color: "var(--su-text-muted)" }}>부서 담당자</div>
          </div>
          
          <div className="card" style={{ padding: 20 }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>최근 발송 내역</h3>
            <div style={{ fontSize: 13, color: "var(--su-text-muted)" }}>
              <div style={{ padding: "8px 0", borderBottom: "1px solid var(--su-border-light)" }}>
                회의록 업로드 알림 (3/15)
              </div>
              <div style={{ padding: "8px 0", borderBottom: "1px solid var(--su-border-light)" }}>
                승인 마감 안내 (3/10)
              </div>
              <div style={{ padding: "8px 0" }}>
                시스템 점검 안내 (3/1)
              </div>
            </div>
          </div>
          
          <div className="card" style={{ padding: 20 }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, display: "flex", alignItems: "center", gap: 8 }}>
              <FileText size={18} />
              템플릿
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <button className="btn btn-secondary btn-sm" style={{ justifyContent: "flex-start" }}>
                회의록 업로드 알림
              </button>
              <button className="btn btn-secondary btn-sm" style={{ justifyContent: "flex-start" }}>
                승인 요청
              </button>
              <button className="btn btn-secondary btn-sm" style={{ justifyContent: "flex-start" }}>
                마감 임박 알림
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}



