## 1. 架构设计

```mermaid
flowchart TB
    subgraph Frontend["前端 (React + Vite)"]
        F1["ECharts 实时折线图"]
        F2["异常高亮渲染"]
        F3["告警表格"]
        F4["WebSocket 客户端"]
    end

    subgraph Backend["后端 (Python Flask)"]
        B1["Flask HTTP 服务"]
        B2["WebSocket 服务 (flask-socketio)"]
        B3["传感器数据模拟器"]
        B4["LSTM 自编码器推理引擎"]
        B5["动态阈值计算器"]
    end

    B3 -->|"每秒生成数据"| B2
    B3 -->|"60秒窗口"| B4
    B4 -->|"重构误差"| B5
    B5 -->|"异常判定"| B2
    B2 -->|"WebSocket推送"| F4
    F4 -->|"数据更新"| F1
    F4 -->|"异常标记"| F2
    F4 -->|"告警记录"| F3
```

## 2. 技术说明

- **前端**：React@18 + TypeScript + Vite + TailwindCSS + ECharts
- **前端初始化工具**：vite-init (react-ts 模板)
- **后端**：Python 3.10+ / Flask + flask-socketio
- **深度学习**：PyTorch（LSTM自编码器模型）
- **通信协议**：WebSocket (Socket.IO)
- **数据存储**：内存滑动窗口（无需数据库）

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| `/` | 实时监控看板主页 |

## 4. API 定义

### 4.1 WebSocket 事件

**后端 → 前端 `sensor_data`**
```typescript
interface SensorDataPayload {
  timestamp: number;
  sensors: {
    vibration: number;   // 震动值 (mm/s)
    temperature: number; // 温度值 (°C)
    current: number;     // 电流值 (A)
  };
  reconstruction_errors: {
    vibration: number;
    temperature: number;
    current: number;
  };
  dynamic_threshold: number;
  anomalies: AnomalyEvent[];
}

interface AnomalyEvent {
  timestamp: number;
  sensor: "vibration" | "temperature" | "current";
  error: number;
  threshold: number;
  description: string;  // 如 "疑似异常模式：高频震荡"
}
```

**前端 → 后端 `connect` / `disconnect`**
- 标准Socket.IO连接/断开事件

### 4.2 REST API

| 端点 | 方法 | 用途 |
|------|------|------|
| `/api/status` | GET | 获取模型加载状态、运行时间 |
| `/api/history` | GET | 获取历史异常记录（可选分页） |

## 5. 后端服务架构

```mermaid
flowchart LR
    A["Flask App"] --> B["SensorSimulator"]
    A --> C["LSTMAutoencoder"]
    A --> D["AnomalyDetector"]
    B -->|"原始数据"| D
    C -->|"重构数据"| D
    D -->|"异常事件"| E["SocketIO Push"]
```

### 5.1 模块说明

- **SensorSimulator**：基于正弦函数 + 高斯噪声 + 周期性异常注入，模拟三路工业传感器
- **LSTMAutoencoder**：PyTorch LSTM自编码器，输入窗口=60，特征维度=3，编码维度=16
- **AnomalyDetector**：计算逐点重构误差（MSE），维护10分钟误差历史，动态阈值=2×均值
- **异常描述生成器**：根据误差模式匹配异常类型（高频震荡、温度漂移、电流尖峰等）

## 6. LSTM 自编码器模型

### 6.1 模型架构

```
输入: (batch, 60, 3)  →  LSTM编码器(3→32→16)  →  LSTM解码器(16→32→3)  →  输出: (batch, 60, 3)
```

- 编码器：2层LSTM，隐藏维度[32, 16]
- 解码器：2层LSTM，隐藏维度[16, 32]，输出维度3
- 训练目标：最小化输入与重构的MSE
- 在服务启动时自动生成随机权重并保存为预训练模型（演示用）

### 6.2 推理流程

1. 收集过去60秒的传感器数据窗口
2. 归一化后输入LSTM自编码器
3. 计算每个时间点的重构误差 MSE
4. 将最新时间点的误差与动态阈值比较
5. 超阈值则生成异常事件
