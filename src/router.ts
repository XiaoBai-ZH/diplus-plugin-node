import { IncomingMessage, ServerResponse } from 'node:http';

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS' | 'HEAD';
export type Handler = (req: IncomingMessage, res: ServerResponse) => void | Promise<void>;

type RouteEntry = {
    method: Method;
    pattern: string;
    regex: RegExp;
    keys: string[];
    handler: Handler;
};

export class Router {
    private routes: RouteEntry[] = [];

    register(method: Method, path: string, handler: Handler) {
        const { regex, keys } = compilePattern(path);
        this.routes.push({ method, pattern: path, regex, keys, handler });
    }

    handle(req: IncomingMessage, res: ServerResponse): boolean {
        const method = (req.method || 'GET').toUpperCase() as Method;
        const reqUrl = req.url || '/';

        // 解析 URL 以获得 pathname 与 query
        const parsed = new URL(reqUrl, 'http://localhost');
        const pathname = normalizePathname(parsed.pathname);
        const query: Record<string, string | string[]> = {};
        for (const [k, v] of parsed.searchParams.entries()) {
            if (Object.prototype.hasOwnProperty.call(query, k)) {
                const existing = query[k];
                query[k] = Array.isArray(existing) ? [...existing, v] : [existing as string, v];
            } else {
                query[k] = v;
            }
        }

        for (const r of this.routes) {
            if (r.method !== method) continue;
            const match = r.regex.exec(pathname);
            if (!match) continue;

            const params: Record<string, string> = {};
            r.keys.forEach((key, idx) => {
                const val = match[idx + 1];
                params[key] = safeDecode(val);
            });

            // 将 params 与 query 注入到 req 上（简单方式）
            const reqAny = req as any;
            reqAny.params = params;
            reqAny.query = query;

            try {
                const maybePromise = r.handler(req, res);
                if (maybePromise && typeof (maybePromise as any).then === 'function') {
                    (maybePromise as Promise<void>).catch((err) => handleError(err, res));
                }
            } catch (err) {
                handleError(err, res);
            }
            return true;
        }
        return false;
    }
}

function handleError(err: unknown, res: ServerResponse) {
    console.error('Route handler error:', err);
    if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
    }
    if (!res.writableEnded) {
        res.end(JSON.stringify({ error: 'Internal Server Error' }));
    }
}

function normalizePathname(pathname: string) {
    if (!pathname) return '/';
    if (pathname !== '/' && pathname.endsWith('/')) return pathname.slice(0, -1);
    return pathname;
}

function compilePattern(path: string): { regex: RegExp; keys: string[] } {
    // 简单的 :param 占位符实现，不支持可选/通配，满足常见场景
    const keys: string[] = [];
    const cleaned = normalizePathname(path || '/');
    const segments = cleaned.split('/').filter((s) => s.length > 0);
    const parts = segments.map((seg) => {
        if (seg.startsWith(':')) {
            const key = seg.slice(1);
            keys.push(key);
            return '([^/]+)';
        }
        return escapeRegex(seg);
    });
    const pattern = '^/' + parts.join('/') + '/?$';
    const regex = new RegExp(pattern);
    return { regex, keys };
}

function escapeRegex(literal: string) {
    return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function safeDecode(v: string) {
    try {
        return decodeURIComponent(v);
    } catch {
        return v;
    }
}
