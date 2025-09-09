import { IncomingMessage, ServerResponse } from 'node:http';
import { Controller, Get, Post } from '../framework/decorators';
import { exec, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { promisify } from 'node:util';
import { sendMessage, sendToDiPlus } from '../utils/request';

type MyRequest = IncomingMessage & { params?: any; query?: any };

async function readJsonBody<T = any>(req: IncomingMessage): Promise<T> {
    return new Promise((resolve, reject) => {
        let body = '';
        req.on('data', (chunk) => (body += chunk.toString()));
        req.on('end', () => {
            try {
                resolve(body ? JSON.parse(body) : ({} as T));
            } catch (e) {
                reject(e);
            }
        });
        req.on('error', reject);
    });
}

/** 左转向灯定时器 */
let leftTurnSignalTimer: number = 0;
let rightTurnSignalTimer: number = 0;

let isTurnLeft = false;
let isTurnRight = false;

@Controller('/api')
export class MainController {
    /** 切换APP | 桌面 */
    @Get('/toggleApp')
    async toggleApp(req: MyRequest) {
        const { data, packageName } = req.query;
        sendToDiPlus('sendCmd', {
            cmd: data.includes(packageName) ? '迪加返回桌面' : `打开应用${packageName}`,
        });
    }

    /** 打开左转向灯 */
    @Get('/openLeftTurnSignal')
    async openLeftTurnSignal() {
        // sendToDiPlus('sendCmd', { cmd: '左转鱼眼' });
        // 先清除定时器
        clearTimeout(leftTurnSignalTimer);
        clearTimeout(rightTurnSignalTimer);
        // 判断是否在转大弯
        // 如果是，则全景视角切换到左边
        // 如果不是，则打开左转鱼眼
    }

    /** 关闭左转向灯 */
    @Get('/closeLeftTurnSignal')
    async closeLeftTurnSignal() {
        sendToDiPlus('sendCmd', { cmd: '左转鱼眼' });
    }

    /** 打开右转鱼眼 */
    @Get('/openRightTurnSignal')
    async openRightTurnSignal() {
        sendToDiPlus('sendCmd', { cmd: '右转鱼眼' });
    }

    @Get('/getPath')
    async getPath(req: MyRequest) {
        sendMessage(JSON.stringify(req.query));
    }

    @Get('/data')
    async getData(req: MyRequest) {
        const query = req.query;
        const res = await sendToDiPlus('getVal', query);
        res.name = query.name;
        sendMessage(JSON.stringify(res));
        return {
            status: 'success',
            message: 'Hello from Termux!',
            timestamp: new Date().toLocaleString(),
        };
    }

    @Post('/command')
    async postCommand(req: IncomingMessage) {
        const body = await readJsonBody(req);
        console.log('Received data:', body);
        return {
            status: 'success',
            received: body,
            processedAt: new Date().toISOString(),
        };
    }

    // 示例：路径变量与查询参数
    // GET /api/users/123?verbose=true
    @Get('/users/:id')
    async getUser(req: MyRequest) {
        const { id } = req.params || {};
        const query = req.query;
        return {
            userId: id,
            query,
            note: 'Path param and query parsed by Router',
        };
    }

    /** 执行 shell 命令 */
    @Get('/shell')
    async shell(req: MyRequest) {
        // 运行简单的 shell 命令并返回输出
        const execAsync = promisify(exec);

        // 选择一个可用的 bash（Termux 优先，其次 Windows 的 bash.exe，最后是系统 bash）
        const pickShell = () => {
            const termuxBash = '/data/data/com.termux/files/usr/bin/bash';
            if (existsSync(termuxBash)) return termuxBash;
            if (process.platform === 'win32') return 'bash.exe';
            // 常见 Linux/macOS 路径，若不存在 exec 会回退到 PATH 查找
            return '/bin/bash';
        };

        // 支持通过 ?cmd= 自定义命令；默认执行 pwd 和 ls
        const query = req.query || {};
        const cmd =
            typeof query?.cmd === 'string' && query.cmd.trim() ? query.cmd : 'pwd && ls -la';
        const shell = pickShell();

        try {
            const { stdout, stderr } = await execAsync(cmd, { shell });
            sendMessage(
                JSON.stringify({
                    status: 'success',
                    shell,
                    command: cmd,
                    stdout,
                    stderr,
                    cwd: process.cwd(),
                })
            );
        } catch (e: any) {
            // exec 抛出的错误中通常包含 stdout/stderr/code 等
            sendMessage(
                JSON.stringify({
                    status: 'error',
                    shell,
                    command: cmd,
                    message: e?.message,
                    code: e?.code,
                    stdout: e?.stdout,
                    stderr: e?.stderr,
                    cwd: process.cwd(),
                })
            );
        }
    }

    /** 重启服务 */
    @Get('/restart')
    async restart() {
        // 执行 bash ./restart_node.sh 重启服务
        // 打包发布后 restart_node.sh 和 当前文件在同一目录，而且运行在termux环境中
        try {
            const scriptPath = resolve(__dirname, 'restart_node.sh');
            if (!existsSync(scriptPath)) {
                return {
                    status: 'error',
                    message: 'restart_node.sh 未找到（请确保与构建产物同目录）',
                    scriptPath,
                };
            }

            // 兼容 Termux 或通用 bash/sh
            const bashCandidates = [
                '/data/data/com.termux/files/usr/bin/bash',
                '/usr/bin/bash',
                '/bin/bash',
            ];
            const bashCmd = bashCandidates.find((p) => existsSync(p)) || 'bash';

            const child = spawn(bashCmd, [scriptPath], {
                cwd: dirname(scriptPath),
                env: process.env,
                detached: true,
                stdio: 'ignore', // 不占用当前进程stdio
            });
            // 让子进程在当前进程退出后继续运行
            child.unref();

            return {
                status: 'success',
                message: '已触发重启脚本（后台运行）',
                pid: child.pid,
            };
        } catch (err: any) {
            return {
                status: 'error',
                message: err?.message || String(err),
            };
        }
    }
}
