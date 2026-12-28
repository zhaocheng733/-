# 荒野狂飙 · DUST RUSH

一款原创、免安装、支持手机的第一人称越野赛车游戏。选一条战区路线，在荒漠峡谷、松岭林道或暮色海港穿越 3.2–3.5 公里，与其他车手争先冲线。

**在线游玩：** https://zhaocheng733.github.io/-/redline/  
每条赛道会在本机保存个人最佳成绩。不需要账户或联机服务。

## 操作

| 动作 | 电脑 | 手机 |
|---|---|---|
| 加速 | W 或 ↑ | 长按右侧「油门」 |
| 左右转向 | A / D 或 ← / → | 长按左侧 ‹ / › |
| 氮气加速 | 长按 Space | 长按右侧闪电按钮 |
| 刹车 | S 或 ↓ | 长按右侧刹车 |
| 暂停 | Escape 或 P | 选择右上「退出比赛」后点击暂停界面「继续比赛」 |

连续双按方向会漂移减速。驶离公路和撞上对手也会损失速度。完成赛道的个人最佳成绩保存在当前浏览器。点击赛道选择即可切换路线。请注意：选择退出会暂停比赛；返回车库后重新开始计时。

## 直接部署

这是零构建步骤的纯静态站点，WebGL 模型引擎已随文件一同打包。用 HTTP 服务器打开本目录的 `index.html` 即可试玩：

```sh
python3 -m http.server 8080
```

浏览器访问 `http://localhost:8080/`。支持 WebGL 的浏览器使用 Three.js 3D 赛道；如浏览器禁用 WebGL，游戏会自动使用 Canvas 后备渲染，仍可比赛。

> **计时排行榜注意事项：** 成绩和赛道选择存储在浏览器本地；不上传个人信息，不需要账户、Cookie 或第三方服务。清除浏览器网站数据会清空本地成绩。更多自定义玩法可直接编辑 `game.js`。

## 游戏特点

- Three.js 3D 第一人称赛车与真实转弯、坡度和绚丽风景。
- 三条独立设计赛道、六名 AI 对手、加速／氮气／碰撞减速／检查点。
- 原创座舱、数字仪表、比赛暂停与逐赛道 PB。
- 键盘、指针、移动端双触摸；无需安装 App、无构建工具、无第三方运行时请求。
- 自动适配渲染缩放和窄屏布局；后台切换时自动安全暂停。

### 第三方许可

- [Three.js](https://threejs.org/)，MIT；见 `vendor/three.LICENSE.txt`。
- [Anton 字体](https://fonts.google.com/specimen/Anton)，SIL Open Font License；见 `vendor/Anton.OFL.txt`。
- [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono)，SIL Open Font License；见 `vendor/IBM-Plex-Mono.OFL.txt`。
- 赛道、游戏机制、字体排版、驾驶舱、界面、矢量艺术和音效均为原创。
