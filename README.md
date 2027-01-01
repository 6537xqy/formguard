# FormGuard · 表单保险

> 你在输入框里打的字，它都帮你悄悄存着。页面刷新、标签页崩溃、误关窗口、登录超时……回来一点「恢复」，内容就回来了。

[![Release](https://img.shields.io/github/v/release/6537xqy/formguard?color=c2740c&label=release)](https://github.com/6537xqy/formguard/releases)
[![Stars](https://img.shields.io/github/stars/6537xqy/formguard?style=social)](https://github.com/6537xqy/formguard/stargazers)
[![License](https://img.shields.io/github/license/6537xqy/formguard?color=c2740c)](LICENSE)
[![Manifest](https://img.shields.io/badge/Manifest-V3-c2740c)](manifest.json)
[![Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)](package.json)

---

## 为什么做这个

写过公众号、知乎长回答、GitHub Issue、投诉工单、申请材料的人都懂这种时刻：

> 打了 800 字，页面突然刷新了 / 登录超时了 / 手滑关掉了标签页 —— 全没了。

Chrome 没有内置「输入草稿」功能；而当年好用的 Typio Form Recovery 随着 Manifest V2 下线，在 2025 年从商店消失了。现在商店里零星几个替代品，要么只支持英文，要么只有几十个用户，要么一上来就要付费。

FormGuard 就是来补这个缺口的：

- **自动**：不用点任何按钮，打字停下来 0.7 秒就存一次
- **本地**：数据只存在 `chrome.storage.local`，**不联网**
- **安全**：密码、银行卡、验证码、登录页，一律**不碰**
- **免费**：MIT 开源，没有 Pro 墙，没有账号

## 功能

- ✍️ 支持 `<input>`（text / search / email / url / tel / number）、`<textarea>`、`contenteditable` 富文本编辑器
- ⏱️ 输入防抖 0.7 秒自动保存，按页面（去掉 utm 追踪参数）归档
- 💬 重新打开页面时，若输入框是空的，右下角会弹出小提示：**恢复 / 忽略**
- 🧰 弹窗里可以：一键恢复、复制全文、删除单个草稿、查看其他页面的草稿
- 🧹 提交表单后自动清掉这一页的草稿
- 🔒 **敏感字段保护**：
  - `type=password`、`hidden`、`file`、`checkbox`、`radio` 一律跳过
  - `autocomplete` 是 `cc-*` / `one-time-code` / `current-password` 的跳过
  - 名字里带 `password / pwd / cvv / card_number / id_card / otp / token / 密码 / 验证码 / 卡号 / 身份证` 的跳过
  - 表单里只要有一个密码框（登录/注册表单），整张表单跳过
  - URL 是 `/login`、`/checkout`、`/payment`、`/auth` 这类页面，整页跳过
- 🧭 草稿按「页面」存，同一篇文章带不同的 utm 参数也能对上
- 🪶 零依赖，纯原生 JS

## 安装

1. 下载 [Releases](https://github.com/6537xqy/formguard/releases) 里的 `Source code (zip)` 并解压；
2. 打开 `chrome://extensions` → 右上角「开发者模式」；
3. 点「加载已解压的扩展程序」，选中解压后的文件夹；
4. 把 FormGuard 固定到工具栏（可选，弹窗用得到）。

## 使用

装好之后什么都不用做，正常打字就行。

**想找回内容时：**

- 回到那个页面，右下角会弹出「发现一份草稿 → 恢复 / 忽略」；
- 或者点工具栏图标，在「这一页的草稿」里点「恢复到页面」；
- 或者在「其他页面的草稿」里点「复制」，手动粘到任何地方。

**想关掉：** 弹窗右上角的开关，关掉后不再保存（已存的草稿还在）。

## 权限说明

| 权限 | 用途 |
| --- | --- |
| `storage` | 把草稿存在浏览器本地（`chrome.storage.local`） |
| `content_scripts`（`http://*/*`、`https://*/*`） | 需要在所有网页上监听输入事件，才能自动保存 |

> 这也是唯一一个需要「在所有网站运行」的权限。它只读取你正在输入的表单字段内容，不会读页面其他文字，也不会把任何内容发到网络。

## 隐私

- **不联网**：没有任何 `fetch` / `XMLHttpRequest` / WebSocket
- **不上传**：草稿只在 `chrome.storage.local`
- **不登录**：没有账号，没有云同步
- **不统计**：没有埋点、没有崩溃上报
- **不碰敏感信息**：见上面的敏感字段保护
- 随时可以在弹窗里「清空全部草稿」

## 开发

```bash
npm test        # node --test，8 组单元测试
```

目录：

```
formguard/
├─ manifest.json
├─ icons/
├─ src/
│  ├─ core/draft.js       # pageKey / 敏感字段 / 清理 / 字数统计（纯函数）
│  ├─ content.js          # 自动保存 + 提示条 + 恢复 + 提交清理
│  └─ popup.html / .css / .js
└─ tests/
```

## 已知限制

- 只保存 `http(s)` 页面，`chrome://` 和本地文件不保存
- 跨域 iframe 里的编辑器（比如嵌入的第三方评论框）不会被保存
- 只保留一份「最新草稿」，不做多版本历史
- 重启浏览器后草稿仍在（存在 `storage.local`），但**卸载扩展会一起清掉**

## License

[MIT](LICENSE)
