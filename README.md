# 拾页 · Local RAG Chat

Windows 单人文档问答。使用 Python 3.12 x64、Node 22.12+ 和 npm。先将 .env.example 复制为 .env，填好 CHAT 和 EMBEDDING 两组 API_KEY、BASE_URL 和 MODEL。地址填到服务的 API 根路径（通常以 /v1 结尾）。两个接口可用不同服务商。未配置时仍可打开页面。

双击 start.cmd。第一次会建立虚拟环境、安装依赖并构建页面。等终端显示服务已启动，打开 http://127.0.0.1:8000 。Ctrl+C 停止。修改配置后重启。首次识别图片或扫描页会下载 PaddleOCR 中文模型，需要联网，可能耗时较长。

## 使用

拖入 PDF、DOCX、UTF-8 或 GB18030 TXT、PNG、JPG 或 JPEG，每份不超过 50 MB。旧 Word 文件先另存为 DOCX。只读取 Word 正文和表格，PDF 仅在没有文本层的页面使用 OCR。请核对识别结果。

在知识库中勾选文件，未勾选时检索全部已完成资料。按 Enter 发送，Shift+Enter 换行。展开参考片段核实来源。每次检索最多六段，不能保证覆盖整份长文档。导入失败可重试。更改向量模型或服务地址后，点击失败文件旁的重试来重建索引。

原件、SQLite 会话和 Chroma 索引默认保存在 data。删除文件不清除历史回答和引用，可另行删除会话。向量服务会收到文档片段和查询，聊天服务会收到问题、相关片段及追问时的近期上下文。不要提交 .env 或数据目录。仅用于本机单进程。

## 开发和测试

在项目根目录运行以下 PowerShell 命令。直接依赖在配置文件中指定版本。更新前端后重新构建。

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
npm.cmd install
npm.cmd run build
.venv\Scripts\python.exe test_app.py
.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

开发时可另开终端运行 npm.cmd run dev。/api 代理到 8000。接口说明见 /docs，写请求需带 X-Local-Chat 值 1。测试使用临时数据和模拟模型、OCR、向量库。真实联调时可上传含不同金额的两份资料，分别勾选提问并核实引用，再测试追问、删除与重启。

## 发布

本地 Git 仓库首次发布时，在已登录 GitHub CLI 的终端运行 `gh repo create local-rag-chat --private --source=. --remote=origin --push`。
