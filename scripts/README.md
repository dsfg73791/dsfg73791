# 主页维护

把压缩包里的 `README.md`、`assets/`、`scripts/` 和 `.github/` 放到公开仓库 `dsfg73791/dsfg73791` 的 `main` 分支根目录。保留隐藏目录 `.github`。主页的「给我留言」链接指向该仓库的 Issues。

## 目录

| 位置 | 内容 |
| --- | --- |
| [README.md](../README.md) | 主页排版、跳转链接与 Top Repositories |
| [assets/profile](../assets/profile/) | 页首、自我介绍、技术栏等静态图片 |
| [assets/stats](../assets/stats/) | 自动刷新的统计图，包含深浅两种配色和桌面、手机两种尺寸 |
| [assets/icons](../assets/icons/) | 技术栏的三个源图标 |
| [assets/fonts](../assets/fonts/) | 字形轮廓和字体授权 |
| [stats-data.mts](stats-data.mts) · [render.mts](render.mts) | 获取公开数据和生成 SVG |
| [stats.yml](../.github/workflows/stats.yml) | 定时更新任务 |

## 自动刷新

启用 GitHub Actions，并允许工作流向 `main` 提交。首次推送工作流后会运行一次，之后计划在每天北京时间 11:17 和 23:17 刷新。也可以在 Actions 中选择 **Update GitHub statistics**，点击 **Run workflow**。

工作流使用 GitHub 自带的令牌，仅提交统计和语言卡片的 SVG 文件。接口报错时会保留上一次成功生成的卡片。

## Top Repositories

主页暂时只保留这个标题。后续可在标题下添加真实 GitHub 仓库链接，配合 [GitHub Readme Stats 的仓库卡片](https://github.com/anuraghazra/github-readme-stats#github-extra-pins) 展示项目。定时任务不会改写 README。

## 数据口径

- 圆环显示账号拥有的公开仓库数。Stars 来自这些仓库收到的星标。
- 提交、PR、议题按作者搜索公开记录，参与仓库数使用 GitHub 返回的公开贡献记录。
- 语言按 GitHub 识别的代码字节数计算，排除派生仓库和主页仓库。没有数据时显示 0，TypeScript 0% 是占位行。出现代码后显示实际语言，超过六种时合并后面的语言为 Other。
- 技术栏固定保留 TypeScript、Unity 和 Blender，与语言占比独立。

## 本地更新

仓库里的 TypeScript 脚本由 Node.js 24 直接运行，无需编译或安装 npm 包。在仓库根目录运行下列命令。获取公开数据时需要已登录的 GitHub CLI，也可以提供 `GH_TOKEN`。

| 操作 | 命令 |
| --- | --- |
| 查看 GitHub 返回的公开统计 | `node scripts/stats-data.mts` |
| 刷新统计和语言卡片 | `node scripts/render.mts` |
| 离线重建页首、简介和技术栏 | `node scripts/render.mts --profile` |

修改图中文字时，请同步更新 README 中对应的替代文本。

英文使用 Nunito，中文使用资源圆体。字形已转成 SVG 路径，保存在 [outlines.json](../assets/fonts/outlines.json)。新增字符需要相应的字形，字体授权见 [OFL.txt](../assets/fonts/OFL.txt)。
