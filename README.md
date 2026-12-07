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
启动脚本使用 `defer`，依次初始化游戏、参考站本地增强界面和修改器。首次下载脚本写入 Cache Storage，后续从本地读取；执行的就是进度条读取的脚本内容，不再通过网址重复加载。缓存读取或写入不可用时仍能联网启动。原字体在进入游戏后异步加载，卡包绘制完成后会刷新字体贴图。
`/games/sw.js` 仅管理 `/games/`，完整缓存两个入口、脚本、样式、字体和所有语言包；市场显示“已缓存 · 可离线游玩”后可断网重新打开。抽卡、评分、收藏和存档均在当前浏览器本地完成。Service Worker 在后台检查新版本，完整安装且入口版本一致后才启用；市场提示“新版本已缓存”，点击“使用新版本”重新打开，不自动刷新正在进行的游戏。旧页面仍可按原 URL 读取旧文件，所有游戏页关闭后，下一次访问才回收更早的缓存，不删除正在安装的新缓存。离线资源未完成会明确提示，恢复联网后重试；博客旧缓存清理保留游戏缓存。浏览器主动清除站点数据或回收存储后仍需重新下载，存档可在“关于”中导出备份。
手机卡包使用设备真实像素密度（最高 3 倍），主贴图统一 1024×1024；WebGL 不可用时使用 832×1200 的大图，替代放大的缩略图。粒子动画保留原来的渲染预算，卡包按原始比例适配屏幕，原版撕包、翻卡、稀有度和宝箱动画不变。
市场顶部提供“一键领取”：领取已结束冷却的基础五包、当前货架未领卡包，以及已达到等级的黄金奖励。按钮显示可领取的包数，无奖励时置灰；原有冷却、等级限制和存档继续生效。
领取逻辑可用 `node tools/test-game-market.js` 检查，覆盖重复领取、等级限制、部分货架和冷却到期，不操作浏览器存档。
赠卡：图鉴或卡片详情中点击“赠送卡片”→“复制赠卡链接”，好友打开后确认领取。原卡保留，已收礼卡也可再送；同名卡和前世卡保留名称，重复领取不增加卡片。每天按浏览器本地日期与存档最多为 10 张不同卡生成链接，同卡重复复制不扣次数，次日重置。领取不占送出名额，取消原版每日领取 3 张的限制；原版代码和图片仍可导入。静态站无账户服务器，额度不跨浏览器同步，已经复制的链接可被继续转发。
赠卡逻辑检查：`node tools/test-game-gifts.js`。
参考站本地界面使用 2026-12-05 下载的 [100b.jiuxia.icu](https://100b.jiuxia.icu/) `mods.js` / `mods.css`（本地文件 `reference-mods.js` / `reference-mods.css`）：卡包栏拖动及全部卡包、5／10／全部／自定义连开、单包和连开跳过、稀有度结果总览、新卡筛选、详情左右滑动、图鉴搜索／排序／历史名人／统计、存档备份与图鉴导出、市场全领及宝箱秒开。跳过只结束展示，不重新抽取或扣包；三张等多卡单包会显示完整结果，单张卡跳过后停在详情。常规开包继续使用原有动画。
核心通过 `GameAPI` 接入参考站开包和跳过实现，保留当前数据、赠卡、存档格式及原有自动开包。集成时修复搜索或排序后取消收藏、返回图鉴丢筛选、多个排序入口和结果弹窗叠加升级提示的问题。云账号、服务器同步和在线人数不接入第三方服务。
修改器入口仅放在市场，主页不再有悬浮控制台；存档和现有功能保持。展示层使用原版样式与卡包尺寸，保留安全区域和触控尺寸适配。
定向检查：`node tools/test-game-multi.js`、`node tools/test-game-binder.js`、`node tools/test-game-loading.js`、`node tools/test-game-cache.js`、`node tools/test-game-level.js`；包括库存／多卡／重复卡、跳过一致性、本地缓存与离线入口、旧页打开期间升级、中断重试、部署版本不一致、缓存回收及博客不删除游戏缓存。升级时若连开结果等弹窗未关闭，会保留升级前等级，等弹窗关闭后再显示原升级窗口，不重复发放经验或宝箱。
每次发布修改 `boot.js` 的 `otter-games-版本号` 后运行 `npm run check`。构建前 `tools/prepare-game-assets.js` 自动同步两份入口、真实资源字节数和离线资源清单；版本号让完整的新资源一起生效。
`skip_render` 中的 `games/**` 让 Hexo 原样复制页面和资源，避免博客主题包装或改写内嵌脚本。游戏逻辑和 localStorage 存档键保持原样。

镜像于 2026-12-04 保存自 https://100bcards.mhnya.com/，保留原游戏、修改器、字体许可和署名，移除了原站统计及 Cloudflare 注入脚本。
存档使用当前浏览器和域名的 localStorage；从 localhost 迁移到正式域名时，使用游戏内的导出／导入存档功能。
随现有 GitHub Pages 工作流发布，不需要 Cloudflare 或新增后端。

2026-12-05 人物扩展：新增 20 位中国主要领导人及 30 位其他国家现当代领导人，共 50 位，名人卡池共 2,032 位。
名单和评分集中在 `source/games/assets/game.js` 的 `LOCAL_LEADERS`，使用原人口范围之外的独立编号；原有 1,982 位名人的编号、综合分与名气次序保持。
综合分是按历史影响范围、持续时间、公众知名度设定的游戏值，不代表功过评价；UR 从 160 分起，SSR 为 140–159 分。新增人物中 10 位 UR、40 位 SSR，包含在世及已故人物。
人物出生日期与职务参考各自条目链接及官方简历；在世者不设置死亡日期或寿命，卡片年龄上限截至 2026 年 12 月。出生日期存在不同记载的金正恩、李在明显示“约”，评分详情说明采用的日期口径。朱镕基逝世日期采用新华社 2026-08-12 讣告。
在图鉴中点击新增卡的综合分可查看本地评分依据和生平资料链接。新增人物不编造私人心愿；六项属性沿用游戏估值模型，幸福与相貌采用中性初值。
`node tools/test-game-leaders.js` 检查编号唯一性、抽取入口、分数档位、存档编号及赠卡码往返。新增卡沿用现有开包、收藏、搜索、赠卡和离线缓存流程。

2026-12-05 百级奖励：在市场新增“中国近现代伟人包”，100、200、300……级各可领取一包，每包一张；固定 100 人等概率，年龄沿用原名人包逻辑。卡池包含上批全部 20 位中国主要领导人、已有的蒋介石与林则徐，以及新增 78 位中国近现代／华人科学、医学、文学、教育、艺术与公共事务代表人物。市场内可查看完整名单。中国卡池不包含上批 30 位外国领导人，后者仍在普通名人池。
名人总数现在为 2,110。新人物数据为 `LOCAL_NOTABLES`，固定卡池为 `CHINA_GREATS_IDS`；复用的两位人物保持原编号与分数。全部 128 位本地新增人物的天赋由三项补为八项，按职业和经历设计，原有领导人综合分与稀有度不变。人物生平链接随各条目保存，分数和天赋均为游戏创作。
奖励记录使用存档内 `market.chinaClaimLevel`；旧存档按已有等级补领，一键领取包含全部已解锁百级奖励，货架刷新、重开和存档导入保留领取记录。每十级黄金名人包继续独立发放。修复 GameAPI 重载存档时引用旧版奖杯／图鉴缓存函数的问题。
启动器在版本变更时显示“正在加载更新资源包”，下载、读取与初始化仍使用真实进度；成功后才记录已加载版本，失败重试继续显示更新提示。首次访问与同版缓存读取保留原提示。连开结果缩略图补回与原卡面相同的像素缩放规则，不改变原 84×44 像素绘制或动画。
定向验证：`node tools/test-game-leaders.js`、`node tools/test-game-market.js`、`node tools/test-game-gifts.js`、`node tools/test-game-loading.js`；原缓存、等级及连开检查继续适用。

## 四季合合 · 2026-12-07

`/4season/` 是独立游戏入口，Games For Work 菜单同时保留百亿卡牌。页面嵌入这台 Mac 提供的 HTTPS 游戏服务，注册、登录、100 级新账号及每账号存档由本机服务器处理；右上角小扳手打开修改器。原版客户端、WASM 与素材由游戏服务提供，不打包进 GitHub Pages。

连接地址保存在 `source/4season/server.json`。当前为 Cloudflare Quick Tunnel，电脑需要开机联网；隧道重启会改变地址，须重新发布这个 JSON。连接失败会显示重试提示。会话通过游戏自身的授权请求传递，嵌入页面不依赖第三方 Cookie。博客不接收密码或游戏存档。

活动固定为 1.6.2 / 包 232 / 资源目录 2026.11.30_15.14.03 的配置快照。原定时间和进度条件仍生效；官方活动进度、社团、排名与支付未完整复刻。

本机后端位于 `/Users/littleotter/Desktop/SeasonFour/local-dev`，运行与存档说明见其中 `GARDEN.txt`。
