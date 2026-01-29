import './globals.css';

export const metadata = {
  title: 'Cyber Ops Hub',
  description: 'Cyber Ops Hub',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}

