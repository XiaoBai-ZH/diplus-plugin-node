import { Router, Handler } from '../router';
import { IncomingMessage, ServerResponse } from 'node:http';

type Ctor<T = any> = new (...args: any[]) => T & { constructor: any };

export function registerControllers(router: Router, controllers: Array<Ctor>) {
    for (const ControllerCtor of controllers) {
        const basePath: string = (ControllerCtor as any).__basePath || '';
        const routes: Array<{ method: string; path: string; handlerName: string | symbol }>
            = (ControllerCtor as any).__routes || [];
        const instance: any = new (ControllerCtor as any)();

        for (const { method, path, handlerName } of routes) {
            const fullPath = normalizePath(basePath, path);
            const handlerFn = wrap(instance, handlerName as string);
            router.register(method as any, fullPath, handlerFn as Handler);
        }
    }
}

function normalizePath(base: string, path: string) {
    const join = (a: string, b: string) => `${a.replace(/\/$/, '')}/${b.replace(/^\//, '')}`;
    if (!base) return path || '/';
    if (!path) return base || '/';
    return join(base, path);
}

function wrap(instance: any, methodName: string) {
    return async (req: IncomingMessage, res: ServerResponse) => {
        const result = await instance[methodName](req, res);
        // 若控制器返回对象且未结束响应，则自动 JSON 输出
        if (!res.writableEnded && result !== undefined) {
            if (!res.headersSent) {
                res.writeHead(200, { 'Content-Type': 'application/json' });
            }
            res.end(typeof result === 'string' ? result : JSON.stringify(result));
        }
    };
}
