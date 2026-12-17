# OrcaSSH 1.0.1

Click **SSH** at the bottom right of Orca, then click a saved host or select it and press `Enter`. Each connection opens in its own terminal tab in Orca’s floating workspace. Leave a monitor running in one tab while you work in another.

**English** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md)

![Clicking SSH on the status bar, expanding a group in the floating menu, selecting Compute, and running btop on the server](docs/media/connect.gif)

*Recorded in Orca with a live SSH connection. The server runs `btop` with its usual settings. The sign-in step is omitted and private details are masked. Both recordings use English menu labels for the demo. Version 1.0.1 ships with a Simplified Chinese menu.*

## Install on Windows

Use Windows x64 with Orca Desktop 1.4.301 or later, Windows PowerShell 5.1, Node.js 24, and OpenSSH. Use the default installation paths for Orca and Node.js. OrcaSSH first looks for the SSH client bundled with Git for Windows. If it can’t find it, it uses Windows OpenSSH.

[Orca community directory](https://orca.dev/plugins/Axl-zhang/OrcaSSH)

Install the latest release on the computer running Orca Desktop.

```powershell
orca plugin install Axl-zhang/OrcaSSH --json
```

The GitHub and community installs use `axl-zhang.orcassh`. If you already use the folder install (`local.orcassh`), keep only one copy enabled.

Review the source and permissions before running the command Orca prints with `--approve`. The plugin uses a `trusted-worker` that can run local programs with your Windows account’s privileges, even though the manifest lists no additional capabilities.

## Connect to your first host

1. Click **SSH** or press `Ctrl+Alt+Shift+S`. You can also run **OrcaSSH · 在原生浮窗打开 SSH** from the command palette. Expand the floating workspace if it’s hidden. The menu is in Simplified Chinese.
2. In **SSH 收藏** (SSH favorites), press `A`. Enter a display name, a hostname or SSH alias, a username, and a port. Press `Enter` after each field. Leave the username and port blank to use your OpenSSH settings.
3. Use `←` and `→` to choose **开发服务器** (development), **云服务器** (cloud), or **测试服务器** (test). Press `Enter` to save.
4. Select the host with `↑` or `↓` and press `Enter`. On first connection, verify the host key fingerprint with a trusted source before accepting it. Passwords and passphrases normally stay invisible as you type.

Click **SSH** again to return to the same favorites tab and start another connection. Run `exit` in a remote shell to end that session.

## Manage favorites

![Saving a favorite, choosing a group, collapsing the list, and searching for a host](docs/media/favorites.gif)

| Action | Keys |
| --- | --- |
| Search by name, address, or username | Press `/` and type. Press `Enter` once to select the first match and again to connect. `Esc` clears the filter. |
| Collapse or expand a group | Press `←` or `→`. On a group heading, `Enter` toggles it. |
| Add or edit | Press `A` to add or `E` on a host to edit. Use `↑` and `↓` to move between fields, `Ctrl+U` to clear one, and `Esc` to cancel. |
| Delete | Select a host, press `D`, then `Y` to confirm. |
| Reload | Press `R` after editing the favorites file elsewhere. |
| Close favorites | Press `Q` in the list or `Ctrl+C`. Open SSH sessions keep running. |

If the terminal forwards SGR mouse events, click a group to toggle it or a host to connect. The wheel moves the selection.

## Connection settings and privacy

OpenSSH handles authentication and host key verification. To use a jump host, a specific identity file, or an IPv6 address, set up a host alias in your SSH config and save the alias in OrcaSSH.

- `~/.orcassh.json` stores display names, hosts, usernames, ports, and groups in plain text. Keep passwords, tokens, and private keys out of favorites.
- `%LOCALAPPDATA%\OrcaSSH\menu.json` stores the menu process ID and terminal handle so OrcaSSH can reuse the tab.
- The tab title shows the display name. Local process tools may reveal connection details. Check screenshots and logs before sharing them.

## Troubleshooting

If SSH fails, the tab keeps the original error and exit code visible. Type `R` and press `Enter` to retry, or press `Enter` alone to return to the favorites menu if it’s still open.

| Symptom | What to check |
| --- | --- |
| `Permission denied` | Check the username and authentication method. Make sure the SSH client named at the top of the tab can access your key or agent. |
| `Bad owner or permissions` | Check ownership and permissions on your SSH config. OrcaSSH leaves file permissions and host key checks intact. |
| No menu appears | Check that Node.js is in `Program Files\nodejs` and run `orca plugin logs axl-zhang.orcassh --json`. |

## Verify or uninstall

From the repository root, run the plugin checks. The optional [loopback test](tests/loopback.cjs) uses Orca’s bundled `ssh2` and `node-pty` to check two independent sessions, hidden input, retries, and clean exits with temporary local test data.

```powershell
orca plugin validate .\OrcaSSH --json
orca plugin inspect .\OrcaSSH --json
orca plugin test .\OrcaSSH --json
orca plugin check .\OrcaSSH --json
node tests/loopback.cjs
```

To uninstall, close the menu and any sessions you’ve finished with, then run `orca plugin uninstall axl-zhang.orcassh --json`. Your favorites, SSH config, and keys stay on the computer.
