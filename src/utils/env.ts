import path from 'node:path';
import fs from 'node:fs';
import dotenv from 'dotenv';

// 优先加载 .env.local (如果存在) 然后再加载 .env，后加载的不会覆盖已存在的变量
export function loadEnv() {
    const root = path.resolve(__dirname, '../../');
    const envLocal = path.join(root, '.env.local');
    const env = path.join(root, '.env');

    if (fs.existsSync(envLocal)) {
        dotenv.config({ path: envLocal });
    }
    dotenv.config({ path: env });
}

export function requiredEnv(name: string): string {
    const v = process.env[name];
    if (!v) {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return v;
}

// 在模块加载时执行一次（可在入口文件显式调用也可保留此行为）
loadEnv();

export const ENV = {
    AUTH_KEY: process.env.AUTH_KEY || ''
};
