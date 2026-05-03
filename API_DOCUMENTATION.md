# 短链接 API 文档

## 概述

本 API 提供短链接的创建、管理、访问和统计功能。

## 基础URL

```
http://localhost:3000
```

## 数据模型

### ShortLink

| 字段 | 类型 | 描述 |
|------|------|------|
| id | Integer | 主键，自增 |
| originalUrl | String | 原始 URL |
| shortCode | String | 短码，唯一 |
| userId | String | 用户 ID，可选 |
| clickCount | Integer | 点击次数，默认 0 |
| expiresAt | DateTime | 过期时间，可选 |
| createdAt | DateTime | 创建时间 |
| status | String | 状态：ACTIVE/EXPIRED/DISABLED |

## 状态定义

| 状态 | 描述 |
|------|------|
| ACTIVE | 激活状态，可正常访问 |
| EXPIRED | 已过期，无法访问 |
| DISABLED | 已禁用，无法访问 |

## API 接口

### 1. 创建短链接

**POST /api/links**

创建一个新的短链接。

#### 请求参数

| 参数 | 类型 | 必填 | 描述 |
|------|------|------|------|
| originalUrl | String | 是 | 原始 URL，必须是有效的 URL |
| shortCode | String | 否 | 自定义短码，3-20 个字符，仅支持字母数字 |
| expiresAt | String | 否 | 过期时间，ISO 8601 格式，必须是未来时间 |
| userId | String | 否 | 用户 ID，用于关联短链接的所有者 |

#### 响应示例

**成功 (201 Created):**

```json
{
  "id": 1,
  "originalUrl": "https://example.com",
  "shortCode": "abc123",
  "userId": null,
  "clickCount": 0,
  "expiresAt": null,
  "createdAt": "2024-01-01T12:00:00.000Z",
  "status": "ACTIVE"
}
```

**错误响应:**

| 状态码 | 错误码 | 描述 |
|--------|--------|------|
| 400 | INVALID_REQUEST | 请求参数验证失败 |
| 409 | SHORT_CODE_EXISTS | 自定义短码已存在 |
| 500 | INTERNAL_ERROR | 服务器内部错误 |

---

### 2. 访问短链接（重定向）

**GET /api/links/{shortCode}**

根据短码获取原始链接并执行 302 重定向。

#### 路径参数

| 参数 | 类型 | 描述 |
|------|------|------|
| shortCode | String | 短码 |

#### 重定向行为说明

- **成功重定向**：如果短链接存在且状态为 ACTIVE，将返回 302 状态码，Location 头指向原始 URL。
- **点击计数**：每次成功重定向都会增加该短链接的点击计数。
- **过期检查**：访问时会检查过期时间，如果已过期则更新状态为 EXPIRED 并返回错误。

#### 响应示例

**成功重定向 (302 Found):**

```
HTTP/1.1 302 Found
Location: https://example.com
```

**错误响应:**

| 状态码 | 错误码 | 描述 |
|--------|--------|------|
| 404 | SHORT_CODE_NOT_FOUND | 短码不存在 |
| 410 | LINK_EXPIRED | 链接已过期 |
| 410 | LINK_DISABLED | 链接已禁用 |
| 500 | INTERNAL_ERROR | 服务器内部错误 |

---

### 3. 获取访问统计

**GET /api/links/{shortCode}/stats**

获取短链接的访问统计信息。

#### 路径参数

| 参数 | 类型 | 描述 |
|------|------|------|
| shortCode | String | 短码 |

#### 响应示例

**成功 (200 OK):**

```json
{
  "shortCode": "abc123",
  "originalUrl": "https://example.com",
  "clickCount": 42,
  "createdAt": "2024-01-01T12:00:00.000Z",
  "expiresAt": "2024-12-31T23:59:59.000Z",
  "status": "ACTIVE"
}
```

**错误响应:**

| 状态码 | 错误码 | 描述 |
|--------|--------|------|
| 404 | SHORT_CODE_NOT_FOUND | 短码不存在 |
| 500 | INTERNAL_ERROR | 服务器内部错误 |

---

### 4. 更新短链接

**PUT /api/links/{shortCode}**

更新短链接的目标 URL、状态或过期时间。

#### 路径参数

| 参数 | 类型 | 描述 |
|------|------|------|
| shortCode | String | 短码 |

#### 请求参数

| 参数 | 类型 | 必填 | 描述 |
|------|------|------|------|
| originalUrl | String | 否 | 新的原始 URL |
| status | String | 否 | 新的状态：ACTIVE/EXPIRED/DISABLED |
| expiresAt | String | 否 | 新的过期时间，必须是未来时间 |

#### 响应示例

**成功 (200 OK):**

```json
{
  "id": 1,
  "originalUrl": "https://new-example.com",
  "shortCode": "abc123",
  "userId": null,
  "clickCount": 42,
  "expiresAt": "2024-12-31T23:59:59.000Z",
  "createdAt": "2024-01-01T12:00:00.000Z",
  "status": "DISABLED"
}
```

