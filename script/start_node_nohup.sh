#!/data/data/com.termux/files/usr/bin/bash

# Node.js服务启动脚本
# 文件名: start_node_nohup.sh (放置在 ~/boot/ 目录)
# index.js 脚本文件位于 ~/node-server/ 目录
# 描述: 在Termux启动时自动运行Node.js Web服务

# 配置变量 - 根据你的实际情况修改这些路径
NODE_PROJECT_DIR="$HOME/node-server"  # Node.js项目目录
NODE_SCRIPT="index.js"                   # 主入口文件
LOG_FILE="$HOME/node-server/node-server.log"          # 日志文件路径
PID_FILE="$HOME/node-server/node-server.pid"          # 进程ID文件路径

# 函数: 记录日志
log_message() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" >> "$LOG_FILE"
}

# 函数: 检查并启动Node服务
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

    # 检查启动脚本是否存在
    if [ ! -f "$NODE_PROJECT_DIR/$NODE_SCRIPT" ]; then
        log_message "错误: Node.js启动脚本不存在: $NODE_PROJECT_DIR/$NODE_SCRIPT"
        return 1
    fi

    # 检查服务是否已经在运行
    if [ -f "$PID_FILE" ]; then
        if kill -0 $(cat "$PID_FILE") >/dev/null 2>&1; then
            log_message "Node.js服务已经在运行 (PID: $(cat "$PID_FILE"))"
            return 0
        else
            # PID文件存在但进程不存在，清理旧的PID文件
            rm -f "$PID_FILE"
        fi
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
log_message "=== 开始启动Node.js服务 ==="
start_node_service
log_message "=== 启动过程完成 ==="