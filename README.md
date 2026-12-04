# 微光笔记

一个使用 **Hexo 8 + hexo-theme-async** 搭建的静态博客。整体保留 Async 2.2.7 的原生视觉与交互，并配置了静态横幅、Markdown、KaTeX、highlight.js、本地搜索、文章字数与阅读时长、目录、版权提示、RSS、可选 Giscus 和自动部署。

## 本地运行

需要 Node.js 20.19 或更高版本，推荐 Node.js 22。

```bash
npm install
npm run server
```

浏览器打开 `http://localhost:4000`。创建文章：

```bash
npx hexo new "文章标题"
```

构建并验证：

```bash
npm run check
```

## 主要配置

- `_config.yml`：Hexo 站点信息、永久链接、highlight.js 和搜索索引。
- `_config.async.yml`：Async 的导航、侧栏、横幅、KaTeX、搜索与评论配置。
- `source/img/banner-simple.svg`：静态横幅插图，没有轮播、视频或弹幕。
- `source/_posts/`：Markdown 文章。

主题还启用了研究分类下拉菜单、侧栏快捷图标、明暗模式、文章目录、阅读模式、单双栏切换、返回顶部和一年后的文章过期提醒。

上线前请替换以下示例值：

- `_config.yml` 中的 `author` 和 `url`。
- `_config.async.yml` 中的姓名、域名、邮箱和 GitHub 地址。

## 数学公式与代码

KaTeX 已全局开启：

```markdown
行内公式：$E=mc^2$

块级公式：
$$
P(A\mid B)=\frac{P(B\mid A)P(A)}{P(B)}
$$
```

围栏代码块由 Hexo 的 highlight.js 渲染，Async 提供语言标签与复制按钮。

## 本地搜索

项目使用 Async 原生搜索界面和 `hexo-generator-searchdb`。执行构建后会生成 `public/search.xml`，不依赖外部搜索服务。

## 启用 Giscus