**错误响应:**

| 状态码 | 错误码 | 描述 |
|--------|--------|------|
| 400 | INVALID_REQUEST | 请求参数验证失败 |
| 404 | SHORT_CODE_NOT_FOUND | 短码不存在 |
| 500 | INTERNAL_ERROR | 服务器内部错误 |

---

### 5. 删除短链接

**DELETE /api/{shortCode}**

删除指定的短链接。

#### 路径参数

| 参数 | 类型 | 描述 |
|------|------|------|
| shortCode | String | 短码 |

#### 响应示例

**成功 (204 No Content):**

无响应体。

**错误响应:**

| 状态码 | 错误码 | 描述 |
|--------|--------|------|
| 404 | SHORT_CODE_NOT_FOUND | 短码不存在 |
| 500 | INTERNAL_ERROR | 服务器内部错误 |

---

## 过期策略

### 过期时间设置

- 短链接可以在创建时设置过期时间（`expiresAt`），也可以在更新时修改。
- 过期时间必须是 ISO 8601 格式的未来时间。
- 不设置过期时间的短链接将永不过期。

### 过期检查机制

- 每次访问短链接时都会检查过期时间。
- 如果当前时间超过过期时间，状态会自动更新为 `EXPIRED`。
- 过期的短链接无法访问，返回 410 状态码。

### 状态转换

| 当前状态 | 操作 | 目标状态 |
|----------|------|----------|
| ACTIVE | 访问时检测到过期 | EXPIRED |
| ACTIVE | 手动更新 | EXPIRED/DISABLED |
| EXPIRED | 手动更新 | ACTIVE/DISABLED |
| DISABLED | 手动更新 | ACTIVE/EXPIRED |

---

## 错误码定义

| 错误码 | HTTP 状态码 | 描述 |
|--------|-------------|------|
| INVALID_REQUEST | 400 | 请求参数验证失败，详见 details 字段 |
| SHORT_CODE_NOT_FOUND | 404 | 请求的短码不存在 |
| SHORT_CODE_EXISTS | 409 | 自定义短码已存在 |
| LINK_EXPIRED | 410 | 短链接已过期 |
| LINK_DISABLED | 410 | 短链接已禁用 |
| INTERNAL_ERROR | 500 | 服务器内部错误 |

---

## 短码生成算法

### 算法特点

- **Base62 编码**：使用 0-9、a-z、A-Z 共 62 个字符，避免 URL 特殊字符。
- **随机生成**：默认生成 6 位随机短码，提供约 568 亿（62^6）种组合。
- **唯一性保证**：
  1. 数据库层面：short_code 字段设置唯一索引。
  2. 应用层面：生成时检查是否已存在，最多重试 5 次。
  3. 冲突处理：遇到冲突时自动生成新短码并重试。

### 自定义短码规则

- 长度：3-20 个字符
- 字符集：仅支持字母数字（0-9、a-z、A-Z）
- 唯一性：自定义短码必须全局唯一

### 并发处理

- 数据库唯一索引确保最终一致性。
- 应用层重试机制处理瞬时冲突。
- 支持高并发场景下的短链接创建。

---

## 使用示例

### cURL 示例

#### 创建短链接

```bash
curl -X POST http://localhost:3000/api/links \
  -H "Content-Type: application/json" \
  -d '{
    "originalUrl": "https://example.com",
    "expiresAt": "2024-12-31T23:59:59Z"
  }'
```

#### 使用自定义短码

```bash
curl -X POST http://localhost:3000/api/links \
  -H "Content-Type: application/json" \
  -d '{
    "originalUrl": "https://example.com",
    "shortCode": "my-link"
  }'
```

#### 获取统计信息

```bash
curl http://localhost:3000/api/links/abc123/stats
```

#### 更新短链接

```bash
curl -X PUT http://localhost:3000/api/links/abc123 \
  -H "Content-Type: application/json" \
  -d '{
    "originalUrl": "https://new-example.com",
    "status": "DISABLED"
  }'
```

#### 删除短链接

```bash
curl -X DELETE http://localhost:3000/api/abc123
```

---

## 配置说明

### 环境变量

| 变量 | 默认值 | 描述 |
|------|--------|------|
| PORT | 3000 | 服务器端口 |
| NODE_ENV | development | 运行环境 |
| DB_PATH | ./data/shortlinks.db | SQLite 数据库路径 |
| SHORT_CODE_LENGTH | 6 | 默认短码长度 |
| MAX_RETRY_ATTEMPTS | 5 | 短码生成最大重试次数 |

### 运行项目

```bash
# 安装依赖
npm install

# 开发模式运行
npm run dev

# 生产模式运行
npm start

# 运行测试
npm test
```
