# 个人主页（静态版 · GitHub Pages 可直接部署）

参考 [ascript.cn](https://www.ascript.cn/) 的官网视觉风格，做成三个模块：**我的笔记** + **我的书签** + **我的简历**。所有内容都写死在 JS 里，没有任何后端或构建步骤。

## 文件说明

| 文件 | 作用 |
| --- | --- |
| `index.html` | 页面骨架 |
| `styles.css` | 样式（亮/暗主题、响应式、简历打印样式） |
| `data.js` | **所有数据**：站点文案、简历信息、笔记分类与代码内容 |
| `bookmarks.js` | 从 Chrome 书签导出文件生成的 266 个书签、22 个文件夹与去重后的站点图标 |
| `app.js` | 搜索、分类、代码复制、主题切换、打印等交互 |

## 修改内容

直接编辑 `data.js`：

- `profile.resume`：姓名、职位、联系方式（手机号 / 邮箱已脱敏）、经历、项目等
- `notes.sections`：Git / Docker / Kubernetes / Linux / Shell 各分类的代码块
- `notes.troubleshoot`、`notes.tips`：排障表与速记口诀

改完刷新页面即可生效。

书签来自 `bookmarks_2026_12_31.html`，由 `_parse_bookmarks.py` 解析生成 `bookmarks.js`（保留原文件夹层级、去掉零宽字符、图标去重内嵌）。以后重新导出 Chrome 书签后，运行：

```bash
python _parse_bookmarks.py <书签导出.html> bookmarks.js
```

## 部署到 GitHub Pages

1. 新建仓库（例如 `yourname.github.io` 或任意仓库名）。
2. 把本目录的 5 个文件（`index.html`、`styles.css`、`data.js`、`bookmarks.js`、`app.js`）上传到仓库根目录。
3. 仓库 → **Settings** → **Pages** → Build and deployment：
   - Source 选 `Deploy from a branch`
   - Branch 选 `main`，目录选 `/ (root)`，保存。
4. 等 1～2 分钟，访问 `https://yourname.github.io/`（或 `https://yourname.github.io/仓库名/`）。

也可以用命令行：

```bash
git init
git add .
git commit -m "init personal homepage"
git branch -M main
git remote add origin https://github.com/你的用户名/你的仓库.git
git push -u origin main
```

## 小提示

- 简历右上角「打印 / 导出 PDF」会只打印简历区，可直接存成 A4 PDF。
- 按 `Ctrl+K` / `⌘K` 快速跳到笔记搜索框。
