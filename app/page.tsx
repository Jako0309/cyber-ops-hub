export default function HomePage() {
  return (
    <main
      style={{
        maxWidth: 880,
        margin: '0 auto',
        padding: 24,
      }}
    >
      <h1 style={{ margin: '0 0 12px' }}>Cyber Ops Hub</h1>
      <p style={{ margin: '0 0 16px', opacity: 0.85 }}>
        Next.js 14(App Router)+TypeScript 已启动。
      </p>
      <p style={{ margin: 0 }}>
        健康检查： <a href="/healthz">/healthz</a>
      </p>
    </main>
  );
}

