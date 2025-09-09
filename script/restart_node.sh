#!/data/data/com.termux/files/usr/bin/bash

# Node.js服务重启脚本
# 文件名: restart_node.sh (放置在 ~/node-server/ 目录)
# 描述: 手动重启Node.js Web服务（用于更新后重启）

# index.js 脚本文件位于 ~/node-server/ 目录

# 配置变量 - 必须与启动脚本中的配置一致
NODE_PROJECT_DIR="$HOME/node-server"  # Node.js项目目录
NODE_SCRIPT="index.js"                   # 主入口文件
LOG_FILE="$HOME/node-server/node-server.log"          # 日志文件路径
PID_FILE="$HOME/node-server/node-server.pid"          # 进程ID文件路径

# 函数: 记录日志
log_message() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" >> "$LOG_FILE"
}

# 函数: 停止Node服务
stop_node_service() {
    log_message "正在停止Node.js服务..."

    if [ -f "$PID_FILE" ]; then
        NODE_PID=$(cat "$PID_FILE")
        if kill -0 $NODE_PID >/dev/null 2>&1; then
            # 优雅地停止进程
            kill $NODE_PID
            sleep 2

            # 检查进程是否已停止
            if kill -0 $NODE_PID >/dev/null 2>&1; then
                log_message "进程仍在运行，强制终止..."
                kill -9 $NODE_PID
            fi

            log_message "Node.js服务已停止 (PID: $NODE_PID)"
        else
            log_message "警告: PID文件存在但进程未运行"
        fi

        # 删除PID文件
        rm -f "$PID_FILE"
    else
        log_message "警告: 未找到PID文件，尝试通过进程名查找并停止..."
        # 尝试通过进程名查找并停止Node.js进程
        pkill -f "node.*server.js" && log_message "通过进程名停止成功" || log_message "未找到相关进程"
    fi
}

# 函数: 启动Node服务
start_node_service() {
    # 检查Node.js是否已安装
    if ! command -v node >/dev/null 2>&1; then
        log_message "错误: Node.js未安装，请先运行 'pkg install nodejs'"
        return 1
    fi

    # 检查项目目录是否存在
    if [ ! -d "$NODE_PROJECT_DIR" ]; then
        log_message "错误: Node.js项目目录不存在: $NODE_PROJECT_DIR"
        return 1
    fi

    # 进入项目目录并启动服务
    cd "$NODE_PROJECT_DIR"
    log_message "正在启动Node.js服务..."

    # 使用nohup在后台运行Node.js服务
    nohup node "$NODE_SCRIPT" >> "$LOG_FILE" 2>&1 &
    NODE_PID=$!

    # 保存进程ID到文件
    echo $NODE_PID > "$PID_FILE"
    log_message "Node.js服务已启动 (PID: $NODE_PID)"

    # 等待一会儿检查服务是否仍在运行
    sleep 2
    if kill -0 $NODE_PID >/dev/null 2>&1; then
        log_message "Node.js服务启动成功，运行中"
        return 0
    else
        log_message "错误: Node.js服务启动后立即退出，请检查日志"
        rm -f "$PID_FILE"
        return 1
    fi
}

# 主执行逻辑
log_message "=== 开始重启Node.js服务 ==="
stop_node_service
sleep 1
start_node_service
log_message "=== 重启过程完成 ==="

# 显示状态
if [ -f "$PID_FILE" ] && kill -0 $(cat "$PID_FILE") >/dev/null 2>&1; then
    echo "Node.js服务重启成功 (PID: $(cat "$PID_FILE"))"
else
    echo "Node.js服务重启失败，请检查日志: $LOG_FILE"
fi