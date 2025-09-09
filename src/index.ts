import './utils/env'; // 预先加载环境变量
import { createServer } from 'node:http';
import { Router } from './router';
import { registerControllers } from './framework/controllerRegistry';
import { MainController } from './controllers/MainController';

const router = new Router();

// 通过装饰器注册控制器（类似 Spring Boot 注解）
registerControllers(router, [MainController]);

const server = createServer((req, res) => {
    // 设置CORS头，允许本地应用访问
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    // 处理预检请求
    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }

    // 记录请求信息
    console.log(`🚀 ~ ${new Date().toLocaleString()} - ${req.method} ${req.url}`);
    // 路由处理
    const handled = router.handle(req, res);
    if (!handled) {
        // 未知路由
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Not Found' }));
    }
});

// 启动服务器
const PORT = 3000;
const HOST = '127.0.0.1'; // 只监听本地，更安全

server.listen(PORT, HOST, () => {
    console.log(`Server running at http://${HOST}:${PORT}/`, `Process ID: ${process.pid}`);
});

// 优雅关闭处理
process.on('SIGINT', () => {
    console.log('\nShutting down gracefully...');
    server.close(() => {
        console.log('Server closed.');
        process.exit(0);
    });
});
