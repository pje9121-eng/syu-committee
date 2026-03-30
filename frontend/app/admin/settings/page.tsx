"use client";

import { useState } from "react";
import { Save, Bell, Shield, Vote, Calendar, Users } from "lucide-react";

export default function SettingsPage() {
  const [settings, setSettings] = useState({
    // 회의 정책
    allowVoteChangeWhileInProgress: true,
    lockVotesOnMeetingClose: true,
    defaultAgendaDeadlineDays: 7,
    chatEnabledAfterMeetingClose: false,
    // 알림 설정
    enableNotifications: true,
    notifyOnAgendaSubmit: true,
    notifyOnMeetingCreate: true,
    notifyOnVoteStart: true,
    // 참석 설정
    attendanceResponseDeadlineHours: 24,
    allowLateAttendanceResponse: true,
  });

  const [isSaving, setIsSaving] = useState(false);

  const handleSave = () => {
    setIsSaving(true);
    setTimeout(() => {
      setIsSaving(false);
      alert("설정이 저장되었습니다.");
    }, 500);
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4 }}>설정</h1>
        <p style={{ color: "var(--su-text-muted)", fontSize: 14 }}>
          회의 운영 정책, 알림, 참석 관련 설정을 관리합니다.
        </p>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 800 }}>

        {/* 회의 운영 정책 */}
        <div className="card">
          <div style={{ padding: "16px 24px", borderBottom: "1px solid var(--su-border-light)" }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
              <Vote size={20} />
              회의 운영 정책
            </h2>
          </div>
          <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 20 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={settings.allowVoteChangeWhileInProgress}
                onChange={(e) =>
                  setSettings({ ...settings, allowVoteChangeWhileInProgress: e.target.checked })
                }
                style={{ width: 20, height: 20 }}
              />
              <div>
                <div style={{ fontWeight: 500 }}>진행 중 투표 변경 허용</div>
                <div style={{ fontSize: 13, color: "var(--su-text-muted)" }}>
                  회의 진행 중 위원이 투표를 수정할 수 있도록 허용합니다.
                </div>
              </div>
            </label>

            <label style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={settings.lockVotesOnMeetingClose}
                onChange={(e) =>
                  setSettings({ ...settings, lockVotesOnMeetingClose: e.target.checked })
                }
                style={{ width: 20, height: 20 }}
              />
              <div>
                <div style={{ fontWeight: 500 }}>종료 시 투표 자동 마감</div>
                <div style={{ fontSize: 13, color: "var(--su-text-muted)" }}>
                  회의 종료 시 모든 안건의 투표를 자동으로 마감합니다.
                </div>
              </div>
            </label>

            <label style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={settings.chatEnabledAfterMeetingClose}
                onChange={(e) =>
                  setSettings({ ...settings, chatEnabledAfterMeetingClose: e.target.checked })
                }
                style={{ width: 20, height: 20 }}
              />
              <div>
                <div style={{ fontWeight: 500 }}>종료 후 채팅 허용</div>
                <div style={{ fontSize: 13, color: "var(--su-text-muted)" }}>
                  회의 종료 후에도 채팅 메시지를 작성할 수 있도록 합니다.
                </div>
              </div>
            </label>

            <div>
              <label style={{ display: "block", marginBottom: 6, fontSize: 14, fontWeight: 600 }}>
                안건 제출 마감 기본 일수
              </label>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input
                  type="number"
                  value={settings.defaultAgendaDeadlineDays}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultAgendaDeadlineDays: Number(e.target.value) })
                  }
                  className="input"
                  style={{ maxWidth: 100 }}
                  min={1}
                />
                <span style={{ fontSize: 14, color: "var(--su-text-muted)" }}>일 전</span>
              </div>
              <p style={{ fontSize: 12, color: "var(--su-text-muted)", marginTop: 4 }}>
                회의 생성 시 안건 제출 마감일의 기본값 (회의일 기준)
              </p>
            </div>
          </div>
        </div>

        {/* 참석 설정 */}
        <div className="card">
          <div style={{ padding: "16px 24px", borderBottom: "1px solid var(--su-border-light)" }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
              <Users size={20} />
              참석 관리 설정
            </h2>
          </div>
          <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 20 }}>
            <div>
              <label style={{ display: "block", marginBottom: 6, fontSize: 14, fontWeight: 600 }}>
                참석 응답 마감 시간
              </label>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input
                  type="number"
                  value={settings.attendanceResponseDeadlineHours}
                  onChange={(e) =>
                    setSettings({ ...settings, attendanceResponseDeadlineHours: Number(e.target.value) })
                  }
                  className="input"
                  style={{ maxWidth: 100 }}
                  min={1}
                />
                <span style={{ fontSize: 14, color: "var(--su-text-muted)" }}>시간 전</span>
              </div>
              <p style={{ fontSize: 12, color: "var(--su-text-muted)", marginTop: 4 }}>
                회의 시작 전 참석 응답 마감 시점
              </p>
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={settings.allowLateAttendanceResponse}
                onChange={(e) =>
                  setSettings({ ...settings, allowLateAttendanceResponse: e.target.checked })
                }
                style={{ width: 20, height: 20 }}
              />
              <div>
                <div style={{ fontWeight: 500 }}>마감 후 참석 응답 변경 허용</div>
                <div style={{ fontSize: 13, color: "var(--su-text-muted)" }}>
                  마감 시간 이후에도 참석/불참 변경이 가능하도록 합니다.
                </div>
              </div>
            </label>
          </div>
        </div>

        {/* 알림 설정 */}
        <div className="card">
          <div style={{ padding: "16px 24px", borderBottom: "1px solid var(--su-border-light)" }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
              <Bell size={20} />
              알림 설정
            </h2>
          </div>
          <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={settings.enableNotifications}
                onChange={(e) =>
                  setSettings({ ...settings, enableNotifications: e.target.checked })
                }
                style={{ width: 20, height: 20 }}
              />
              <div>
                <div style={{ fontWeight: 500 }}>이메일 알림 활성화</div>
                <div style={{ fontSize: 13, color: "var(--su-text-muted)" }}>
                  주요 이벤트 시 이메일 알림을 발송합니다.
                </div>
              </div>
            </label>

            {settings.enableNotifications && (
              <div style={{ paddingLeft: 32, display: "flex", flexDirection: "column", gap: 12 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={settings.notifyOnMeetingCreate}
                    onChange={(e) =>
                      setSettings({ ...settings, notifyOnMeetingCreate: e.target.checked })
                    }
                    style={{ width: 18, height: 18 }}
                  />
                  <span style={{ fontSize: 14 }}>회의 생성 시 알림</span>
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={settings.notifyOnAgendaSubmit}
                    onChange={(e) =>
                      setSettings({ ...settings, notifyOnAgendaSubmit: e.target.checked })
                    }
                    style={{ width: 18, height: 18 }}
                  />
                  <span style={{ fontSize: 14 }}>안건 제출 시 알림</span>
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={settings.notifyOnVoteStart}
                    onChange={(e) =>
                      setSettings({ ...settings, notifyOnVoteStart: e.target.checked })
                    }
                    style={{ width: 18, height: 18 }}
                  />
                  <span style={{ fontSize: 14 }}>투표 시작 시 알림</span>
                </label>
              </div>
            )}
          </div>
        </div>

        {/* 권한 정책 요약 (읽기 전용) */}
        <div className="card">
          <div style={{ padding: "16px 24px", borderBottom: "1px solid var(--su-border-light)" }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
              <Shield size={20} />
              권한 정책 요약
            </h2>
          </div>
          <div style={{ padding: 24 }}>
            <div style={{ background: "var(--su-bg-light)", borderRadius: 8, padding: 16 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--su-border-light)" }}>
                    <th style={{ textAlign: "left", padding: "8px 0", color: "var(--su-text-muted)", fontSize: 12 }}>기능</th>
                    <th style={{ textAlign: "center", padding: "8px 0", color: "var(--su-text-muted)", fontSize: 12 }}>관리자</th>
                    <th style={{ textAlign: "center", padding: "8px 0", color: "var(--su-text-muted)", fontSize: 12 }}>위원</th>
                    <th style={{ textAlign: "center", padding: "8px 0", color: "var(--su-text-muted)", fontSize: 12 }}>사용자</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["회의 생성/관리", "✓", "—", "—"],
                    ["안건 작성/제출", "✓", "—", "✓"],
                    ["안건 검토/승인", "✓", "—", "—"],
                    ["온라인 회의방 참여", "✓", "✓", "—"],
                    ["투표 (찬/반/기)", "✓", "✓", "—"],
                    ["투표 마감/재개", "✓", "—", "—"],
                    ["채팅", "✓", "✓", "—"],
                    ["채팅 삭제(모더레이션)", "✓", "—", "—"],
                    ["참석 응답", "✓", "✓", "—"],
                    ["회의록 열람", "✓", "✓", "—"],
                    ["가이드 편집", "✓", "—", "—"],
                    ["위원회/사용자 관리", "✓", "—", "—"],
                  ].map(([feature, admin, committee, userCol], i) => (
                    <tr key={i} style={{ borderBottom: "1px solid var(--su-border-light)" }}>
                      <td style={{ padding: "8px 0", color: "var(--su-text-secondary)" }}>{feature}</td>
                      <td style={{ textAlign: "center", padding: "8px 0" }}>{admin}</td>
                      <td style={{ textAlign: "center", padding: "8px 0" }}>{committee}</td>
                      <td style={{ textAlign: "center", padding: "8px 0" }}>{userCol}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* 저장 버튼 */}
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="btn btn-primary"
            style={{ opacity: isSaving ? 0.7 : 1 }}
          >
            <Save size={18} />
            {isSaving ? "저장 중..." : "설정 저장"}
          </button>
        </div>
      </div>
    </div>
  );
}
