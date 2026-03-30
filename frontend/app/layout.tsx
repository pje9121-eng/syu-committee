import type { Metadata } from "next";
import { Noto_Sans_KR } from "next/font/google";
import "./globals.css";
import Header from "@/components/layout/header";
import { SITE_DESCRIPTION, SITE_TITLE } from "@/lib/site-config";

const notoSansKr = Noto_Sans_KR({
  subsets: ["latin"],
  variable: "--font-noto-sans-kr",
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  icons: {
    icon: "/favicon.ico",
  },
};

/** 재배포 직후에도 최신 RSC/HTML·청크 해시 사용 (옛 HTML + 신규 빌드 혼재 시 청크 500 방지) */
export const revalidate = 0;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" data-theme="su-light">
      <body className={`${notoSansKr.variable}`}>
        <Header />

        {/* 메인 컨텐츠 */}
        <main id="main-content" className="main-content">
          <div className="container">{children}</div>
        </main>

        <footer className="site-footer site-footer--minimal" role="contentinfo">
          <div className="footer-inner footer-inner--minimal">
            <span className="footer-minimal-copy">
              © {new Date().getFullYear()} Sahmyook University
            </span>
            <span className="footer-minimal-sep" aria-hidden>
              ·
            </span>
            <a
              href="https://www.syu.ac.kr"
              target="_blank"
              rel="noopener noreferrer"
              className="footer-link footer-link--minimal"
            >
              삼육대학교
            </a>
            <span className="footer-minimal-meta">
              노원구 화랑로 815 · 02-3399-3636
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
