# 发布到 DSH 插件索引

本目录是给 DeepSeek Harness **Discover** 标签页用的插件索引。DSH 本身不内置任何索引源，用户需要自己添加一个索引 URL，因此把 `index.json` 托管在任意静态站点即可。

## 目录内容

| 文件 | 作用 |
| --- | --- |
| `index.json` | 索引文件（`format: 1`），列出本包的已发布版本 |
| `icons/icon.svg` | 索引里 `"icon": "icons/icon.svg"` 指向的图标，与索引同目录发布 |

`index.json` 由脚本生成，不要手改：

```sh
node scripts/plugin-index.mjs          # 依据 git 标签重写 index.json 和 icons/
node scripts/plugin-index.mjs --check  # 校验已提交的 index.json 是否与标签一致
```

每次发布新版本、打完 `vX.Y.Z` 标签后再跑一次并提交。版本条目使用 **git 源**（`source.type: "git"` + 完整 commit），不依赖 npm 账号：DSH 会按 `git+<url>.git#<commit>` 安装。

## 托管

任何能通过 HTTPS 提供静态文件的站点都行，例如 GitHub Pages、Cloudflare Pages、对象存储。

**GitHub Pages**（本仓库推荐）：

1. 打开仓库 **Settings → Pages**。
2. Source 选 **Deploy from a branch**，分支选 `main`，目录选 **/ (root)**。
3. 保存后等一分钟，索引地址是：

   ```
   https://miluli-web.github.io/dsh-openkodo/plugin-index/index.json
   ```

   也可以把 `/docs` 作为发布目录，再把本目录内容复制过去；两种方式只能选一种。

## 让用户添加

用户在 DSH 里：**插件 → 实验性插件 → 打开「自定义插件索引」→ Discover → 添加索引源**，粘贴上面的 URL。索引必须返回 2xx 且不能重定向；图标既可以是同目录的相对路径，也可以是 HTTPS 绝对地址。

## 格式要点（摘自 DSH 文档）

- `title`、`description` 等 `LocalizedText` 字段是字符串或 `{ "en": …, "zh": … }` 对象；对象**必须**包含 `en`。
- `plugins[].name` 是包名，索引内唯一；`versions[]` 至少一条，每条含 `version`、`publishTimestamp`（Unix 秒）、`source`。
- `engines.dsh` 是该版本支持的 DSH 范围，安装时 DSH 还会再校验一次包自身的声明。
- 索引整体校验：任一处不合规，整个文件被拒绝，`管理索引源…` 里会显示出错字段的 JSON 路径。
