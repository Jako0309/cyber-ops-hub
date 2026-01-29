import { NextRequest, NextResponse } from 'next/server';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:4000';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// 代理请求到后端API
async function proxyToBackend(req: NextRequest, endpoint: string, method: string, body?: any) {
  try {
    const url = new URL(endpoint, API_BASE_URL);
    
    // 复制查询参数
    const { searchParams } = new URL(req.url);
    searchParams.forEach((value, key) => {
      url.searchParams.set(key, value);
    });

    const response = await fetch(url.toString(), {
      method,
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-Actor-Id': req.headers.get('X-Actor-Id') || 'system',
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error('Proxy error:', error);
    return NextResponse.json(
      { error: 'Failed to connect to backend API' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  return proxyToBackend(req, '/api/stream', 'GET');
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    return proxyToBackend(req, '/api/stream', 'POST', body);
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to parse request body' },
      { status: 400 }
    );
  }
}
