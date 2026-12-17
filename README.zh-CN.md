# OrcaSSH 1.0.1

点击 Orca 右下角的 **SSH**，在浮窗里单击收藏的服务器，或选中后按 `Enter`。每次连接都有独立的终端标签，可以在一个标签里看资源占用，切到另一个标签继续工作。

[English](README.md) · **简体中文** · [日本語](README.ja.md)

![点击右下角 SSH，展开浮窗中的分组，点击 Compute 并在服务器上运行 btop](docs/media/connect.gif)

*在 Orca 原生浮窗实录，直接在远程服务器上按原有配置运行 `btop`。录制跳过了登录验证，并遮挡了私人信息。两段演示使用英文菜单，1.0.1 安装版的菜单为简体中文。*

## 在 Windows 上安装

适用于 Windows x64，需要 Orca 桌面版 1.4.301 或更高版本、Windows PowerShell 5.1、Node.js 24 和 OpenSSH。请将 Orca 和 Node.js 安装在默认位置。插件优先使用 Git for Windows 自带的 SSH 客户端，找不到时使用 Windows OpenSSH。

[Orca 社区插件市场](https://orca.dev/plugins/Axl-zhang/OrcaSSH)

在运行 Orca 桌面端的电脑上执行以下命令，安装最新发布版。

```powershell
orca plugin install Axl-zhang/OrcaSSH --json
```

GitHub 和社区市场安装的插件 ID 为 `axl-zhang.orcassh`。如果已经从目录安装过 `local.orcassh`，请只启用其中一个版本。

首次安装时，请先核对源码和权限，再执行 Orca 返回的带 `--approve` 的命令。插件使用 `trusted-worker`，即使清单中的 `capabilities` 为空，也能以当前 Windows 用户的权限运行本机程序。

## 第一次连接

1. 点击 **SSH** 或按 `Ctrl+Alt+Shift+S`，也可以从命令面板选择 **OrcaSSH · 在原生浮窗打开 SSH**。若看不到菜单，先展开浮动工作区。
2. 在 **SSH 收藏** 里按 `A`，依次填写显示名称、主机名或 SSH 别名、用户名和端口。每填完一项按 `Enter`。用户名和端口留空时沿用 OpenSSH 设置。
3. 用 `←` 和 `→` 在 **开发服务器**、**云服务器** 和 **测试服务器** 之间切换，按 `Enter` 保存。
4. 用 `↑` 或 `↓` 选中服务器，按 `Enter` 连接。首次连接时，请通过可信渠道核对主机密钥指纹，再确认是否继续。输入密码或密钥口令时，终端通常不会显示字符。

再次点击 **SSH** 即可回到原来的收藏标签，继续连接其他服务器。在某个远程终端里运行 `exit`，只会结束该会话。

## 管理收藏

![添加收藏、选择分组、折叠列表和搜索服务器](docs/media/favorites.gif)

| 操作 | 按键 |
| --- | --- |
| 搜索名称、地址或用户名 | 按 `/` 输入关键词，按一次 `Enter` 选中第一项，再按一次连接。`Esc` 清除搜索。 |
| 折叠或展开分组 | `←` 收起，`→` 展开。选中分组标题后也可以按 `Enter` 切换。 |
| 添加或编辑 | `A` 添加，选中主机后按 `E` 编辑。用 `↑` 和 `↓` 切换字段，`Ctrl+U` 清空当前字段，`Esc` 取消。 |
| 删除 | 选中主机后按 `D`，再按 `Y` 确认。 |
| 重新读取 | 在其他程序中修改过收藏文件后，按 `R` 刷新。 |
| 退出收藏菜单 | 在列表里按 `Q` 或 `Ctrl+C`。已打开的 SSH 会话继续运行。 |

如果终端支持 SGR 鼠标事件，也可以单击分组切换展开状态，单击主机连接，用滚轮移动选中行。

## 连接设置与隐私

OpenSSH 负责身份认证和主机密钥校验。需要跳板机、指定密钥或 IPv6 地址时，可在 SSH 配置中设置主机别名，再把别名填入收藏。

- `~/.orcassh.json` 以明文保存显示名称、主机、用户名、端口和分组。请勿将密码、令牌或私钥写入收藏。
- `%LOCALAPPDATA%\OrcaSSH\menu.json` 记录菜单进程号和终端句柄，供插件复用收藏标签。
- 终端标签会显示收藏名称，本机进程查看工具也可能显示连接参数。分享截图或日志前请检查其中的敏感信息。

## 排查连接问题

SSH 异常退出时，标签会保留原始错误和退出码。输入 `R` 后按 `Enter` 重试，或直接按 `Enter` 返回仍在运行的收藏菜单。

| 现象 | 检查方法 |
| --- | --- |
| `Permission denied` | 检查用户名和认证方式，确认标签顶部标明的 SSH 客户端能访问相应的密钥或 SSH agent。 |
| `Bad owner or permissions` | 检查 SSH 配置文件的所有者与访问权限。插件不会修改文件权限或关闭主机密钥校验。 |
| 菜单未出现 | 检查 Node.js 是否安装在 `Program Files\nodejs` 下，运行 `orca plugin logs axl-zhang.orcassh --json` 查看日志。 |

## 验证与卸载

在仓库根目录执行以下命令。最后一项是可选的[本机回环测试](tests/loopback.cjs)，使用 Orca 自带的 `ssh2`、`node-pty` 和临时测试数据，验证双会话、隐藏输入、失败重试和正常退出。

```powershell
orca plugin validate .\OrcaSSH --json
orca plugin inspect .\OrcaSSH --json
orca plugin test .\OrcaSSH --json
orca plugin check .\OrcaSSH --json
node tests/loopback.cjs
```

卸载前，退出菜单和不再使用的会话，再运行 `orca plugin uninstall axl-zhang.orcassh --json`。个人收藏、SSH 配置和密钥都会保留。
