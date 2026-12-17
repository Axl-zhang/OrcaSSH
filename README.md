# OrcaSSH 1.0.0

在 Orca 原生浮动工作区里管理 SSH 收藏。点击状态栏的 **SSH** 打开菜单，选中服务器后按 **Enter**，每次连接都会在同一浮窗里打开独立的终端标签。菜单沿用终端配色，无需浏览器、独立窗口或 Orca 补丁。

## 安装

适用于 Windows x64 和 Orca 1.4.301 及以上版本。建议使用默认安装位置的 Orca、Windows PowerShell 5.1 和 Node.js 24。还需安装 Git for Windows 自带的 OpenSSH 或 Windows OpenSSH 客户端。

仓库中的 `OrcaSSH` 目录可以直接安装，无需构建或安装 npm 依赖。若使用 ZIP 包，先解压。在 Orca 插件管理中选择本地安装，指定包含 `orca-plugin.json` 的 `OrcaSSH` 目录。也可以在该目录的上一级运行以下命令。

```powershell
orca plugin install .\OrcaSSH --json
```

安装前请核对来源和权限。插件使用 `trusted-worker`，能以当前 Windows 用户的权限运行本机程序。即使清单中的 `capabilities` 为空，也只应安装你信任的代码。

## 第一次连接

1. 点击 Orca 底部状态栏的 **SSH**，或按 `Ctrl+Alt+Shift+S`。也可以在命令面板选择「OrcaSSH · 在原生浮窗打开 SSH」。若菜单未显示，先展开浮动工作区。
2. 在「SSH 收藏」里按 `A`，依次填写显示名称、主机名或 SSH 别名、用户名和端口。每填完一项按 `Enter`。用户名和端口可以留空，交给 OpenSSH 决定。
3. 用 `←` / `→` 在开发服务器、云服务器、测试服务器之间切换，按 `Enter` 保存。
4. 用 `↑` / `↓` 选中服务器，按 `Enter` 连接。首次连接请通过可信渠道核对服务器指纹，再确认是否继续。输入密码或密钥口令时，终端通常不会显示字符。
5. 要同时连接其他服务器，切回「SSH 收藏」标签，或再次点击 **SSH** 复用菜单。要结束某个会话，在对应的远端 Shell 中运行 `exit`。

## 管理收藏

| 操作 | 快捷键 |
| --- | --- |
| 搜索名称、地址或用户名 | 按 `/` 输入关键词，按 `Enter` 定位首条结果，再按 `Enter` 连接。按 `Esc` 清除搜索 |
| 展开或折叠分组 | 选中分组按 `Enter` 切换，或用 `←` 收起、`→` 展开 |
| 添加或编辑 | 按 `A` 添加，选中服务器后按 `E` 编辑。在表单内用 `↑` / `↓` 移动，`Ctrl+U` 清空当前字段，`Esc` 取消 |
| 删除 | 选中服务器后按 `D`，再按 `Y` 确认 |
| 重新读取收藏 | 按 `R`。若文件在其他程序中被修改，请刷新后再编辑 |
| 退出收藏菜单 | 在列表中按 `Q` 或 `Ctrl+C`，其他 SSH 会话继续运行 |

若终端支持 SGR 鼠标事件，也可以单击分组或主机行，并用滚轮移动选择。

## 本地数据与隐私

- 收藏以明文保存在用户主目录的 `.orcassh.json`，包含显示名称、主机、用户名、端口和分组。不要把密码、令牌或私钥填入收藏。分享项目时，请勿附带个人收藏、SSH 配置、密钥或含连接信息的截图和日志。
- 插件优先使用系统盘默认位置的 Git for Windows OpenSSH，找不到时使用 Windows OpenSSH。所选客户端负责认证、读取 SSH 配置和校验主机指纹。需要跳板机、指定密钥或 IPv6 地址时，可在本机 SSH 配置中设置简单别名，然后在收藏里填写别名。
- 插件在 `%LOCALAPPDATA%\OrcaSSH\menu.json` 中记录菜单进程号和终端句柄，以便复用菜单。服务器显示名称会出现在终端标签上，连接参数也可能对本机进程检查工具可见。

## 排查连接问题

连接异常结束时，标签会保留 SSH 的错误信息和退出码。输入 `R` 后按 `Enter` 重试，直接按 `Enter` 返回仍在运行的收藏菜单。

- 遇到 `Permission denied`，请核对用户名、认证方式和所选客户端能否使用对应的密钥或 SSH agent。
- 遇到 `Bad owner or permissions`，请检查个人 SSH 配置的文件所有者与访问权限。插件不会修改文件权限或关闭指纹校验。
- 菜单未能打开时，检查 Node.js 是否已安装在系统的 `Program Files\nodejs` 目录，并运行 `orca plugin logs local.orcassh --json` 查看启动日志。

## 验证和打包

在仓库根目录运行以下命令检查插件并执行测试。

```powershell
orca plugin validate .\OrcaSSH --json
orca plugin inspect .\OrcaSSH --json
orca plugin test .\OrcaSSH --json
orca plugin check .\OrcaSSH --json
node tests/loopback.cjs
```

最后一项是可选的 Windows 集成测试，使用 Orca 安装目录内的 `ssh2` 和 `node-pty`。它在本机回环地址验证双会话、隐藏输入、失败重试和正常退出，使用临时测试数据，无需个人收藏或服务器账号。

要从首版标签生成 ZIP 包，可在仓库根目录运行以下命令。压缩包只包含已提交的插件目录和说明文件。

```powershell
git archive --format=zip --output=../OrcaSSH-1.0.0.zip v1.0.0 OrcaSSH README.md
```

## 卸载

退出菜单和不再使用的会话。在 Orca 插件管理中卸载，或运行 `orca plugin uninstall local.orcassh --json`。卸载会保留个人收藏、SSH 配置和密钥。
