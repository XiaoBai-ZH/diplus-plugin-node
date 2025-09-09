import { Method } from '../router';

export type RouteMeta = {
    method: Method;
    path: string;
    handlerName: string | symbol;
};

type Ctor<T = any> = new (...args: any[]) => T & { constructor: any };

function ensureRoutesStore(target: any) {
    const ctor = target.constructor || target;
    if (!ctor.__routes) {
        ctor.__routes = [] as RouteMeta[];
    }
    return ctor.__routes as RouteMeta[];
}

export function Controller(basePath = '') {
    return function <T extends Ctor>(target: T) {
        (target as any).__basePath = basePath;
        return target;
    };
}

function createMethodDecorator(method: Method) {
    return function (path = '/') {
        return function (target: any, propertyKey: string | symbol) {
            const routes = ensureRoutesStore(target);
            routes.push({ method, path, handlerName: propertyKey });
        };
    };
}

export const Get = createMethodDecorator('GET');
export const Post = createMethodDecorator('POST');
export const Put = createMethodDecorator('PUT');
export const Patch = createMethodDecorator('PATCH');
export const Delete = createMethodDecorator('DELETE');
