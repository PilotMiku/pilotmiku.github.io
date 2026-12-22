# 个人主页 · 代码、镜头与日常

面向 GitHub Pages 的纯静态个人简介网站。外观默认跟随系统，支持手动切换深浅色和调节玻璃浓度，悬浮导航和相册工具栏采用 Liquid Glass 风格。包含个人照片、编程经历、摄影作品、开源项目、近期动态、科技摘录和联系方式。摄影支持轮播、可拖动的星轨画廊、分类瀑布流、单张分享、手机滑动和全屏查看，图片按屏幕尺寸加载。适配手机、平板与桌面，无外部字体、框架或构建依赖。

直接打开 `index.html` 即可查看。`config.js` 配置联系方式和轮播间隔（最低 3000 毫秒），`photos.js` 保存摄影作品清单，分类由 category 字段生成。分享链接使用图片文件名（例如 `?photo=images15#interests`），避免重命名已分享的照片。科技摘录在首页 #notes 中维护，每条链接指向原文。修改配置后，同步更新 HTML 中的静态内容和分享信息。

交互逻辑检查：`node --test tests/gallery.test.cjs`。生成图片尺寸变体：`python3 scripts/optimize-images.py`，需要 macOS 的 `sips` 和 `cwebp`。原图保留在 `images/` 与 `images/web/`。
