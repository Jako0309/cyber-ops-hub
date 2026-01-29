import './globals.css';
import 'tdesign-react/dist/tdesign.css';

export const metadata = {
  title: 'Cyber Ops Hub',
  description: 'Cyber Ops Hub - 赛博朋克风格网络安全操作中心',
};

// 移动端适配需要的 viewport 配置
export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;700;900&family=Share+Tech+Mono&display=swap" rel="stylesheet" />
      </head>
      <body className="bg-cyber-dark text-gray-200 font-sans overflow-hidden relative">
        {/* 赛博朋克网格背景 */}
        <div className="fixed inset-0 cyber-grid-bg z-0 opacity-30"></div>
        
        {/* 霓虹渐变背景 */}
        <div className="fixed inset-0 bg-cyber-radial z-0"></div>
        
        {/* 扫描线效果 */}
        <div className="scan-line"></div>
        
        {/* 矩阵代码雨效果（简化版） */}
        <div className="matrix-bg">
          <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-transparent via-cyber-primary/10 to-transparent"></div>
        </div>

        <div className="relative z-10">
          {children}
        </div>
      </body>
    </html>
  );
}