1. 为 GitHub 仓库开启 Discussions，并安装 [Giscus GitHub App](https://github.com/apps/giscus)。
2. 在 [giscus.app/zh-CN](https://giscus.app/zh-CN) 生成仓库和分类 ID。
3. 修改 `_config.async.yml`：

```yaml
comment:
  giscus:
    enable: true
    repo: yourname/your-repo
    repo-id: YOUR_REPO_ID
    category: Announcements
    category-id: YOUR_CATEGORY_ID
    mapping: pathname
    reactions-enabled: 1
    emit-metadata: 0
    lang: zh-CN
    theme:
      light: light
      dark: transparent_dark
```

## GitHub Pages 自动部署

1. 将代码推送到 GitHub，默认分支使用 `main`。
2. 在仓库 **Settings → Pages → Build and deployment** 中选择 **GitHub Actions**。
3. 推送到 `main` 后，`deploy-github-pages.yml` 会执行 `npm ci`、构建并发布 `public/`。

如果站点地址为 `username.github.io/repository`，需要在 `_config.yml` 增加 `root: /repository/`；用户主页仓库或自定义域名保持 `/`。

## Cloudflare Pages 自动部署

在 GitHub 仓库中添加：

- Actions variable：`CLOUDFLARE_PROJECT_NAME`
- Actions secrets：`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`

变量存在时，推送到 `main` 会自动执行 Cloudflare Pages 工作流。也可以让 Cloudflare Pages 直接连接仓库：构建命令填写 `npm run build`，输出目录填写 `public`，Node.js 版本填写 `22`。

## 自定义域名

- GitHub Pages：将 `source/CNAME.example` 改名为 `source/CNAME` 并填写域名。
- Cloudflare Pages：在 Pages 项目的 **Custom domains** 中添加域名。
- 最后把 `_config.yml` 的 `url` 改成正式 HTTPS 地址。

## 项目结构

```text
source/_posts/                 Markdown 文章
source/about/                  关于页
source/img/banner-simple.svg   静态横幅
_config.yml                    Hexo 配置
_config.async.yml              Async 配置
.github/workflows/             自动部署
tools/verify-build.js          构建验证
```

## 网页游戏

顶部导航的“Games For Work”直接打开 `/games/`，无需自动跳转；`/games/100b/` 也保留同一游戏入口。
两个入口页面使用 `source/games/assets/` 下的共享脚本、样式和字体。入口约 16 KB，字体不再内嵌在 HTML 中，首次加载时显示进度条：按游戏与控件脚本的实际下载字节推进至 90%，初始化游戏和界面后到 100%；失败显示重试入口。不会用计时器虚增进度，也不改动游戏动画。
语言包从主脚本拆出，仅加载当前语言及需要的英文回退；简体／繁体中文无需下载其他语言包。切换语言时按需加载，原有译文与存档语言偏好保留。
启动脚本使用 `defer`，游戏脚本下载完成后按依赖顺序执行；桌面端先使用系统字体，游戏可操作后再加载原字体，手机端始终使用系统字体。资源 URL 带本次版本号，避免旧缓存与新启动逻辑混用。
触屏设备或窄屏自动启用手机布局：适配动态视口和安全区域，底部导航参与布局。已按用户要求恢复镜像原版的全部动画和渲染路径，包括 3D 卡包、撕包、卡片翻转、稀有度特效与宝箱动画；卡背恢复原 1440×2880，不再通过手机 CSS 缩短或关闭动画。
市场顶部提供“一键领取”：领取已结束冷却的基础五包、当前货架未领卡包，以及已达到等级的黄金奖励。按钮显示可领取的包数，无奖励时置灰；原有冷却、等级限制和存档继续生效。
领取逻辑可用 `node tools/test-game-market.js` 检查，覆盖重复领取、等级限制、部分货架和冷却到期，不操作浏览器存档。
赠卡：图鉴或卡片详情中点击“赠送卡片”→“复制赠卡链接”，好友打开后确认领取。原卡保留，已收礼卡也可再送；同名卡和前世卡保留名称，重复领取不增加卡片。每天按浏览器本地日期与存档最多为 10 张不同卡生成链接，同卡重复复制不扣次数，次日重置。领取不占送出名额，取消原版每日领取 3 张的限制；原版代码和图片仍可导入。静态站无账户服务器，额度不跨浏览器同步，已经复制的链接可被继续转发。
赠卡逻辑检查：`node tools/test-game-gifts.js`。
连开参考 [100b.jiuxia.icu](https://100b.jiuxia.icu/) 的交互：按卡包选择 5／10／全部或自定义数量，保留原版撕包、逐张翻卡和稀有卡特效；仅点击跳过才直接显示结果。结果按稀有度、评分排序，保留重复抽出的卡并区分新收录；详情可翻页、收藏、赠送及返回总览。前世／同名包仍单独输入名字开包。原有修改器保留。
展示层恢复原版样式与卡包尺寸：取消历史 overrides.css 和手机端缩小卡包的规则，移除额外档案馆装饰／信息条；卡包按原始 104:150 比例及可用高度显示，连开按钮放在展示区右下角。保留安全区域、触控尺寸及系统字体适配。
图鉴支持综合评分排序、联合筛选结果计数和清除筛选；切换条件重置页码与滚动位置，评分按钮可打开排名。
连开／图鉴检查：`node tools/test-game-multi.js`、`node tools/test-game-binder.js`。
加载逻辑检查：`node tools/test-game-loading.js`；修改 game.js 或 mods.js 后，同步两份入口中 game-resources 的 bytes，构建检查会验证其与文件大小一致。
`skip_render` 中的 `games/**` 让 Hexo 原样复制页面和资源，避免博客主题包装或改写内嵌脚本。游戏逻辑和 localStorage 存档键保持原样。

镜像于 2026-12-04 保存自 https://100bcards.mhnya.com/，保留原游戏、修改器、字体许可和署名，移除了原站统计及 Cloudflare 注入脚本。
存档使用当前浏览器和域名的 localStorage；从 localhost 迁移到正式域名时，使用游戏内的导出／导入存档功能。
随现有 GitHub Pages 工作流发布，不需要 Cloudflare 或新增后端。
