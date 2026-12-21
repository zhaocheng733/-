# 雾岛突围 · LAST LIGHT

一款无需安装、打开网页即玩的 3D 第一人称生存射击游戏。使用 HTML、CSS、JavaScript 和 Three.js 编写；兼容桌面电脑与手机触屏，无需服务器端程序。

## 直接游玩

发布完成后，GitHub Pages 会通过 `https://你的用户名.github.io/仓库名/` 提供游戏。

本地预览时需要联网下载 Three.js。安装 Node.js 后，可以在此目录执行：

```sh
npx --yes serve .
```

浏览器访问该命令显示的本地网址。直接通过 `file://` 打开时，浏览器通常会阻止 ES 模块载入；请使用上述本地静态服务器或 GitHub Pages。

## 操作

| 操作 | 电脑 | 手机 |
| --- | --- | --- |
| 移动、冲刺 | `W A S D`、`Shift` | 左侧虚拟摇杆 |
| 跳跃 | `Space` | 右侧「跳跃」 |
| 转向、瞄准 | 鼠标 | 拖动屏幕空白处 |
| 射击 | 点击鼠标 | 右侧「开火」 |
| 重新装填 | `R` | 「换弹」 |
| 暂停 | `Esc` | 右上角暂停键 |

落入海岛后，击败海岛上的全部对手即可获胜。接近发光补给箱可恢复生命值或补充弹药。武器采用自动辅助瞄准。

## GitHub Pages 部署

1. 在 GitHub 创建一个公开仓库，并将本目录全部文件推送至仓库的 `main` 分支。
2. 打开该仓库的 **Settings → Pages → Build and deployment**。
3. 在 **Source** 选择 **Deploy from a branch**，将分支选为 `main`，目录选为 `/ (root)`，然后保存。
4. 等待 GitHub Pages 发布，打开 `https://你的用户名.github.io/仓库名/`。

游戏无额外构建步骤。GitHub Pages 页面访问需要网络连接，以载入 jsDelivr 上的 Three.js 模块和 Google Fonts 字体。
