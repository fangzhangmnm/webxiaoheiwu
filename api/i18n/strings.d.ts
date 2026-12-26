export type Lang = "zh" | "en";
export type Entry = {
    zh: string;
    en: string;
};
export declare const S: {
    readonly "common.ok": {
        readonly zh: "确定";
        readonly en: "OK";
    };
    readonly "common.cancel": {
        readonly zh: "取消";
        readonly en: "Cancel";
    };
    readonly "common.saved": {
        readonly zh: "已保存";
        readonly en: "Saved";
    };
    readonly "common.continue": {
        readonly zh: "继续";
        readonly en: "Continue";
    };
    readonly "err.dismissHint": {
        readonly zh: "点击关闭";
        readonly en: "tap to dismiss";
    };
    readonly "err.cloudNetwork": {
        readonly zh: "连不上云端（网络问题），本地已保留，稍后自动重试";
        readonly en: "Cloud unreachable (network); kept locally, will retry";
    };
    readonly "err.cloudContent": {
        readonly zh: "云端连得上，但文件内容刚才没下载下来。本地已保留。";
        readonly en: "OneDrive is reachable, but the file contents didn't download just now. Kept locally.";
    };
    readonly "ui.appTitle": {
        readonly zh: "网页版小黑屋";
        readonly en: "WebXiaoHeiWu";
    };
    readonly "ui.menu": {
        readonly zh: "菜单";
        readonly en: "Menu";
    };
    readonly "top.docName": {
        readonly zh: "文件名（管理用，OneDrive 上可见）· 点击改名";
        readonly en: "File name (for organizing; visible on OneDrive) · tap to rename";
    };
    readonly "top.newDocName": {
        readonly zh: "新稿";
        readonly en: "New draft";
    };
    readonly "fn.title": {
        readonly zh: "文件名";
        readonly en: "File name";
    };
    readonly "fn.hint": {
        readonly zh: "只用于管理和排序，OneDrive 上可见；不是标题。留空 = 不改。";
        readonly en: "For organizing and sorting only; visible on OneDrive. Not a title. Leave empty to keep.";
    };
    readonly "fn.hintEnc": {
        readonly zh: "加密稿的文件名在 OneDrive 上仍是明文——别把标题写进来。留空 = 不改。";
        readonly en: "An encrypted draft's file name is still plaintext on OneDrive — do not put the title here. Leave empty to keep.";
    };
    readonly "fn.ph": {
        readonly zh: "例如 20260904-1a2b";
        readonly en: "e.g. 20260904-1a2b";
    };
    readonly "fn.ok": {
        readonly zh: "改名";
        readonly en: "Rename";
    };
    readonly "ui.editorAria": {
        readonly zh: "小说编辑区";
        readonly en: "Writing area";
    };
    readonly "ui.mic": {
        readonly zh: "语音输入";
        readonly en: "Voice input";
    };
    readonly "lock.aria": {
        readonly zh: "已锁定";
        readonly en: "Locked";
    };
    readonly "lock.locked": {
        readonly zh: "「{name}」是加密稿，已锁定。";
        readonly en: "“{name}” is encrypted and locked.";
    };
    readonly "lock.otherPw": {
        readonly zh: "「{name}」用的不是当前密码。";
        readonly en: "“{name}” uses a different password.";
    };
    readonly "lock.unavailable": {
        readonly zh: "「{name}」本地没有缓存，云端也连不上。";
        readonly en: "“{name}” is not cached locally and the cloud is unreachable.";
    };
    readonly "lock.unlock": {
        readonly zh: "解锁…";
        readonly en: "Unlock…";
    };
    readonly "lock.retry": {
        readonly zh: "重试";
        readonly en: "Retry";
    };
    readonly "lock.newDoc": {
        readonly zh: "新建稿";
        readonly en: "New draft";
    };
    readonly "lock.unpushedHint": {
        readonly zh: "这篇有还没上传的改动，解锁后会自动上传。";
        readonly en: "It has changes not yet uploaded; they upload once you unlock.";
    };
    readonly "save.aria": {
        readonly zh: "保存 / 同步";
        readonly en: "Save / sync";
    };
    readonly "save.title.clean": {
        readonly zh: "已同步 · 点击复查云端";
        readonly en: "Synced · tap to check the cloud";
    };
    readonly "save.title.unsynced": {
        readonly zh: "有改动未同步 · 点击立即上传（Ctrl+S）";
        readonly en: "Unsynced changes · tap to upload now (Ctrl+S)";
    };
    readonly "save.title.local": {
        readonly zh: "未登录 · 稿子只在本机 · 点击立即落盘";
        readonly en: "Not signed in · draft lives on this device · tap to save now";
    };
    readonly "save.title.offline": {
        readonly zh: "离线 · 已存本机，联网后自动上传";
        readonly en: "Offline · saved locally, uploads when back online";
    };
    readonly "save.title.encryptPending": {
        readonly zh: "加密还没成功 · 这些字还没存";
        readonly en: "Encryption pending · not saved yet";
    };
    readonly "save.synced": {
        readonly zh: "已同步";
        readonly en: "Synced";
    };
    readonly "save.local": {
        readonly zh: "已存本机";
        readonly en: "Saved on this device";
    };
    readonly "save.offline": {
        readonly zh: "离线：已存本机，联网后自动上传";
        readonly en: "Offline: saved locally, uploads when back online";
    };
    readonly "save.stillPending": {
        readonly zh: "还没推上去，稍后自动重试";
        readonly en: "Not uploaded yet — will retry";
    };
    readonly "save.notVerified": {
        readonly zh: "没能核对云端，这次没有上传。";
        readonly en: "Couldn't check the cloud; nothing was uploaded this time.";
    };
    readonly "save.notVerifiedTxt": {
        readonly zh: "没能核对云端，不确定是不是最新。";
        readonly en: "Couldn't check the cloud; not sure this is the latest.";
    };
    readonly "save.upToDate": {
        readonly zh: "已是云端最新";
        readonly en: "Up to date with the cloud";
    };
    readonly "ui.voiceBackspace": {
        readonly zh: "退格（按住连删）";
        readonly en: "Backspace (hold to repeat)";
    };
    readonly "voice.blockedLocked": {
        readonly zh: "这篇锁着，先解锁再口述";
        readonly en: "This draft is locked — unlock it to dictate";
    };
    readonly "voice.blockedReadOnly": {
        readonly zh: "这篇是只读，先关掉只读再口述";
        readonly en: "This draft is read-only — turn that off to dictate";
    };
    readonly "ui.busy": {
        readonly zh: "处理中…";
        readonly en: "Working…";
    };
    readonly "ui.busyHint": {
        readonly zh: "请稍候";
        readonly en: "Please wait";
    };
    readonly "ui.updateText": {
        readonly zh: "有新版本";
        readonly en: "New version available";
    };
    readonly "ui.updateReload": {
        readonly zh: "刷新";
        readonly en: "Reload";
    };
    readonly "ui.updateDismiss": {
        readonly zh: "忽略";
        readonly en: "Dismiss";
    };
    readonly "ui.drawerBack": {
        readonly zh: "返回";
        readonly en: "Back";
    };
    readonly "ui.drawerReload": {
        readonly zh: "刷新页面（从云端拉最新）";
        readonly en: "Reload page (pull latest from cloud)";
    };
    readonly "ui.drawerClose": {
        readonly zh: "关闭";
        readonly en: "Close";
    };
    readonly "ui.newMenu": {
        readonly zh: "新建…";
        readonly en: "New…";
    };
    readonly "ui.newDoc": {
        readonly zh: "新建稿";
        readonly en: "New draft";
    };
    readonly "ui.newMdDoc": {
        readonly zh: "新建 Markdown 稿";
        readonly en: "New Markdown draft";
    };
    readonly "ui.newEncDoc": {
        readonly zh: "新建加密稿";
        readonly en: "New encrypted draft";
    };
    readonly "ui.newFolder": {
        readonly zh: "新建文件夹";
        readonly en: "New folder";
    };
    readonly "ui.breadcrumbAria": {
        readonly zh: "文件夹";
        readonly en: "Folder";
    };
    readonly "list.root": {
        readonly zh: "全部稿件";
        readonly en: "All drafts";
    };
    readonly "list.emptyFolderDocs": {
        readonly zh: "这个夹里还没有稿。";
        readonly en: "No drafts in this folder yet.";
    };
    readonly "list.moveTo": {
        readonly zh: "移到…";
        readonly en: "Move to…";
    };
    readonly "list.more": {
        readonly zh: "更多";
        readonly en: "More";
    };
    readonly "list.rename": {
        readonly zh: "改名…";
        readonly en: "Rename…";
    };
    readonly "list.stalled": {
        readonly zh: "列表读取超时（本机存储没有响应）";
        readonly en: "List timed out (local storage did not respond)";
    };
    readonly "list.stalledFailed": {
        readonly zh: "列表读取失败";
        readonly en: "List failed to load";
    };
    readonly "list.retry": {
        readonly zh: "重试";
        readonly en: "Retry";
    };
    readonly "list.encrypted": {
        readonly zh: "加密稿";
        readonly en: "Encrypted";
    };
    readonly "ui.cloud": {
        readonly zh: "云端";
        readonly en: "Cloud";
    };
    readonly "cloud.titleIn": {
        readonly zh: "OneDrive · {who}";
        readonly en: "OneDrive · {who}";
    };
    readonly "cloud.titleOffline": {
        readonly zh: "OneDrive · {who}（离线）";
        readonly en: "OneDrive · {who} (offline)";
    };
    readonly "cloud.titleOut": {
        readonly zh: "未连接 OneDrive";
        readonly en: "Not connected to OneDrive";
    };
    readonly "cloud.account": {
        readonly zh: "已连接 · {who}";
        readonly en: "Connected · {who}";
    };
    readonly "cloud.accountOffline": {
        readonly zh: "已连接 · {who}（离线）";
        readonly en: "Connected · {who} (offline)";
    };
    readonly "cloud.notConnected": {
        readonly zh: "未连接（稿只在本机）";
        readonly en: "Not connected (drafts stay on this device)";
    };
    readonly "cloud.refresh": {
        readonly zh: "刷新云端";
        readonly en: "Refresh from cloud";
    };
    readonly "cloud.connect": {
        readonly zh: "连接 OneDrive";
        readonly en: "Connect OneDrive";
    };
    readonly "cloud.disconnect": {
        readonly zh: "断开连接";
        readonly en: "Disconnect";
    };
    readonly "folder.newTitle": {
        readonly zh: "新建文件夹";
        readonly en: "New folder";
    };
    readonly "folder.newHint": {
        readonly zh: "文件夹只有一层，用来分小说 / 系列。稿仍按日期命名。";
        readonly en: "Folders are one level deep — one per novel or series. Drafts keep their date names.";
    };
    readonly "folder.namePh": {
        readonly zh: "文件夹名";
        readonly en: "Folder name";
    };
    readonly "folder.badName": {
        readonly zh: "文件夹名不能为空";
        readonly en: "Folder name cannot be empty";
    };
    readonly "folder.created": {
        readonly zh: "已建文件夹「{name}」";
        readonly en: "Folder \"{name}\" created";
    };
    readonly "folder.createFailed": {
        readonly zh: "建文件夹失败：{e}";
        readonly en: "Could not create folder: {e}";
    };
    readonly "folder.delete": {
        readonly zh: "删除空文件夹";
        readonly en: "Delete empty folder";
    };
    readonly "folder.deleting": {
        readonly zh: "正在删除文件夹…";
        readonly en: "Deleting folder…";
    };
    readonly "folder.deleteTitle": {
        readonly zh: "删除文件夹「{name}」？";
        readonly en: "Delete folder \"{name}\"?";
    };
    readonly "folder.deleteMsg": {
        readonly zh: "只能删空文件夹；里面还有稿（含云端）会被拒绝，不会碰任何稿。";
        readonly en: "Only empty folders can be deleted; if drafts remain (including in the cloud) it is refused and nothing is touched.";
    };
    readonly "folder.deleted": {
        readonly zh: "已删除文件夹「{name}」";
        readonly en: "Folder \"{name}\" deleted";
    };
    readonly "folder.deleteFailed": {
        readonly zh: "删不掉（可能不是空的，或云端无法确认）：{e}";
        readonly en: "Could not delete (not empty, or cloud could not confirm): {e}";
    };
    readonly "move.title": {
        readonly zh: "移到哪个文件夹？";
        readonly en: "Move to which folder?";
    };
    readonly "move.msg": {
        readonly zh: "「{name}」";
        readonly en: "\"{name}\"";
    };
    readonly "move.noTarget": {
        readonly zh: "还没有别的文件夹可以移过去";
        readonly en: "No other folder to move to yet";
    };
    readonly "st.moved": {
        readonly zh: "已移到「{dir}」";
        readonly en: "Moved to \"{dir}\"";
    };
    readonly "st.moveFailed": {
        readonly zh: "移动失败";
        readonly en: "Move failed";
    };
    readonly "ui.emptyTrash": {
        readonly zh: "清空回收站";
        readonly en: "Empty trash";
    };
    readonly "ui.settings": {
        readonly zh: "设置";
        readonly en: "Settings";
    };
    readonly "ui.trash": {
        readonly zh: "回收站";
        readonly en: "Trash";
    };
    readonly "ui.sec.account": {
        readonly zh: "账号";
        readonly en: "Account";
    };
    readonly "ui.sec.language": {
        readonly zh: "界面语言";
        readonly en: "Language";
    };
    readonly "ui.sec.reading": {
        readonly zh: "显示";
        readonly en: "Display";
    };
    readonly "ui.theme": {
        readonly zh: "配色";
        readonly en: "Colors";
    };
    readonly "ui.reading.charsLabel": {
        readonly zh: "行宽";
        readonly en: "Line width";
    };
    readonly "ui.theme.day": {
        readonly zh: "白天";
        readonly en: "Day";
    };
    readonly "ui.theme.night": {
        readonly zh: "夜间";
        readonly en: "Night";
    };
    readonly "ui.theme.auto": {
        readonly zh: "跟系统";
        readonly en: "System";
    };
    readonly "ui.reading.chars14": {
        readonly zh: "每行 14 字";
        readonly en: "14 per line";
    };
    readonly "ui.reading.chars20": {
        readonly zh: "每行 20 字";
        readonly en: "20 per line";
    };
    readonly "ui.reading.chars28": {
        readonly zh: "每行 28 字";
        readonly en: "28 per line";
    };
    readonly "ui.reading.font": {
        readonly zh: "字体";
        readonly en: "Font";
    };
    readonly "ui.reading.fontSans": {
        readonly zh: "黑体";
        readonly en: "Sans";
    };
    readonly "ui.reading.fontPinyin": {
        readonly zh: "拼音";
        readonly en: "Pinyin";
    };
    readonly "ui.reading.fontPixel": {
        readonly zh: "像素 1602";
        readonly en: "Pixel 1602";
    };
    readonly "ui.reading.fontPixel3w": {
        readonly zh: "像素 12864";
        readonly en: "Pixel 12864";
    };
    readonly "ui.reading.fontHint": {
        readonly zh: "字体也跟书走；导出默认用同一款（导出面板里可以另选）。拼音 12 MB、像素 0.1 MB，选了才取。像素字体是 TinyChinese 内测版，还没画完，缺的字显示成方框。1602 = 一格一个字的字符屏（西文 5 宽）；12864 = 整面点阵屏（西文 3 宽，占半个汉字多一点）。";
        readonly en: "The font follows the book too; exports use the same one by default (pick another in the export panel). Pinyin is 12 MB and Pixel 0.1 MB, fetched only when chosen. The pixel font is a TinyChinese preview and is not finished; missing characters show as boxes. 1602 = a character display, one cell per character (Latin 5 wide); 12864 = a full dot-matrix display (Latin 3 wide, a bit over half a Chinese character).";
    };
    readonly "ui.reading.lcd": {
        readonly zh: "像素字体用液晶屏显示";
        readonly en: "Show the pixel font on an LCD screen";
    };
    readonly "lcd.fallbackChar": {
        readonly zh: "这一页有像素字体排不了的字符「{char}」，先按普通方式显示。";
        readonly en: "This page has a character the pixel grid cannot place (\"{char}\"); showing it the ordinary way for now.";
    };
    readonly "lcd.fallbackRows": {
        readonly zh: "像素排版和文本框排出来的行数对不上，这一页先按普通方式显示。";
        readonly en: "The pixel grid and the text box disagree on the line count; showing this page the ordinary way for now.";
    };
    readonly "ui.reading.advLines": {
        readonly zh: "逐段的框几行高";
        readonly en: "Paragraph box height";
    };
    readonly "ui.reading.advLines2": {
        readonly zh: "2 行";
        readonly en: "2 lines";
    };
    readonly "ui.reading.advLines3": {
        readonly zh: "3 行";
        readonly en: "3 lines";
    };
    readonly "ui.reading.advLines4": {
        readonly zh: "4 行";
        readonly en: "4 lines";
    };
    readonly "ui.reading.advLines5": {
        readonly zh: "5 行";
        readonly en: "5 lines";
    };
    readonly "ui.reading.advLinesHint": {
        readonly zh: "逐段（☰ 侧栏「逐段」，Alt+T）一次只露一段；框有几行高，写长了在框里滚。和行宽一样跟书走。";
        readonly en: "Paragraph mode (☰ sidebar, Alt+T) shows one paragraph at a time; this is how many lines tall its box is. Longer paragraphs scroll inside. Saved with the book, like the line width.";
    };
    readonly "ui.reading.advSplit": {
        readonly zh: "逐段怎么分段";
        readonly en: "What makes a paragraph";
    };
    readonly "ui.reading.advSplitLine": {
        readonly zh: "一个换行就分段";
        readonly en: "Every line break";
    };
    readonly "ui.reading.advSplitBlank": {
        readonly zh: "空一行才分段";
        readonly en: "A blank line";
    };
    readonly "ui.reading.advSplitHint": {
        readonly zh: "一个换行就分段（默认）：回车 = 下一段；整页里的空行在逐段里跳过，连按两下回车 = 加一个空行。空一行才分段：回车 = 段内换行，连按两下回车 = 下一段。跟账号走。";
        readonly en: "Every line break (default): Enter starts the next paragraph; blank lines stay in the page but are skipped here, and pressing Enter twice adds one. A blank line: Enter breaks the line inside the paragraph, pressing Enter twice starts the next. Saved with your account.";
    };
    readonly "ui.sec.adv": {
        readonly zh: "逐段";
        readonly en: "Paragraph mode";
    };
    readonly "ui.adv.context": {
        readonly zh: "框上方淡淡显示前文";
        readonly en: "Show the preceding text faintly above the box";
    };
    readonly "ui.reading.hideDate": {
        readonly zh: "侧栏和目录里收起页名开头的日期";
        readonly en: "Hide the date at the front of page names in the sidebar and contents";
    };
    readonly "ui.reading.hideDateHint": {
        readonly zh: "页名「20260102 夏祭」在侧栏和子节目录里显示成「夏祭」，日期在右边那一格。只是显示，页名和文件不变。跟账号走。";
        readonly en: "A page named “20260102 Festival” shows as “Festival” in the sidebar and contents, with the date on the right. Display only; the name and the file are unchanged. Follows your account.";
    };
    readonly "ui.adv.speaker": {
        readonly zh: "认出说话人和动作：名字显示在框的左上角（像 galgame 的名字栏），整行动作的字变灰";
        readonly en: "Recognise speakers and actions: the name shows at the box's top-left (like a visual novel's name box); whole-line actions turn grey";
    };
    readonly "ui.adv.speakerRules": {
        readonly zh: "识别规则";
        readonly en: "Rules";
    };
    readonly "ui.adv.rule.colon": {
        readonly zh: "小月：明天再去拿吧。（剧本）";
        readonly en: "Tsuki：Let's get it tomorrow. (script)";
    };
    readonly "ui.adv.rule.bracket": {
        readonly zh: "【小月】明天再去拿吧。（汉化稿 / 文字游戏）";
        readonly en: "【Tsuki】… (fan translations / text games)";
    };
    readonly "ui.adv.rule.jaQuote": {
        readonly zh: "小月「明日取りに行こう」（日式 ADV）";
        readonly en: "Tsuki「…」 (Japanese ADV)";
    };
    readonly "ui.adv.rule.enColon": {
        readonly zh: "TSUKI: Let's go.（英文剧本）";
        readonly en: "TSUKI: Let's go. (English script)";
    };
    readonly "ui.adv.rule.paren": {
        readonly zh: "（小月推开门。）整行括号 = 动作，字变灰";
        readonly en: "(She opens the door.) — a whole line in brackets is an action, shown grey";
    };
    readonly "ui.adv.rule.star": {
        readonly zh: "*推开门* 星号 = 动作（网聊 / 跑团写法）";
        readonly en: "*opens the door* — asterisks are an action (chat / role-play style)";
    };
    readonly "ui.adv.rule.square": {
        readonly zh: "[She opens the door.] 方括号 = 动作（英文舞台剧）";
        readonly en: "[She opens the door.] — square brackets are an action (stage plays)";
    };
    readonly "ui.adv.speakerHint": {
        readonly zh: "只认行首的写法；“你好，”我说，“……” 这种说话人夹在引号中间的不认。正文一个字都不改。跟账号走。";
        readonly en: "Only the start of a line counts; a speaker between quotes (“Hi,” I said, “…”) isn't read. The text itself is never changed. Saved with your account.";
    };
    readonly "ui.reading.fontScale": {
        readonly zh: "字号（本机）";
        readonly en: "Text size (this device)";
    };
    readonly "ui.reading.fontScale.s": {
        readonly zh: "小";
        readonly en: "Small";
    };
    readonly "ui.reading.fontScale.m": {
        readonly zh: "标准";
        readonly en: "Standard";
    };
    readonly "ui.reading.fontScale.l": {
        readonly zh: "大";
        readonly en: "Large";
    };
    readonly "ui.reading.fontScale.xl": {
        readonly zh: "特大";
        readonly en: "Extra large";
    };
    readonly "ui.reading.fontScale.xxl": {
        readonly zh: "超大";
        readonly en: "Huge";
    };
    readonly "ui.reading.paper": {
        readonly zh: "稿纸";
        readonly en: "Paper";
    };
    readonly "ui.reading.paperNone": {
        readonly zh: "无";
        readonly en: "Blank";
    };
    readonly "ui.reading.paperLines": {
        readonly zh: "横线";
        readonly en: "Lines";
    };
    readonly "ui.reading.paperDots": {
        readonly zh: "点阵";
        readonly en: "Dots";
    };
    readonly "ui.reading.paperSquares": {
        readonly zh: "方格";
        readonly en: "Grid";
    };
    readonly "ui.reading.rowAlign": {
        readonly zh: "排好版的 Markdown 上下对行";
        readonly en: "Keep formatted Markdown on the lines";
    };
    readonly "ui.reading.rowAlignHint": {
        readonly zh: "Markdown 页排好版的时候（所见即所得），标题、公式、表格、图都占整数行，字始终落在稿纸的线上。关掉 = 各按自己的高度排，更紧一点，画着线时线会从字中间过去。跟账号走。";
        readonly en: "When a Markdown page is shown formatted (in live preview), headings, formulas, tables and pictures take whole rows, so the text always sits on the paper’s lines. Off: everything keeps its own height and the page is a little tighter; if the paper has lines, they will cut through the text. Follows your account.";
    };
    readonly "ui.reading.wordCount": {
        readonly zh: "字数统计";
        readonly en: "Word count";
    };
    readonly "foot.wordCount": {
        readonly zh: "{cjk} 字 {en} 词";
        readonly en: "{cjk} chars · {en} words";
    };
    readonly "edge.fromImage": {
        readonly zh: "从图片…";
        readonly en: "From image…";
    };
    readonly "edge.backlinks": {
        readonly zh: "谁指向这里";
        readonly en: "Linked from";
    };
    readonly "edge.cutIncoming": {
        readonly zh: "断开";
        readonly en: "Unlink from here";
    };
    readonly "edge.cutDone": {
        readonly zh: "已断开「{name}」指向这页的边";
        readonly en: "Unlinked “{name}” from this page";
    };
    readonly "md.mathError": {
        readonly zh: "公式有错：{e}";
        readonly en: "Formula error: {e}";
    };
    readonly "md.imageMissing": {
        readonly zh: "书里没有这张图：{src}";
        readonly en: "Not in this book: {src}";
    };
    readonly "md.imageSuggest": {
        readonly zh: "书里没有这张图：{src}。有一张同名的，在这一页里要写成 {right}";
        readonly en: "Not in this book: {src}. There is one with the same name; from this page write {right}";
    };
    readonly "md.imageNotPicture": {
        readonly zh: "这一页不是图片：{src}";
        readonly en: "This page is not an image: {src}";
    };
    readonly "md.imageExternal": {
        readonly zh: "外站的图，不自动取";
        readonly en: "Image on another site, not fetched";
    };
    readonly "md.imageBroken": {
        readonly zh: "这张图打不开：{src}";
        readonly en: "Cannot open this image: {src}";
    };
    readonly "md.imageDraft": {
        readonly zh: "单篇稿没有放图的地方，这张图显示不了：{src}";
        readonly en: "A single draft has nowhere to keep images: {src}";
    };
    readonly "md.wysiwyg": {
        readonly zh: "所见即所得";
        readonly en: "Live preview";
    };
    readonly "md.editAria": {
        readonly zh: "正文（所见即所得）";
        readonly en: "Text (live preview)";
    };
    readonly "md.wysiwygNoPixel": {
        readonly zh: "像素字体照原文显示。换成别的字体才有所见即所得";
        readonly en: "Pixel fonts show the source. Switch to another font for live preview";
    };
    readonly "md.wysiwygNoAdv": {
        readonly zh: "逐段里照原文写。回到整页才有所见即所得";
        readonly en: "Paragraph mode shows the source. Go back to the full page for live preview";
    };
    readonly "md.viewFailed": {
        readonly zh: "Markdown 的排版没取到，先照原文显示";
        readonly en: "Could not load the Markdown view; showing the source";
    };
    readonly "md.previewAria": {
        readonly zh: "公式预览";
        readonly en: "Formula preview";
    };
    readonly "md.previewFailed": {
        readonly zh: "公式的排版没取到，这次先不显示公式预览";
        readonly en: "Could not load the formula renderer; no formula preview for now";
    };
    readonly "md.mathFailed": {
        readonly zh: "公式的排版没取到，公式先照原文显示";
        readonly en: "Could not load the formula renderer; showing formulas as source";
    };
    readonly "img.pickTitle": {
        readonly zh: "加图片页";
        readonly en: "Add image pages";
    };
    readonly "img.pickHint": {
        readonly zh: "长边超过 2048 会缩小并转成 JPEG；小图只剥掉隐私 metadata；动图 GIF 原样进来。";
        readonly en: "Long edge over 2048 is downscaled to JPEG; small images only lose their privacy metadata; animated GIFs pass through as-is.";
    };
    readonly "img.hd": {
        readonly zh: "保留高清（上限 4096）";
        readonly en: "Keep high-res (up to 4096)";
    };
    readonly "img.pick": {
        readonly zh: "选择图片…";
        readonly en: "Choose images…";
    };
    readonly "img.fatGifTitle": {
        readonly zh: "这张动图有点胖";
        readonly en: "Big animated GIF";
    };
    readonly "img.fatGifMsg": {
        readonly zh: "「{name}」有 {size}，书会跟着变胖，推云也慢。仍要加进来？";
        readonly en: "“{name}” is {size}; the book gets heavier and cloud sync slower. Add it anyway?";
    };
    readonly "img.fatGifOk": {
        readonly zh: "仍要加";
        readonly en: "Add anyway";
    };
    readonly "img.notImage": {
        readonly zh: "「{name}」不是图片（jpg / png / webp / gif）";
        readonly en: "“{name}” is not an image (jpg / png / webp / gif)";
    };
    readonly "img.addedSibling": {
        readonly zh: "已加入 {n} 张图片，放在「{name}」之后";
        readonly en: "Added {n} image(s) after “{name}”";
    };
    readonly "img.addedChild": {
        readonly zh: "已加入 {n} 张图片，作为「{name}」的子节";
        readonly en: "Added {n} image(s) as children of “{name}”";
    };
    readonly "img.addedLinked": {
        readonly zh: "已加入 {n} 张图片，从「{name}」链出";
        readonly en: "Added {n} image(s), linked from “{name}”";
    };
    readonly "img.compressedSuffix": {
        readonly zh: "（已压缩 {from} → {to}）";
        readonly en: " (compressed {from} → {to})";
    };
    readonly "img.txtAdded": {
        readonly zh: "已加入「{name}」";
        readonly en: "Added “{name}”";
    };
    readonly "img.dropDraft": {
        readonly zh: "已新建稿「{name}」";
        readonly en: "New draft “{name}”";
    };
    readonly "img.setCover": {
        readonly zh: "设为封面";
        readonly en: "Set as cover";
    };
    readonly "img.setAdvBackdrop": {
        readonly zh: "设为逐段背景";
        readonly en: "Use as paragraph-mode backdrop";
    };
    readonly "img.unsetAdvBackdrop": {
        readonly zh: "不再当逐段背景";
        readonly en: "Stop using as backdrop";
    };
    readonly "img.advBackdropOn": {
        readonly zh: "逐段的背景换成这张了";
        readonly en: "This image is now the paragraph-mode backdrop";
    };
    readonly "img.advBackdropOff": {
        readonly zh: "逐段不再有背景";
        readonly en: "Paragraph mode has no backdrop now";
    };
    readonly "img.coverSet": {
        readonly zh: "已设为封面";
        readonly en: "Cover set";
    };
    readonly "img.replace": {
        readonly zh: "替换图片…";
        readonly en: "Replace image…";
    };
    readonly "img.replaced": {
        readonly zh: "已替换";
        readonly en: "Replaced";
    };
    readonly "img.replacedCover": {
        readonly zh: "已替换，封面跟着换了";
        readonly en: "Replaced; cover updated too";
    };
    readonly "img.dropTxtMode": {
        readonly zh: "图片要放进书里：先把这篇变成书";
        readonly en: "Images live in books: turn this draft into a book first";
    };
    readonly "img.making": {
        readonly zh: "处理图片…";
        readonly en: "Processing image…";
    };
    readonly "img.meta": {
        readonly zh: "{name} · {w}×{h} · {size}";
        readonly en: "{name} · {w}×{h} · {size}";
    };
    readonly "img.failed": {
        readonly zh: "图片处理失败：{e}";
        readonly en: "Image failed: {e}";
    };
    readonly "galx.tileActive": {
        readonly zh: "打开中";
        readonly en: "Open";
    };
    readonly "ui.reading.hintBook": {
        readonly zh: "这本书的行宽（跟书走；导出长图 / PDF 默认也用它，导出面板里可以另选）。只管一行最多放几个字，行距跟着走；字多大只看「字号」。";
        readonly en: "This book’s line width (saved with the book; exports use it by default — the export sheet can pick another). Only the most characters a line may hold; line spacing follows; text size comes from “Text size” alone.";
    };
    readonly "ui.reading.hintBookDefault": {
        readonly zh: "这本书还没定行宽，先用默认；改一下就记进这本书（导出长图 / PDF 默认也用它，导出面板里可以另选）。";
        readonly en: "This book has no line width of its own yet — showing the default; change it and it’s saved with the book (exports use it by default — the export sheet can pick another).";
    };
    readonly "ui.reading.hint": {
        readonly zh: "默认行宽（新书和 txt 稿用；每本书可以自己改）。只管一行最多放几个字，行距跟着走；字多大只看「字号」，两者互不相干。屏幕放不下时一行少排几个字，不缩字。14 = 诗 / 小故事 / 自律篇幅，20 = 高考作文格，28 = 纸书。";
        readonly en: "Only the most characters a line may hold; line spacing follows. Text size comes from “Text size” alone — the two never affect each other. When the screen is too narrow, fewer characters per line, never smaller text. 14 = poems / vignettes / disciplined length, 20 = exam essay grid, 28 = paperback.";
    };
    readonly "ui.sec.voice": {
        readonly zh: "语音输入";
        readonly en: "Voice input";
    };
    readonly "ui.voice.localHint": {
        readonly zh: "识别在本机运行，声音不出设备；加密稿也能用。第一次用会先下载语音包（一次，离线可用）。按语音键说话，或点右下角话筒。";
        readonly en: "Recognition runs on this device; audio never leaves it, so it works on encrypted drafts too. The first use downloads a voice pack once (works offline after). Press the voice key to talk, or tap the mic.";
    };
    readonly "ui.voice.pttKey": {
        readonly zh: "语音（本机）";
        readonly en: "Voice (this device)";
    };
    readonly "ui.voice.pttKey.ctrl": {
        readonly zh: "左 Ctrl：按住说话";
        readonly en: "Left Ctrl: hold to talk";
    };
    readonly "ui.voice.pttKey.caps": {
        readonly zh: "CapsLock：按一下开始，再按一下停";
        readonly en: "CapsLock: press to start, press again to stop";
    };
    readonly "ui.voice.pttKey.none": {
        readonly zh: "禁用（这台设备不用语音，话筒也收起）";
        readonly en: "Off (no voice on this device; mic button hidden too)";
    };
    readonly "ui.voice.pttKeyHint": {
        readonly zh: "左 Ctrl 和 Ctrl+C 之类会撞车时换 CapsLock。CapsLock 会翻大小写锁，所以用它当语音键时实体键盘打的字母一律按小写进输入法。";
        readonly en: "Switch to CapsLock if Left Ctrl collides with Ctrl+C and friends. CapsLock toggles caps lock, so letters typed on a hardware keyboard are folded to lowercase for the IME while it is the voice key.";
    };
    readonly "ui.voice.model": {
        readonly zh: "识别模型";
        readonly en: "Model";
    };
    readonly "ui.voice.model.sensevoice": {
        readonly zh: "SenseVoice（推荐 · 228 MB · 带标点）";
        readonly en: "SenseVoice (recommended · 228 MB · punctuation)";
    };
    readonly "ui.voice.model.zh14m": {
        readonly zh: "极限小杯 zh-14M（30 MB · 流式 · 实验）";
        readonly en: "Tiny zh-14M (30 MB · streaming · experimental)";
    };
    readonly "ui.voice.download": {
        readonly zh: "下载语音包";
        readonly en: "Download voice pack";
    };
    readonly "ui.voice.import": {
        readonly zh: "从文件导入…";
        readonly en: "Import from file…";
    };
    readonly "ui.voice.delete": {
        readonly zh: "删除语音包";
        readonly en: "Delete voice pack";
    };
    readonly "ui.voice.source": {
        readonly zh: "模型源（可换镜像；字节到手都先校验）";
        readonly en: "Model source (any mirror; bytes are verified on arrival)";
    };
    readonly "ui.font.credit": {
        readonly zh: "正文字体：思源黑体（Noto Sans SC）© Adobe，SIL OFL 1.1。拼音字体：萌神手写体 © 萌神 PROJECT / LXGW，SIL OFL 1.1。像素字体：TinyChinese 内测版，汉字由作者自己画；没画的字借 k6x8（© 門真なむ，littlelimit.net，可自由使用、修改、再发布）。许可证全文随 app 附带（vendor/fonts/）。";
        readonly en: "Body font: Noto Sans SC (Source Han Sans) © Adobe, SIL OFL 1.1. Pinyin font: Mengshen-Handwritten © mengshen project / LXGW, SIL OFL 1.1. Pixel font: TinyChinese beta, Chinese glyphs drawn by the author; others borrowed from k6x8 (© Kadoma Namu, littlelimit.net, free to use, modify and redistribute). Full license texts ship with the app (vendor/fonts/).";
    };
    readonly "ui.sec.maintenance": {
        readonly zh: "维护";
        readonly en: "Maintenance";
    };
    readonly "ui.sec.developer": {
        readonly zh: "开发者";
        readonly en: "Developer";
    };
    readonly "ui.forceUpdate": {
        readonly zh: "强制更新（清缓存重启）";
        readonly en: "Force update (clear cache & restart)";
    };
    readonly "ui.diag": {
        readonly zh: "诊断日志";
        readonly en: "Diagnostics";
    };
    readonly "ui.sheetOk": {
        readonly zh: "确定";
        readonly en: "OK";
    };
    readonly "ui.sheetInput2Ph": {
        readonly zh: "再次输入以确认";
        readonly en: "Repeat to confirm";
    };
    readonly "st.loading": {
        readonly zh: "加载中…";
        readonly en: "Loading…";
    };
    readonly "st.unsynced": {
        readonly zh: "未同步";
        readonly en: "Not synced";
    };
    readonly "st.localDraft": {
        readonly zh: "本地草稿";
        readonly en: "Local draft";
    };
    readonly "st.syncing": {
        readonly zh: "正在同步…";
        readonly en: "Syncing…";
    };
    readonly "st.saveFailed": {
        readonly zh: "保存失败：{e}";
        readonly en: "Save failed: {e}";
    };
    readonly "st.syncFailed": {
        readonly zh: "同步失败：{e}";
        readonly en: "Sync failed: {e}";
    };
    readonly "st.renameFailed": {
        readonly zh: "改名失败（名字被占用？）";
        readonly en: "Rename failed (name taken?)";
    };
    readonly "st.renamed": {
        readonly zh: "已改名：{name}";
        readonly en: "Renamed: {name}";
    };
    readonly "fn.retryHint": {
        readonly zh: "改名没成功，再试一次或取消。";
        readonly en: "Rename failed — try again or cancel.";
    };
    readonly "st.wrongPasswordOrLocked": {
        readonly zh: "密码不对，无法解密这篇";
        readonly en: "Wrong password — cannot decrypt this draft";
    };
    readonly "st.unavailable": {
        readonly zh: "本地没有缓存，云端也连不上";
        readonly en: "Not cached locally and cloud unreachable";
    };
    readonly "st.loadedCloudLatest": {
        readonly zh: "已加载云端最新 {time}";
        readonly en: "Loaded latest from cloud {time}";
    };
    readonly "st.reloadRetrying": {
        readonly zh: "没能重新载入这一篇，先只读，过几秒自动再试一次";
        readonly en: "Couldn't reload this one. It's read-only for now; trying again in a few seconds";
    };
    readonly "st.reloadFailed": {
        readonly zh: "还是没能重新载入，这一篇先只读；在书库里重新点开它就好";
        readonly en: "Still couldn't reload it, so it stays read-only. Reopen it from the library";
    };
    readonly "st.cloudGone": {
        readonly zh: "此文件在云端已不存在";
        readonly en: "This file no longer exists in the cloud";
    };
    readonly "st.replacingFromCloud": {
        readonly zh: "云端有新版本，正在载入…";
        readonly en: "Loading the newer version from the cloud…";
    };
    readonly "rescue.title": {
        readonly zh: "{name} 冲突留底";
        readonly en: "{name} (conflict copy)";
    };
    readonly "rescue.saved": {
        readonly zh: "上传途中打的字已另存为「{name}」";
        readonly en: "What you typed during the upload was saved as “{name}”";
    };
    readonly "rescue.failed": {
        readonly zh: "上传途中打的字没能留底：{e}";
        readonly en: "Could not keep what you typed during the upload: {e}";
    };
    readonly "rescue.keptAside": {
        readonly zh: "换稿前有没存上的字，已另存为「{name}」";
        readonly en: "Text that hadn't been saved was kept as “{name}” before switching";
    };
    readonly "rescue.keepFailed": {
        readonly zh: "还有没存上的字，也没能另存，先留在这一篇上：{e}";
        readonly en: "Some text couldn't be saved or kept aside, so you're staying on this one: {e}";
    };
    readonly "leave.cannotKeepTitle": {
        readonly zh: "这一篇还有字没存上";
        readonly en: "Some text here isn't saved";
    };
    readonly "leave.cannotKeepMsg": {
        readonly zh: "「{name}」里有字存不进去，另存一份也没成（{e}）。\n可以先留着它，等解决了再走；也可以把屏上的全文导出成一个 txt 文件再走；或者丢掉没存上的字，这一篇停在上一次存上的样子。";
        readonly en: "Some text in “{name}” couldn't be saved, and keeping a copy failed too ({e}).\nYou can stay on it until that's sorted out, export the full text on screen as a .txt file and then leave, or discard the unsaved text — this one stays as it was last saved.";
    };
    readonly "leave.stay": {
        readonly zh: "先留着它";
        readonly en: "Stay on it";
    };
    readonly "leave.exportThenGo": {
        readonly zh: "导出成 txt 再走";
        readonly en: "Export as .txt, then leave";
    };
    readonly "leave.discardThenGo": {
        readonly zh: "丢掉没存上的字，走";
        readonly en: "Discard the unsaved text and leave";
    };
    readonly "leave.exportTitle": {
        readonly zh: "导出没存上的这一篇";
        readonly en: "Export the unsaved text";
    };
    readonly "leave.exportMsg": {
        readonly zh: "「{name}」屏上的全文，{n} 个字符。交出去之后就离开这一篇。";
        readonly en: "The full text of “{name}” as it is on screen ({n} characters). Once it's handed over, you'll leave this one.";
    };
    readonly "st.pushedAll": {
        readonly zh: "已补传 {n} 个文件";
        readonly en: "Caught up: {n} file(s) uploaded";
    };
    readonly "pushAll.askOnly": {
        readonly zh: "有 {n} 份只在这台设备，现在传上去？";
        readonly en: "{n} item(s) are only on this device. Upload them now?";
    };
    readonly "pushAll.askAlso": {
        readonly zh: "另外 {m} 份传过、后来改了还没传的，会一起续传。";
        readonly en: "{m} other item(s) that were uploaded before and changed since will be uploaded along with them.";
    };
    readonly "pushAll.askNote": {
        readonly zh: "传上去之后别的设备也看得到。网盘上要是已经有同名的，不会被盖掉，会留在书库「要处理的」里让你选。";
        readonly en: "Once uploaded, your other devices can see them. If OneDrive already has an item with the same name, it is not overwritten; it stays under \"Needs attention\" in the library for you to decide.";
    };
    readonly "pushAll.now": {
        readonly zh: "现在传";
        readonly en: "Upload now";
    };
    readonly "pushAll.later": {
        readonly zh: "稍后";
        readonly en: "Later";
    };
    readonly "pushAll.inList": {
        readonly zh: "{n} 份没传的在书库「要处理的」里";
        readonly en: "{n} item(s) not uploaded are under \"Needs attention\" in the library";
    };
    readonly "pushAll.allDone": {
        readonly zh: "{n} 份都传上去了";
        readonly en: "All {n} uploaded";
    };
    readonly "pushAll.retryLater": {
        readonly zh: "还有 {n} 份没传上去，网通了会再传";
        readonly en: "{n} item(s) not uploaded yet; they will be retried when the network is back";
    };
    readonly "pushAll.partialTitle": {
        readonly zh: "还有 {n} 份没传成";
        readonly en: "{n} item(s) were not uploaded";
    };
    readonly "pushAll.partialMsg": {
        readonly zh: "传上去 {pushed} 份。没传成的{names}：别的设备改过的、网盘上有同名的，要你在书库里逐篇「处理…」选用哪边；网络问题的之后会再试。";
        readonly en: "{pushed} uploaded. The rest{names}: ones changed on another device or with a same-name item on OneDrive need you to pick a side with \"Resolve…\" in the library; network problems will be retried.";
    };
    readonly "pushAll.partialNames": {
        readonly zh: "（{names}）";
        readonly en: " ({names})";
    };
    readonly "pushAll.ok": {
        readonly zh: "去处理";
        readonly en: "Resolve them";
    };
    readonly "st.pushAllFailed": {
        readonly zh: "{n} 个文件没传上去（加密未解锁 / 冲突 / 网络），详见诊断日志";
        readonly en: "{n} file(s) still not uploaded (locked / conflict / network); see diagnostics";
    };
    readonly "st.pendingEncrypted": {
        readonly zh: "新稿将以加密保存";
        readonly en: "This new draft will be saved encrypted";
    };
    readonly "st.pendingPlain": {
        readonly zh: "新稿将以明文保存";
        readonly en: "This new draft will be saved in plaintext";
    };
    readonly "st.encryptPendingHint": {
        readonly zh: "加密还没成功，这些字还没存——下一次改动时会再试";
        readonly en: "Encryption has not succeeded yet, so this is not saved — it will retry on your next change";
    };
    readonly "st.encryptedKeepName": {
        readonly zh: "已加密 {time}；文件名「{name}」不变（OneDrive 上可见，想藏点顶栏改名）";
        readonly en: "Encrypted {time}; file name “{name}” unchanged (visible on OneDrive — rename from the top bar to hide it)";
    };
    readonly "st.renameOldKept": {
        readonly zh: "已按新文件名另存；旧名那份云端还在（列表里会有两份）";
        readonly en: "Saved under the new file name; the old copy is still in the cloud (you will see both)";
    };
    readonly "st.renameOldKeptByUser": {
        readonly zh: "已按新文件名另存；照你的意思，旧名那份云端留着（列表里会有两份）";
        readonly en: "Saved under the new file name; as you chose, the old copy stays in the cloud (you will see both in the list)";
    };
    readonly "st.renameCancelled": {
        readonly zh: "这次没动，文件名还是原来的";
        readonly en: "Nothing changed; the file name stays as it was";
    };
    readonly "st.renameCloudDeferred": {
        readonly zh: "文件名已改（云端待推）";
        readonly en: "File name changed (cloud pending)";
    };
    readonly "st.encryptFailed": {
        readonly zh: "加密失败：{e}";
        readonly en: "Encrypt failed: {e}";
    };
    readonly "st.decrypted": {
        readonly zh: "已解密 {time}（{status}）";
        readonly en: "Decrypted {time} ({status})";
    };
    readonly "st.decryptFailed": {
        readonly zh: "解密失败：{e}";
        readonly en: "Decrypt failed: {e}";
    };
    readonly "st.cancelled": {
        readonly zh: "已取消";
        readonly en: "Cancelled";
    };
    readonly "st.movedToTrash": {
        readonly zh: "已移到回收站：{name}";
        readonly en: "Moved to trash: {name}";
    };
    readonly "st.cloudCopyStillThere": {
        readonly zh: "（云端那份稍后随队列删）";
        readonly en: " (cloud copy queued)";
    };
    readonly "st.trashFailed": {
        readonly zh: "移到回收站失败：{e}";
        readonly en: "Trash failed: {e}";
    };
    readonly "st.restored": {
        readonly zh: "已恢复：{name}";
        readonly en: "Restored: {name}";
    };
    readonly "st.restoredRenamed": {
        readonly zh: "已恢复（改名为 {name}）";
        readonly en: "Restored (renamed to {name})";
    };
    readonly "st.restoreFailed": {
        readonly zh: "恢复失败：{e}";
        readonly en: "Restore failed: {e}";
    };
    readonly "st.purged": {
        readonly zh: "已永久删除：{name}";
        readonly en: "Permanently deleted: {name}";
    };
    readonly "st.purgeFailed": {
        readonly zh: "删除失败：{e}";
        readonly en: "Delete failed: {e}";
    };
    readonly "st.trashEmptied": {
        readonly zh: "回收站已清空（{n} 项）";
        readonly en: "Trash emptied ({n} items)";
    };
    readonly "st.reloading": {
        readonly zh: "刷新中…";
        readonly en: "Reloading…";
    };
    readonly "st.online": {
        readonly zh: "已联网，正在同步…";
        readonly en: "Back online, syncing…";
    };
    readonly "st.syncPushing": {
        readonly zh: "正在上传…";
        readonly en: "Uploading…";
    };
    readonly "st.fileRenaming": {
        readonly zh: "正在改名…";
        readonly en: "Renaming…";
    };
    readonly "st.filePulling": {
        readonly zh: "正在拉取云端版本…";
        readonly en: "Pulling cloud version…";
    };
    readonly "st.fileUploading": {
        readonly zh: "正在上传…";
        readonly en: "Uploading…";
    };
    readonly "st.cloudChecking": {
        readonly zh: "正在检查云端…";
        readonly en: "Checking cloud…";
    };
    readonly "st.fileDeleting": {
        readonly zh: "正在移到回收站…";
        readonly en: "Moving to trash…";
    };
    readonly "st.trashRestoring": {
        readonly zh: "正在恢复…";
        readonly en: "Restoring…";
    };
    readonly "st.trashPurging": {
        readonly zh: "正在永久删除…";
        readonly en: "Deleting permanently…";
    };
    readonly "st.trashEmptyTrash": {
        readonly zh: "正在清空回收站…";
        readonly en: "Emptying trash…";
    };
    readonly "st.trashEmptyBackups": {
        readonly zh: "正在清空备份箱…";
        readonly en: "Emptying backups…";
    };
    readonly "st.fileEncrypting": {
        readonly zh: "正在加密…";
        readonly en: "Encrypting…";
    };
    readonly "st.fileDecrypting": {
        readonly zh: "正在解密…";
        readonly en: "Decrypting…";
    };
    readonly "st.fileRekeying": {
        readonly zh: "正在换钥匙重封…";
        readonly en: "Re-keying…";
    };
    readonly "st.fileReuploading": {
        readonly zh: "正在重新上传…";
        readonly en: "Re-uploading…";
    };
    readonly "st.folderCreating": {
        readonly zh: "正在建文件夹…";
        readonly en: "Creating folder…";
    };
    readonly "st.folderDeleting": {
        readonly zh: "正在删文件夹…";
        readonly en: "Deleting folder…";
    };
    readonly "cf.title": {
        readonly zh: "云端有新版本";
        readonly en: "Newer version in the cloud";
    };
    readonly "cf.bodyOpen": {
        readonly zh: "「{name}」在云端有更新的版本，本机也有未上传的修改。";
        readonly en: "“{name}” has a newer cloud version and unsent local edits.";
    };
    readonly "cf.bodyPush": {
        readonly zh: "「{name}」在你编辑期间被别的设备改过。保留哪一边？";
        readonly en: "“{name}” was changed by another device while you edited. Keep which side?";
    };
    readonly "cf.noteKeptSafe": {
        readonly zh: "被替换的版本会自动留底，不会丢失。";
        readonly en: "The replaced version is kept as a backup; nothing is lost.";
    };
    readonly "cf.contentFailingPush": {
        readonly zh: "这台设备刚才有文件内容没能从云端下载下来。选「云端覆盖本地」可能完不成；选「本地覆盖云端」会把别的设备写的换成这台的，被换掉的那份进备份箱。";
        readonly en: "This device couldn't download some file contents from the cloud just now. “Cloud wins” may not be able to finish; “Local wins” replaces what the other device wrote with this device's version, and the replaced copy goes to the backup box.";
    };
    readonly "cf.contentFailingOpen": {
        readonly zh: "这台设备刚才有文件内容没能从云端下载下来。选「云端覆盖本地」可能完不成。";
        readonly en: "This device couldn't download some file contents from the cloud just now. “Cloud wins” may not be able to finish.";
    };
    readonly "cf.openLocal": {
        readonly zh: "先打开本地";
        readonly en: "Open local for now";
    };
    readonly "cf.cloudWins": {
        readonly zh: "云端覆盖本地";
        readonly en: "Cloud wins";
    };
    readonly "cf.localWins": {
        readonly zh: "本地覆盖云端";
        readonly en: "Local wins";
    };
    readonly "cf.renameOldTitle": {
        readonly zh: "「{name}」云端那份和这台的对不上";
        readonly en: "The cloud copy of “{name}” doesn't match this device";
    };
    readonly "cf.renameOldDiverged": {
        readonly zh: "云端的「{old}」被别的设备改过、这台的改动还没传上去。新名字「{next}」会传上去；云端那份旧的要搬进回收站（能恢复），还是留着（两份都在）？取消 = 不改名，什么都不动。";
        readonly en: "“{old}” in the cloud was changed on another device, and this device's changes aren't uploaded yet. The new name “{next}” will be uploaded; move the old cloud copy to the trash (recoverable), or keep it (both stay)? Cancel = no rename, nothing changes.";
    };
    readonly "cf.renameOldUnknown": {
        readonly zh: "这台不知道自己这份是从云端哪一版改出来的。新名字「{next}」会传上去；云端那份旧的「{old}」要搬进回收站（能恢复），还是留着（两份都在）？取消 = 不改名，什么都不动。";
        readonly en: "This device doesn't know which cloud version its copy came from. The new name “{next}” will be uploaded; move the old cloud copy “{old}” to the trash (recoverable), or keep it (both stay)? Cancel = no rename, nothing changes.";
    };
    readonly "cf.renameOldTrash": {
        readonly zh: "搬走旧的（进回收站）";
        readonly en: "Move the old one to trash";
    };
    readonly "cf.renameOldKeep": {
        readonly zh: "留着旧的";
        readonly en: "Keep the old one";
    };
    readonly "ui.ime.clearDict": {
        readonly zh: "清空用户词库（明文）…";
        readonly en: "Clear learned words (plain)…";
    };
    readonly "ui.ime.clearDictHint": {
        readonly zh: "明文稿里学到的词：这台设备上的，和同步到网盘的那一份（没加密）。加密稿学到的在加密词库里，这里不动";
        readonly en: "Words learned in plain drafts: on this device and the copy synced to OneDrive (not encrypted). Words learned in encrypted drafts live in the encrypted word list and are not touched here";
    };
    readonly "ime.clearDictTitle": {
        readonly zh: "清空明文用户词库？";
        readonly en: "Clear plain learned words?";
    };
    readonly "ime.clearDictMsg": {
        readonly zh: "这台设备上学过的词和网盘里同步的那一份都会清掉，别的设备下次同步时也会清。以后重新学。\n\n旧版本在加密稿里打过的词可能已经学进去了，分不出是从哪篇学的，所以只能整个清。OneDrive 自己留的历史版本不归这里管。加密词库不动。";
        readonly en: "Words learned on this device and the copy synced to OneDrive will be cleared, and other devices will clear theirs on their next sync. It will learn again from scratch.\n\nWords typed in encrypted drafts on older versions may already be in there, and they can't be told apart, so it can only be cleared as a whole. Version history kept by OneDrive itself isn't touched. The encrypted word list is not touched.";
    };
    readonly "ime.clearDictOk": {
        readonly zh: "清空";
        readonly en: "Clear";
    };
    readonly "ime.clearDictDeferred": {
        readonly zh: "现在用的是系统输入法，内置输入法没加载：先清网盘里的那一份；这台设备上的那份，等下次打开内置输入法时跟着清。";
        readonly en: "You are using the system input method and the built-in one is not loaded: the OneDrive copy is cleared now; the copy on this device is cleared the next time the built-in input method loads.";
    };
    readonly "ime.clearDictDoneDeferred": {
        readonly zh: "网盘里的明文词库清空了；这台设备上的那份等打开内置输入法时跟着清";
        readonly en: "The plain word list on OneDrive is cleared; this device's copy follows when the built-in input method loads";
    };
    readonly "ime.clearDictDone": {
        readonly zh: "用户词库清空了";
        readonly en: "Learned words cleared";
    };
    readonly "ime.clearDictFailed": {
        readonly zh: "没清成：{e}";
        readonly en: "Could not clear: {e}";
    };
    readonly "ime.clearDictNotReady": {
        readonly zh: "输入法还没加载好，等一下再清";
        readonly en: "The input method is still loading";
    };
    readonly "ui.ime.clearEncDict": {
        readonly zh: "清空加密词库…";
        readonly en: "Clear words learned in encrypted drafts…";
    };
    readonly "ui.ime.clearEncDictHint": {
        readonly zh: "加密稿里学到的词（封好了同步，只在加密稿开着、解了锁时用）。要口令；明文用户词库不动";
        readonly en: "Words learned in encrypted drafts (synced sealed, used only while an encrypted draft is open and unlocked). Needs your password; the plain learned words are not touched";
    };
    readonly "ime.clearEncDictTitle": {
        readonly zh: "清空加密词库？";
        readonly en: "Clear words learned in encrypted drafts?";
    };
    readonly "ime.clearEncDictMsg": {
        readonly zh: "加密稿里学到的词都会清掉，别的设备下次打开加密稿时也会清。以后重新学。明文用户词库不动。";
        readonly en: "Everything learned in encrypted drafts will be cleared. Other devices follow the next time they open an encrypted draft. It will learn again from scratch. The plain learned words are not touched.";
    };
    readonly "ime.clearEncDictDone": {
        readonly zh: "加密词库清空了";
        readonly en: "Words learned in encrypted drafts cleared";
    };
    readonly "ime.clearEncDictEmpty": {
        readonly zh: "加密词库是空的";
        readonly en: "No words learned in encrypted drafts yet";
    };
    readonly "ime.encDictNewer": {
        readonly zh: "加密词库有一部分是更新版本的小黑屋写的：能用，有些信息这一版看不懂，存的时候原样带着";
        readonly en: "Some encrypted-draft words were saved by a newer version: they work, and whatever this version does not understand is kept as is";
    };
    readonly "cf.checkingCloud": {
        readonly zh: "正在检查云端…";
        readonly en: "Checking the cloud…";
    };
    readonly "gate.checking": {
        readonly zh: "正在核对网盘上的版本…";
        readonly en: "Checking the version on OneDrive…";
    };
    readonly "gate.skipOffline": {
        readonly zh: "先离线用";
        readonly en: "Use offline for now";
    };
    readonly "gate.title": {
        readonly zh: "网盘没连上";
        readonly en: "OneDrive isn't connected";
    };
    readonly "gate.reasonExpired": {
        readonly zh: "登录过期了";
        readonly en: "Your sign-in has expired";
    };
    readonly "gate.reasonOffline": {
        readonly zh: "现在没有网络";
        readonly en: "There's no network right now";
    };
    readonly "gate.reasonNoResponse": {
        readonly zh: "网盘没有回应";
        readonly en: "OneDrive isn't responding";
    };
    readonly "gate.titleContent": {
        readonly zh: "文件内容没下载下来";
        readonly en: "File contents didn't download";
    };
    readonly "gate.reasonContent": {
        readonly zh: "云端连得上，但文件内容刚才没下载下来。本地已保留。";
        readonly en: "OneDrive is reachable, but the file contents didn't download just now. Kept locally.";
    };
    readonly "gate.signIn": {
        readonly zh: "重新登录";
        readonly en: "Sign in again";
    };
    readonly "gate.offline": {
        readonly zh: "离线继续";
        readonly en: "Continue offline";
    };
    readonly "gate.bar": {
        readonly zh: "离线 · 还有 {n} 份没传上去";
        readonly en: "Offline · {n} not uploaded yet";
    };
    readonly "gate.barZero": {
        readonly zh: "离线";
        readonly en: "Offline";
    };
    readonly "gate.barSyncing": {
        readonly zh: "已连上网盘，正在补传…";
        readonly en: "Connected to OneDrive, catching up…";
    };
    readonly "gate.reconnect": {
        readonly zh: "重新连接";
        readonly en: "Reconnect";
    };
    readonly "cf.skipToOffline": {
        readonly zh: "跳过，先离线打开";
        readonly en: "Skip, open offline";
    };
    readonly "replay.progress": {
        readonly zh: "正在上传离线新稿 {done}/{total}…";
        readonly en: "Uploading offline drafts {done}/{total}…";
    };
    readonly "replay.done": {
        readonly zh: "离线新稿已上传 {done}/{total}";
        readonly en: "Offline drafts uploaded {done}/{total}";
    };
    readonly "replay.collision": {
        readonly zh: "「{name}」云端已有同名文件，本地这份未覆盖上去（请改个文件名再存）";
        readonly en: "“{name}” already exists in the cloud; the local copy was not uploaded (rename the file and save again)";
    };
    readonly "drawer.files": {
        readonly zh: "文件";
        readonly en: "Files";
    };
    readonly "drawer.trash": {
        readonly zh: "回收站";
        readonly en: "Trash";
    };
    readonly "drawer.settings": {
        readonly zh: "设置";
        readonly en: "Settings";
    };
    readonly "list.empty": {
        readonly zh: "这里还没有任何文件。";
        readonly en: "No files yet.";
    };
    readonly "list.loading": {
        readonly zh: "加载中…";
        readonly en: "Loading…";
    };
    readonly "list.toTrash": {
        readonly zh: "移到回收站";
        readonly en: "Move to trash";
    };
    readonly "sync.synced": {
        readonly zh: "已同步";
        readonly en: "Synced";
    };
    readonly "sync.unpushed": {
        readonly zh: "未上传";
        readonly en: "Not uploaded";
    };
    readonly "sync.cloudOnly": {
        readonly zh: "仅云端";
        readonly en: "Cloud only";
    };
    readonly "sync.localOnly": {
        readonly zh: "仅本机";
        readonly en: "Local only";
    };
    readonly "sync.newerOnCloud": {
        readonly zh: "云端有新版";
        readonly en: "Newer in cloud";
    };
    readonly "sync.conflict": {
        readonly zh: "冲突";
        readonly en: "Conflict";
    };
    readonly "sync.ghost": {
        readonly zh: "云端已删";
        readonly en: "Gone from cloud";
    };
    readonly "sync.pendingGone": {
        readonly zh: "云端似已删";
        readonly en: "Possibly gone";
    };
    readonly "sync.float": {
        readonly zh: "游离";
        readonly en: "Float";
    };
    readonly "trash.empty": {
        readonly zh: "回收站是空的。";
        readonly en: "Trash is empty.";
    };
    readonly "trash.sideBoth": {
        readonly zh: "本机 + 云端";
        readonly en: "Local + cloud";
    };
    readonly "trash.sideCloud": {
        readonly zh: "云端";
        readonly en: "Cloud";
    };
    readonly "trash.sideLocal": {
        readonly zh: "本机";
        readonly en: "Local";
    };
    readonly "trash.conflictLive": {
        readonly zh: "原名仍在云端";
        readonly en: "Original still live in cloud";
    };
    readonly "trash.restore": {
        readonly zh: "恢复";
        readonly en: "Restore";
    };
    readonly "trash.purge": {
        readonly zh: "永久删除";
        readonly en: "Delete permanently";
    };
    readonly "trash.purgeTitle": {
        readonly zh: "永久删除「{name}」？";
        readonly en: "Delete “{name}” permanently?";
    };
    readonly "trash.purgeMsg": {
        readonly zh: "此文件将永久删除，无法恢复。";
        readonly en: "This file will be deleted permanently and cannot be recovered.";
    };
    readonly "trash.emptyTitle": {
        readonly zh: "清空回收站？";
        readonly en: "Empty the trash?";
    };
    readonly "trash.emptyMsg": {
        readonly zh: "回收站里的全部文件将永久删除（本机与云端），无法恢复。";
        readonly en: "All files in the trash (local and cloud) will be deleted permanently.";
    };
    readonly "trash.emptyAction": {
        readonly zh: "清空";
        readonly en: "Empty";
    };
    readonly "busy.restoring": {
        readonly zh: "恢复「{name}」…";
        readonly en: "Restoring “{name}”…";
    };
    readonly "busy.purging": {
        readonly zh: "永久删除「{name}」…";
        readonly en: "Deleting “{name}”…";
    };
    readonly "busy.emptyingTrash": {
        readonly zh: "清空回收站…";
        readonly en: "Emptying trash…";
    };
    readonly "busy.encrypting": {
        readonly zh: "加密中…";
        readonly en: "Encrypting…";
    };
    readonly "busy.decrypting": {
        readonly zh: "解密中…";
        readonly en: "Decrypting…";
    };
    readonly "pw.unlockTitle": {
        readonly zh: "解锁加密";
        readonly en: "Unlock";
    };
    readonly "pw.unlockHint": {
        readonly zh: "输入密码以解锁加密稿。错了不会污染任何文件。";
        readonly en: "Enter the password to unlock encrypted drafts. A wrong password touches nothing.";
    };
    readonly "pw.setupTitle": {
        readonly zh: "设置加密密码";
        readonly en: "Set an encryption password";
    };
    readonly "pw.setupHint": {
        readonly zh: "这个密码用于本账号下所有加密稿。忘了就找不回——没有任何后门。";
        readonly en: "Used for every encrypted draft in this account. If you forget it, the drafts are gone — there is no backdoor.";
    };
    readonly "pw.wrong": {
        readonly zh: "密码错误";
        readonly en: "Wrong password";
    };
    readonly "pw.mismatch": {
        readonly zh: "两次输入不一致";
        readonly en: "The two entries differ";
    };
    readonly "pw.unlock": {
        readonly zh: "解锁";
        readonly en: "Unlock";
    };
    readonly "pw.set": {
        readonly zh: "设置";
        readonly en: "Set";
    };
    readonly "pw.setupNeedsNetwork": {
        readonly zh: "首次设置密码要先联网同步（避免盖掉别的设备已设的密码）";
        readonly en: "Setting the first password needs a sync first (so another device's password is not overwritten)";
    };
    readonly "fp.title": {
        readonly zh: "这篇稿的密码";
        readonly en: "This draft's password";
    };
    readonly "fp.hint": {
        readonly zh: "「{name}」用的不是当前密码。输入它自己的密码；错了不会碰任何文件。";
        readonly en: "\"{name}\" was not encrypted with the current password. Enter its own password; a wrong one touches nothing.";
    };
    readonly "st.otherPasswordHint": {
        readonly zh: "这篇用的不是当前密码";
        readonly en: "This draft uses a different password";
    };
    readonly "ui.key.otherPw": {
        readonly zh: "这篇用的不是当前密码（保存仍用它自己的密码）";
        readonly en: "This draft uses a different password (saves keep using its own)";
    };
    readonly "ui.key.rekey": {
        readonly zh: "换成当前密码";
        readonly en: "Re-key to current password";
    };
    readonly "busy.rekeying": {
        readonly zh: "正在换成当前密码…";
        readonly en: "Re-keying…";
    };
    readonly "st.rekeyed": {
        readonly zh: "已换成当前密码";
        readonly en: "Re-keyed to the current password";
    };
    readonly "st.rekeyFailed": {
        readonly zh: "换密码失败：{e}";
        readonly en: "Re-key failed: {e}";
    };
    readonly "ui.sec.password": {
        readonly zh: "加密密码";
        readonly en: "Encryption password";
    };
    readonly "ui.pw.hint": {
        readonly zh: "一个账号一个当前密码；每篇加密稿用它自己被封时的那把（改密码时可选择把已有稿一起换）。没有任何后门。";
        readonly en: "One current password per account; each encrypted draft keeps the password it was sealed with (you can migrate them when changing). There is no backdoor.";
    };
    readonly "ui.pw.change": {
        readonly zh: "更改密码…";
        readonly en: "Change password…";
    };
    readonly "ui.pw.lockNow": {
        readonly zh: "立即锁定";
        readonly en: "Lock now";
    };
    readonly "pw.status.none": {
        readonly zh: "还没设置密码——新建加密稿或点锁图标时设置";
        readonly en: "No password yet — set it when you create an encrypted draft or tap the lock";
    };
    readonly "pw.status.unlocked": {
        readonly zh: "已设置 · 当前已解锁（本机内存里，关页即忘）";
        readonly en: "Set · currently unlocked (in memory only, forgotten when the page closes)";
    };
    readonly "pw.status.locked": {
        readonly zh: "已设置 · 当前已锁定";
        readonly en: "Set · currently locked";
    };
    readonly "pw.status.remembered": {
        readonly zh: "已设置 · 已解锁 · 这台设备记着密码，{date} 自动忘记";
        readonly en: "Set · unlocked · this device remembers it until {date}";
    };
    readonly "pw.remember": {
        readonly zh: "在这台设备上记住 30 天（能解锁这台设备的人就能打开你的加密稿）";
        readonly en: "Remember on this device for 30 days (anyone who can unlock this device can open your encrypted drafts)";
    };
    readonly "pw.rememberedToast": {
        readonly zh: "这台设备会记住密码到 {date}（设置里能忘记）";
        readonly en: "This device remembers the password until {date} (forget it in Settings)";
    };
    readonly "pw.rememberFailed": {
        readonly zh: "没记住密码：{e}";
        readonly en: "Could not remember the password: {e}";
    };
    readonly "pw.rememberedStale": {
        readonly zh: "这台设备记着的密码对不上（别的设备改过？），已经忘掉；要用时再输一次";
        readonly en: "The password remembered on this device no longer matches (changed elsewhere?) and was forgotten; enter it again when needed";
    };
    readonly "pw.forgotDevice": {
        readonly zh: "这台设备不再记着密码（这次仍解锁，关页后要重输）";
        readonly en: "This device no longer remembers the password (still unlocked for now; enter it again next time)";
    };
    readonly "ui.pw.forgetDevice": {
        readonly zh: "忘记这台设备记着的密码";
        readonly en: "Forget it on this device";
    };
    readonly "ui.pw.reset": {
        readonly zh: "忘记密码，重置…";
        readonly en: "Forgot password — reset…";
    };
    readonly "cp.newTitle": {
        readonly zh: "新密码";
        readonly en: "New password";
    };
    readonly "cp.newHint": {
        readonly zh: "之后新建的加密稿用这个密码。已有的稿下一步决定。";
        readonly en: "New encrypted drafts will use this password. Existing drafts are decided next.";
    };
    readonly "cp.same": {
        readonly zh: "和当前密码一样，没改";
        readonly en: "Same as the current password — nothing changed";
    };
    readonly "cp.migrateTitle": {
        readonly zh: "已有的加密稿怎么办？";
        readonly en: "What about existing encrypted drafts?";
    };
    readonly "cp.migrateMsg": {
        readonly zh: "「同时换成新密码」会逐篇解开再用新密码重封（能碰到的都换；用别的密码封的、拿不到的仍保持原样，打开时会单独问）。「保留」= 每篇仍用它自己的密码。";
        readonly en: "\"Migrate\" re-encrypts each reachable draft with the new password (drafts with another password or unreachable ones stay as they are and prompt when opened). \"Keep\" leaves every draft on its own password.";
    };
    readonly "cp.migrate": {
        readonly zh: "同时换成新密码（推荐）";
        readonly en: "Migrate them too (recommended)";
    };
    readonly "cp.keep": {
        readonly zh: "保留各自的旧密码";
        readonly en: "Keep their own passwords";
    };
    readonly "busy.migrating": {
        readonly zh: "正在更换密码…";
        readonly en: "Changing password…";
    };
    readonly "cp.done": {
        readonly zh: "密码已更改：{n} 篇已换成新密码，{m} 篇仍用旧密码";
        readonly en: "Password changed: {n} draft(s) re-keyed, {m} still on an old password";
    };
    readonly "cp.doneKeep": {
        readonly zh: "密码已更改；已有的加密稿仍用各自旧密码";
        readonly en: "Password changed; existing drafts keep their own passwords";
    };
    readonly "rp.title": {
        readonly zh: "忘记密码，重置？";
        readonly en: "Forgot password — reset?";
    };
    readonly "rp.msg": {
        readonly zh: "重置后下次加密时设新密码。已有的加密稿仍是旧密码——只有想起旧密码才能打开，没有后门。";
        readonly en: "After reset you set a new password next time you encrypt. Existing encrypted drafts keep the old password — only remembering it opens them; there is no backdoor.";
    };
    readonly "rp.action": {
        readonly zh: "重置";
        readonly en: "Reset";
    };
    readonly "rp.done": {
        readonly zh: "已重置。下次加密时设置新密码";
        readonly en: "Reset. Set a new password next time you encrypt";
    };
    readonly "top.encryptDoc": {
        readonly zh: "加密这篇";
        readonly en: "Encrypt this draft";
    };
    readonly "top.decryptDoc": {
        readonly zh: "解密为明文";
        readonly en: "Decrypt to plaintext";
    };
    readonly "top.unlockDoc": {
        readonly zh: "解锁加密";
        readonly en: "Unlock";
    };
    readonly "top.readOnlyOn": {
        readonly zh: "只读保护";
        readonly en: "Read-only";
    };
    readonly "top.readOnlyOff": {
        readonly zh: "解除只读";
        readonly en: "Allow editing";
    };
    readonly "enc.decryptTitle": {
        readonly zh: "解密为明文？";
        readonly en: "Decrypt to plaintext?";
    };
    readonly "enc.decryptWarning": {
        readonly zh: "解密会把明文上传到 OneDrive——即使你之后再次加密，这一次的明文有可能已被云端扫描。";
        readonly en: "Decrypting uploads plaintext to OneDrive. Even if you re-encrypt later, this plaintext may already have been scanned.";
    };
    readonly "enc.decryptAction": {
        readonly zh: "解密";
        readonly en: "Decrypt";
    };
    readonly "enc.lockedNow": {
        readonly zh: "加密已锁定";
        readonly en: "Encryption locked";
    };
    readonly "enc.lockedNowForgot": {
        readonly zh: "加密已锁定，这台设备也不再记着密码";
        readonly en: "Encryption locked; this device no longer remembers the password";
    };
    readonly "ime.system": {
        readonly zh: "系统输入法";
        readonly en: "System IME";
    };
    readonly "ime.clickToToggle": {
        readonly zh: "点击切换中/英（Shift 同）";
        readonly en: "Click to toggle 中/EN (same as Shift)";
    };
    readonly "ime.schema.luna": {
        readonly zh: "全拼";
        readonly en: "Pinyin";
    };
    readonly "ime.schema.mspy": {
        readonly zh: "微软双拼";
        readonly en: "Microsoft double pinyin";
    };
    readonly "ime.schema.wubi": {
        readonly zh: "五笔 86";
        readonly en: "Wubi 86";
    };
    readonly "ime.schema.fluency": {
        readonly zh: "全拼 · 语句流（整句连打）";
        readonly en: "Pinyin · sentence flow";
    };
    readonly "ime.schema.ziranma": {
        readonly zh: "自然码双拼";
        readonly en: "Ziranma double pinyin";
    };
    readonly "ime.schema.flypy": {
        readonly zh: "小鹤双拼";
        readonly en: "Xiaohe double pinyin";
    };
    readonly "ime.schema.abc": {
        readonly zh: "智能 ABC 双拼";
        readonly en: "ABC double pinyin";
    };
    readonly "ime.schema.pyjj": {
        readonly zh: "拼音加加双拼";
        readonly en: "Pinyin Jiajia double pinyin";
    };
    readonly "ime.nameFallback": {
        readonly zh: "拼音（备用）";
        readonly en: "Pinyin (fallback)";
    };
    readonly "ime.schemaSwitched": {
        readonly zh: "已切换到「{name}」";
        readonly en: "Switched to {name}";
    };
    readonly "ime.fuzzyApplying": {
        readonly zh: "正在应用模糊音…";
        readonly en: "Applying fuzzy pinyin…";
    };
    readonly "ime.fuzzyApplied": {
        readonly zh: "模糊音已更新";
        readonly en: "Fuzzy pinyin updated";
    };
    readonly "ime.fuzzyFailed": {
        readonly zh: "模糊音没能生效：{e}";
        readonly en: "Fuzzy pinyin could not be applied: {e}";
    };
    readonly "ui.ime.fuzzy": {
        readonly zh: "模糊音";
        readonly en: "Fuzzy pinyin";
    };
    readonly "ui.ime.fuzzyHint": {
        readonly zh: "勾上的每一对互通：打其中一个也出另一个的字（zi 也出「知」）。默认全关；跟账号走，换设备也一样。只对全拼 / 双拼生效，五笔不受影响。";
        readonly en: "Each ticked pair works both ways: typing one also offers words spelled with the other (zi also gives 知). All off by default; follows your account across devices. Applies to pinyin and double-pinyin schemes, not Wubi.";
    };
    readonly "ui.sec.ime": {
        readonly zh: "输入法";
        readonly en: "Input method";
    };
    readonly "ui.ime.hint": {
        readonly zh: "内置输入法在本机运行（RIME），你敲的每个字不经过任何系统或云端输入法；会自动学习词汇并跨设备同步。";
        readonly en: "The built-in IME (RIME) runs on this device; nothing you type passes through a system or cloud IME. It learns vocabulary and syncs it across devices.";
    };
    readonly "ui.ime.schema": {
        readonly zh: "输入方案";
        readonly en: "Scheme";
    };
    readonly "ui.ime.script": {
        readonly zh: "字形";
        readonly en: "Script";
    };
    readonly "ui.ime.script.simp": {
        readonly zh: "简体（默认）";
        readonly en: "Simplified (default)";
    };
    readonly "ui.ime.script.trad": {
        readonly zh: "繁體";
        readonly en: "Traditional";
    };
    readonly "ui.ime.quotes": {
        readonly zh: "引号样式（打字与语音同用）";
        readonly en: "Quote style (typing and voice)";
    };
    readonly "ui.ime.quotes.curly": {
        readonly zh: "弯引号 “ ” ‘ ’（默认）";
        readonly en: "Curly “ ” ‘ ’ (default)";
    };
    readonly "ui.ime.quotes.corner": {
        readonly zh: "方引号 「 」『 』";
        readonly en: "Corner brackets 「 」『 』";
    };
    readonly "ui.ime.autoTidy": {
        readonly zh: "打字时自动规整标点（现在只管引号：跟上面的引号样式走）";
        readonly en: "Tidy punctuation as you type (for now just quotes, following the quote style above)";
    };
    readonly "ui.ime.face": {
        readonly zh: "内置键盘（本机）";
        readonly en: "Built-in keyboard (this device)";
    };
    readonly "ui.ime.face.new": {
        readonly zh: "新键盘（Markdown、公式）";
        readonly en: "New (Markdown, formulas)";
    };
    readonly "ui.ime.face.builtin": {
        readonly zh: "wxhw 原版";
        readonly en: "Original";
    };
    readonly "ui.ime.faceHint": {
        readonly zh: "新键盘：打中文和原版一样。在 Markdown 页里，软键盘的候选条空着时有半角的 - * > # `、「缩进」「退一级」「公式」「公式块」，记号点一下落一个字，中文状态不用切。所见即所得里，点公式就在排好的样子上改，下面换成公式键盘。纯文本页不多任何键。实体键盘按 Alt+= 插公式，Alt+Shift+= 插公式块。换来换去不改稿子。";
        readonly en: "New keyboard: Chinese typing is the same as the original. On Markdown pages, while the candidate bar is empty, it offers half-width - * > # ` plus Indent, Outdent, Formula and Block; each mark types one character, no need to switch out of Chinese. In the live view, tapping a formula edits it in place and the formula keys take over below. Plain text pages get no extra keys. On a hardware keyboard, Alt+= inserts a formula and Alt+Shift+= a block. Switching never changes your text.";
    };
    readonly "ui.ime.softKeyboard": {
        readonly zh: "内置软键盘（本机）";
        readonly en: "Built-in on-screen keyboard (this device)";
    };
    readonly "ui.ime.softKeyboard.auto": {
        readonly zh: "自动（触屏设备上露出；敲了实体键盘就让位）";
        readonly en: "Auto (shown on touch devices; steps aside for a hardware keyboard)";
    };
    readonly "ui.ime.softKeyboard.on": {
        readonly zh: "总是露出";
        readonly en: "Always shown";
    };
    readonly "ui.ime.softKeyboard.off": {
        readonly zh: "不用（只用实体键盘）";
        readonly en: "Off (hardware keyboard only)";
    };
    readonly "kb.space": {
        readonly zh: "空格";
        readonly en: "space";
    };
    readonly "kb.symbols": {
        readonly zh: "123";
        readonly en: "123";
    };
    readonly "kb.more": {
        readonly zh: "#+=";
        readonly en: "#+=";
    };
    readonly "kb.letters": {
        readonly zh: "ABC";
        readonly en: "ABC";
    };
    readonly "kb.enter": {
        readonly zh: "换行 / 确定";
        readonly en: "Return";
    };
    readonly "kb.confirm": {
        readonly zh: "确认";
        readonly en: "Confirm";
    };
    readonly "kb.shift": {
        readonly zh: "上档";
        readonly en: "Shift";
    };
    readonly "kb.hide": {
        readonly zh: "收起键盘";
        readonly en: "Hide keyboard";
    };
    readonly "kb.show": {
        readonly zh: "软键盘";
        readonly en: "On-screen keyboard";
    };
    readonly "kb.prevPage": {
        readonly zh: "上一页候选";
        readonly en: "Previous candidates";
    };
    readonly "kb.nextPage": {
        readonly zh: "更多候选";
        readonly en: "More candidates";
    };
    readonly "fk.name": {
        readonly zh: "公式键盘";
        readonly en: "Formula keyboard";
    };
    readonly "fk.faces": {
        readonly zh: "字母表";
        readonly en: "Alphabet";
    };
    readonly "fk.face.it": {
        readonly zh: "斜体";
        readonly en: "Italic";
    };
    readonly "fk.face.bf": {
        readonly zh: "粗体";
        readonly en: "Bold";
    };
    readonly "fk.face.cal": {
        readonly zh: "花体";
        readonly en: "Calligraphic";
    };
    readonly "fk.face.bb": {
        readonly zh: "黑板粗体";
        readonly en: "Blackboard bold";
    };
    readonly "fk.face.frak": {
        readonly zh: "哥特体";
        readonly en: "Fraktur";
    };
    readonly "fk.greek": {
        readonly zh: "希腊";
        readonly en: "Greek";
    };
    readonly "fk.symbols": {
        readonly zh: "符号";
        readonly en: "Symbols";
    };
    readonly "fk.copy": {
        readonly zh: "复制此式";
        readonly en: "Copy";
    };
    readonly "fk.paste": {
        readonly zh: "粘贴";
        readonly en: "Paste";
    };
    readonly "fk.undo": {
        readonly zh: "撤销";
        readonly en: "Undo";
    };
    readonly "fk.source": {
        readonly zh: "原文";
        readonly en: "LaTeX";
    };
    readonly "fk.sourceName": {
        readonly zh: "露出这条公式的 LaTeX 原文，手工修";
        readonly en: "Show this formula's LaTeX source to edit by hand";
    };
    readonly "fk.sourceEmpty": {
        readonly zh: "公式还是空的，没有原文可修";
        readonly en: "The formula is still empty; there is no source to edit";
    };
    readonly "fk.copied": {
        readonly zh: "公式已复制";
        readonly en: "Formula copied";
    };
    readonly "fk.copyFailed": {
        readonly zh: "没能写进系统剪贴板；在公式键盘上点「粘贴」照样能用";
        readonly en: "Could not write to the system clipboard; Paste on the formula keyboard still works";
    };
    readonly "fk.pasteNone": {
        readonly zh: "剪贴板里没有字，或者浏览器没让读";
        readonly en: "The clipboard has no text, or the browser did not allow reading it";
    };
    readonly "fk.pasteUnread": {
        readonly zh: "这段粘不进公式：读不成一条完整的 LaTeX";
        readonly en: "Cannot paste this into the formula: it does not read as complete LaTeX";
    };
    readonly "fk.composing": {
        readonly zh: "先把正在打的拼音选完或取消，再进公式";
        readonly en: "Finish or cancel the pinyin you are typing, then enter the formula";
    };
    readonly "fk.cantInsert": {
        readonly zh: "这个位置插不了公式";
        readonly en: "A formula cannot be inserted here";
    };
    readonly "kb.tab": {
        readonly zh: "Tab（缩进）";
        readonly en: "Tab (indent)";
    };
    readonly "kb.tabBack": {
        readonly zh: "Shift+Tab（退一级）";
        readonly en: "Shift+Tab (outdent)";
    };
    readonly "kb.mark.dash": {
        readonly zh: "减号";
        readonly en: "Hyphen";
    };
    readonly "kb.mark.star": {
        readonly zh: "星号";
        readonly en: "Asterisk";
    };
    readonly "kb.mark.quote": {
        readonly zh: "大于号";
        readonly en: "Greater-than";
    };
    readonly "kb.mark.hash": {
        readonly zh: "井号";
        readonly en: "Hash";
    };
    readonly "kb.mark.tick": {
        readonly zh: "反引号";
        readonly en: "Backtick";
    };
    readonly "fk.tool.formula": {
        readonly zh: "公式";
        readonly en: "Formula";
    };
    readonly "fk.tool.block": {
        readonly zh: "公式块";
        readonly en: "Block";
    };
    readonly "fk.tool.outdent": {
        readonly zh: "退一级";
        readonly en: "Outdent";
    };
    readonly "fk.tool.indent": {
        readonly zh: "缩进";
        readonly en: "Indent";
    };
    readonly "fk.leave": {
        readonly zh: "回正文";
        readonly en: "Back to text";
    };
    readonly "fk.toggle": {
        readonly zh: "收起 / 展开公式键盘";
        readonly en: "Hide / show the formula keyboard";
    };
    readonly "fk.hide": {
        readonly zh: "收起";
        readonly en: "Hide";
    };
    readonly "fk.sup": {
        readonly zh: "上标";
        readonly en: "Sup";
    };
    readonly "fk.sub": {
        readonly zh: "下标";
        readonly en: "Sub";
    };
    readonly "fk.ownSub": {
        readonly zh: "另列下标";
        readonly en: "New sub";
    };
    readonly "fk.fraction": {
        readonly zh: "分数";
        readonly en: "Frac";
    };
    readonly "fk.root": {
        readonly zh: "根号";
        readonly en: "Square root";
    };
    readonly "fk.out": {
        readonly zh: "退出一层";
        readonly en: "Out one level";
    };
    readonly "fk.left": {
        readonly zh: "左移（按住连走）";
        readonly en: "Left (hold to repeat)";
    };
    readonly "fk.right": {
        readonly zh: "右移（按住连走）";
        readonly en: "Right (hold to repeat)";
    };
    readonly "fk.up": {
        readonly zh: "上移（按住连走）";
        readonly en: "Up (hold to repeat)";
    };
    readonly "fk.down": {
        readonly zh: "下移（按住连走）";
        readonly en: "Down (hold to repeat)";
    };
    readonly "fk.backspace": {
        readonly zh: "退格（按住连删）";
        readonly en: "Backspace (hold to repeat)";
    };
    readonly "fk.titleKey": {
        readonly zh: "{name}　实体键盘：{key}";
        readonly en: "{name} — on a hardware keyboard: {key}";
    };
    readonly "ui.ime.useSystem": {
        readonly zh: "改用系统输入法（关闭内置输入法；系统/云端输入法可能上传击键）";
        readonly en: "Use the system IME instead (disables the built-in one; system/cloud IMEs may upload keystrokes)";
    };
    readonly "ime.modeZh": {
        readonly zh: "中";
        readonly en: "中";
    };
    readonly "ime.modeEn": {
        readonly zh: "EN";
        readonly en: "EN";
    };
    readonly "ime.loading": {
        readonly zh: "加载中…";
        readonly en: "Loading…";
    };
    readonly "ime.fallback": {
        readonly zh: "输入法以降级模式运行：{e}";
        readonly en: "IME running in fallback mode: {e}";
    };
    readonly "voice.mic": {
        readonly zh: "语音输入";
        readonly en: "Voice input";
    };
    readonly "voice.recording": {
        readonly zh: "录音中…";
        readonly en: "Recording…";
    };
    readonly "voice.transcribing": {
        readonly zh: "识别中…";
        readonly en: "Transcribing…";
    };
    readonly "voice.failed": {
        readonly zh: "语音失败：{e}";
        readonly en: "Voice failed: {e}";
    };
    readonly "voice.micDenied": {
        readonly zh: "没拿到麦克风权限";
        readonly en: "Microphone permission denied";
    };
    readonly "voice.loadingModel": {
        readonly zh: "加载识别模型…";
        readonly en: "Loading model…";
    };
    readonly "voice.pack.missing": {
        readonly zh: "语音包未下载（点右下角话筒下载）";
        readonly en: "Voice pack not downloaded (tap the mic to download)";
    };
    readonly "voice.pack.missingHint": {
        readonly zh: "语音输入要先下载语音包——点右下角话筒";
        readonly en: "Voice input needs the voice pack first — tap the mic";
    };
    readonly "voice.pack.offerTitle": {
        readonly zh: "下载语音识别模型？";
        readonly en: "Download the speech model?";
    };
    readonly "voice.pack.offerMsg": {
        readonly zh: "{name}，约 {mb} MB，一次下载、离线可用。识别全在本机跑，声音不出设备。";
        readonly en: "{name}, about {mb} MB, downloaded once and works offline. Recognition runs entirely on this device; audio never leaves it.";
    };
    readonly "voice.pack.readyHint": {
        readonly zh: "语音包已就绪——按住左 Ctrl 或点话筒说话";
        readonly en: "Voice pack ready — hold Left Ctrl or tap the mic to talk";
    };
    readonly "voice.pack.none": {
        readonly zh: "未下载（约 {mb} MB，一次下载，离线可用）";
        readonly en: "Not downloaded (~{mb} MB, one-time, works offline)";
    };
    readonly "voice.pack.partial": {
        readonly zh: "下载了一部分（{done}/{total} MB），可续传";
        readonly en: "Partially downloaded ({done}/{total} MB), resumable";
    };
    readonly "voice.pack.ready": {
        readonly zh: "已就绪 · {mb} MB · 本机";
        readonly en: "Ready · {mb} MB · on this device";
    };
    readonly "voice.pack.downloading": {
        readonly zh: "下载并校验中 {done}/{total} MB…";
        readonly en: "Downloading & verifying {done}/{total} MB…";
    };
    readonly "voice.pack.readyToast": {
        readonly zh: "语音包已就绪";
        readonly en: "Voice pack ready";
    };
    readonly "voice.pack.deleted": {
        readonly zh: "语音包已删除";
        readonly en: "Voice pack deleted";
    };
    readonly "voice.pack.failed": {
        readonly zh: "语音包失败：{e}";
        readonly en: "Voice pack failed: {e}";
    };
    readonly "voice.pack.deleteTitle": {
        readonly zh: "删除语音包？";
        readonly en: "Delete voice pack?";
    };
    readonly "voice.pack.deleteMsg": {
        readonly zh: "释放约 {mb} MB；要再用得重新下载。";
        readonly en: "Frees ~{mb} MB; you will need to download it again to use voice.";
    };
    readonly "voice.attr.sensevoice": {
        readonly zh: "识别模型：SenseVoiceSmall（阿里巴巴通义实验室 / FunAudioLLM，FunASR 模型开源协议 v1.1）；运行时 sherpa-onnx（Apache-2.0）。";
        readonly en: "Model: SenseVoiceSmall (Alibaba Tongyi Lab / FunAudioLLM, FunASR Model Open Source License v1.1); runtime sherpa-onnx (Apache-2.0).";
    };
    readonly "voice.attr.zh14m": {
        readonly zh: "识别模型：Streaming Zipformer zh-14M（k2-fsa / icefall，Apache-2.0）；运行时 sherpa-onnx（Apache-2.0）。";
        readonly en: "Model: Streaming Zipformer zh-14M (k2-fsa / icefall, Apache-2.0); runtime sherpa-onnx (Apache-2.0).";
    };
    readonly "auth.signIn": {
        readonly zh: "登录 OneDrive 同步";
        readonly en: "Sign in to OneDrive";
    };
    readonly "auth.signedIn": {
        readonly zh: "已登录";
        readonly en: "Signed in";
    };
    readonly "auth.signedInAs": {
        readonly zh: "已登录 · {name}";
        readonly en: "Signed in · {name}";
    };
    readonly "auth.signOut": {
        readonly zh: "退出";
        readonly en: "Sign out";
    };
    readonly "auth.signOutTitle": {
        readonly zh: "退出登录？";
        readonly en: "Sign out?";
    };
    readonly "auth.signOutMsg": {
        readonly zh: "退出后将停止 OneDrive 同步；本机缓存保留。";
        readonly en: "Cloud sync stops after signing out; the local cache stays.";
    };
    readonly "auth.signedOut": {
        readonly zh: "已退出";
        readonly en: "Signed out";
    };
    readonly "auth.redirecting": {
        readonly zh: "正在跳转到 Microsoft 登录…";
        readonly en: "Redirecting to Microsoft sign-in…";
    };
    readonly "auth.signInFailed": {
        readonly zh: "登录失败：{e}";
        readonly en: "Sign-in failed: {e}";
    };
    readonly "auth.lockCrypto": {
        readonly zh: "锁定加密";
        readonly en: "Lock encryption";
    };
    readonly "auth.lockCryptoHint": {
        readonly zh: "清除内存中的密码";
        readonly en: "Forget the password held in memory";
    };
    readonly "auth.readyTitle": {
        readonly zh: "已保存到本机，去登录？";
        readonly en: "Saved on this device — sign in now?";
    };
    readonly "auth.readyMsg": {
        readonly zh: "接下来会跳到 Microsoft 登录页，登录后自动回来。";
        readonly en: "Next you'll go to the Microsoft sign-in page and come back automatically.";
    };
    readonly "auth.go": {
        readonly zh: "去登录";
        readonly en: "Sign in";
    };
    readonly "auth.later": {
        readonly zh: "暂不";
        readonly en: "Not now";
    };
    readonly "auth.flushFailed": {
        readonly zh: "本机落盘失败，未跳转登录（看诊断日志）";
        readonly en: "Local save failed — not redirecting (see diagnostics)";
    };
    readonly "auth.expired": {
        readonly zh: "云端登录已过期，点云图标重新登录";
        readonly en: "Cloud sign-in expired — tap the cloud icon to sign in again";
    };
    readonly "settings.forceUpdateTitle": {
        readonly zh: "强制更新？";
        readonly en: "Force update?";
    };
    readonly "settings.forceUpdating": {
        readonly zh: "正在清缓存并重启…";
        readonly en: "Clearing cache and restarting…";
    };
    readonly "settings.forceUpdated": {
        readonly zh: "已清缓存重启 · {v}";
        readonly en: "Cache cleared and restarted · {v}";
    };
    readonly "settings.forceUpdateMsg": {
        readonly zh: "清掉 app 壳缓存并重启；文档缓存不受影响。需要联网。";
        readonly en: "Clears the app shell cache and restarts; document cache is untouched. Requires network.";
    };
    readonly "settings.diagEmpty": {
        readonly zh: "（没有记录）";
        readonly en: "(nothing logged)";
    };
    readonly "diag.copy": {
        readonly zh: "复制";
        readonly en: "Copy";
    };
    readonly "diag.share": {
        readonly zh: "分享 .txt";
        readonly en: "Share .txt";
    };
    readonly "diag.download": {
        readonly zh: "下载 .txt";
        readonly en: "Download .txt";
    };
    readonly "diag.clear": {
        readonly zh: "清空";
        readonly en: "Clear";
    };
    readonly "diag.copied": {
        readonly zh: "已复制 {n} 条诊断日志";
        readonly en: "Copied {n} log lines";
    };
    readonly "diag.copyFailed": {
        readonly zh: "复制失败：已选中文本，请长按拷贝";
        readonly en: "Copy failed — text selected, long-press to copy";
    };
    readonly "diag.cleared": {
        readonly zh: "诊断日志已清空";
        readonly en: "Diagnostics cleared";
    };
    readonly "diag.downloaded": {
        readonly zh: "已下载 {name}";
        readonly en: "Downloaded {name}";
    };
    readonly "diag.shareFailed": {
        readonly zh: "分享失败";
        readonly en: "Share failed";
    };
    readonly "ui.idleAria": {
        readonly zh: "已闲置";
        readonly en: "Idle";
    };
    readonly "ui.busyAria": {
        readonly zh: "处理中";
        readonly en: "Working";
    };
    readonly "ui.buildTitle": {
        readonly zh: "构建版本";
        readonly en: "Build";
    };
    readonly "ui.factoryReset": {
        readonly zh: "还原出厂设置（清本机全部数据）…";
        readonly en: "Factory reset (wipe all local data)…";
    };
    readonly "fr.introTitle": {
        readonly zh: "还原出厂设置";
        readonly en: "Factory reset";
    };
    readonly "fr.introMsg": {
        readonly zh: "删除这台设备上的全部本地数据：稿件缓存、设置、密码记忆、输入法词典缓存、语音模型包、app 缓存。OneDrive 上的稿不受影响，登录后会重新拉回。";
        readonly en: "Deletes all local data on this device: draft cache, settings, remembered password, IME dictionary cache, voice model pack, app cache. Drafts on OneDrive are untouched and come back after sign-in.";
    };
    readonly "fr.needOnline": {
        readonly zh: "还原出厂要联网（清掉缓存后需要重新下载 app）";
        readonly en: "Factory reset needs a network connection (the app is re-downloaded afterwards)";
    };
    readonly "fr.introMsgUnsynced": {
        readonly zh: "有 {n} 篇还没同步到云端的稿，继续就会连它们一起删掉，不造逃生副本——想保住就先取消、登录同步。其余同还原出厂：删除这台设备上的全部本地数据（稿件缓存、设置、密码记忆、输入法词典缓存、语音模型包、app 缓存）。OneDrive 上已有的稿不受影响。";
        readonly en: "{n} draft(s) are not synced to the cloud yet; continuing deletes them too, with no escape copy — cancel and sync first if you want to keep them. Otherwise same as a factory reset: all local data on this device (draft cache, settings, remembered password, IME dictionary cache, speech model packs, app cache). Files already on OneDrive are unaffected.";
    };
    readonly "fr.consentPhrase": {
        readonly zh: "删除全部本地数据";
        readonly en: "DELETE ALL LOCAL DATA";
    };
    readonly "fr.consentPrompt": {
        readonly zh: "输入「{phrase}」以确认（逐字）";
        readonly en: "Type \"{phrase}\" to confirm (exactly)";
    };
    readonly "fr.mismatch": {
        readonly zh: "输入不匹配，已取消";
        readonly en: "Input didn't match — cancelled";
    };
    readonly "fr.blocked": {
        readonly zh: "有 {n} 个库被其他标签页占用——关闭其他小黑屋标签页后重试";
        readonly en: "{n} database(s) are held open by another tab — close other tabs and retry";
    };
    readonly "fr.doneClean": {
        readonly zh: "已清空并验证归零（{db} 个库 / {ls} 个键 / {caches} 个缓存）。即将重新加载。";
        readonly en: "Wiped and verified zero residue ({db} databases / {ls} keys / {caches} caches). Reloading.";
    };
    readonly "fr.residue": {
        readonly zh: "清理完成但扫到 {n} 处残留——重新加载后可再跑一次";
        readonly en: "Wiped, but {n} residue item(s) remain — reload and run again";
    };
    readonly "project.new": {
        readonly zh: "新建书…";
        readonly en: "New book…";
    };
    readonly "project.newTitle": {
        readonly zh: "新建书";
        readonly en: "New book";
    };
    readonly "project.newHint": {
        readonly zh: "一本书 = 一个 zip：里面是一堆章节（txt）和它们之间的边。文件名只是管理用（OneDrive 上可见），撞名自动加序号。";
        readonly en: "A book is one zip: a pile of chapters (txt) and the edges between them. The file name is just a handle (visible on OneDrive); a clash gets a number.";
    };
    readonly "project.newEncrypt": {
        readonly zh: "加密这本书（建好即封，先要密码）";
        readonly en: "Encrypt this book (sealed on creation; asks for the password first)";
    };
    readonly "project.encryptSkipped": {
        readonly zh: "没有密码，这本没有建";
        readonly en: "No password, so this was not created";
    };
    readonly "project.defaultName": {
        readonly zh: "作品";
        readonly en: "Work";
    };
    readonly "project.firstPage": {
        readonly zh: "目录";
        readonly en: "Contents";
    };
    readonly "project.created": {
        readonly zh: "已新建书 {name}";
        readonly en: "Book {name} created";
    };
    readonly "project.createFailed": {
        readonly zh: "新建书失败：{e}";
        readonly en: "Could not create the book: {e}";
    };
    readonly "project.openLocal": {
        readonly zh: "打开本机的书…";
        readonly en: "Open a local book…";
    };
    readonly "project.localWriteBack": {
        readonly zh: "本机的书：保存写回原文件";
        readonly en: "Local book: saves write back to the file";
    };
    readonly "project.localDownloadOnly": {
        readonly zh: "本机的书：改动只在内存，用保存钮下载一份";
        readonly en: "Local book: edits live in memory; use Save to download a copy";
    };
    readonly "project.localRenameHint": {
        readonly zh: "本机的书的文件名在磁盘上自己改";
        readonly en: "Rename a local book on disk yourself";
    };
    readonly "project.writeBackDenied": {
        readonly zh: "浏览器没让写回文件——点一下保存钮，在弹出的授权里选「允许」";
        readonly en: "The browser did not allow writing the file back — tap Save and choose Allow in the prompt";
    };
    readonly "project.saved": {
        readonly zh: "已写回";
        readonly en: "Written back";
    };
    readonly "project.downloaded": {
        readonly zh: "已下载一份";
        readonly en: "Downloaded a copy";
    };
    readonly "project.tooNew": {
        readonly zh: "这本书是更新版本的小黑屋写的（格式 v{v}），本版只读不覆盖";
        readonly en: "This book was written by a newer WebXiaoHeiWu (format v{v}); read-only here, never overwritten";
    };
    readonly "project.newerMinor": {
        readonly zh: "这本书是更新版本的小黑屋写的；这版没有的设置保存时不会丢，只是看不到";
        readonly en: "This book was written by a newer WebXiaoHeiWu; settings this version lacks are kept on save, just not shown";
    };
    readonly "project.upgradeTitle": {
        readonly zh: "这本书是旧格式，有 {n} 页要改名才能按新格式存";
        readonly en: "This book is in the old format; {n} page(s) must be renamed to save it in the new one";
    };
    readonly "project.upgradeMsg": {
        readonly zh: "新格式里，同一层不能有只差扩展名的同名页。这几页会改名：\n{list}\n不改名 = 这一次只读打开，文件不动。";
        readonly en: "In the new format, pages on the same level cannot share a name that differs only by extension. These pages will be renamed:\n{list}\nWithout renaming, the book opens read-only this time and the file is left as it is.";
    };
    readonly "project.upgradeOk": {
        readonly zh: "改名并打开";
        readonly en: "Rename and open";
    };
    readonly "project.upgradeCancel": {
        readonly zh: "只读打开";
        readonly en: "Open read-only";
    };
    readonly "project.upgradeReadOnly": {
        readonly zh: "这一次只读打开：没有改名，文件不动";
        readonly en: "Opened read-only this time: nothing was renamed, the file is unchanged";
    };
    readonly "project.corrupt": {
        readonly zh: "这本书的文件坏了，打不开（zip 或 graph.json 不对）";
        readonly en: "The book file is damaged (bad zip or graph.json)";
    };
    readonly "project.notProject": {
        readonly zh: "这个 zip 不是本版小黑屋的书：没有 graph.json / pages/，或是 v2 之前的旧格式（本版只读 v2，不读也不覆盖旧书）";
        readonly en: "This zip is not a book this version reads: no graph.json / pages/, or a pre-v2 format (only v2 is read; old books are neither read nor overwritten)";
    };
    readonly "lift.entry": {
        readonly zh: "把这篇变成书…";
        readonly en: "Turn this draft into a book…";
    };
    readonly "lift.title": {
        readonly zh: "变成书";
        readonly en: "Turn into a book";
    };
    readonly "lift.hint": {
        readonly zh: "这篇稿的正文成为新书的第一页（页名 = 稿名）。原稿留在书库里，不要了再送回收站。";
        readonly en: "This draft's text becomes the first page of a new book (page name = draft name). The draft stays in the library; trash it later if you don't want it.";
    };
    readonly "lift.needText": {
        readonly zh: "先写点东西再变成书";
        readonly en: "Write something first";
    };
    readonly "lift.done": {
        readonly zh: "已变成书「{name}」；原稿还在书库里";
        readonly en: "Now a book: “{name}”. The draft is still in the library";
    };
    readonly "lift.doneEncrypted": {
        readonly zh: "已变成书「{name}」并加密（原稿是加密的）；原稿还在书库里";
        readonly en: "Now a book: “{name}”, encrypted like the draft. The draft is still in the library";
    };
    readonly "lift.failed": {
        readonly zh: "变成书失败：{e}";
        readonly en: "Could not turn into a book: {e}";
    };
    readonly "st.lastOpenFailed": {
        readonly zh: "上次打开的「{name}」现在打不开，先给你一张新稿；它还在书库里";
        readonly en: "“{name}” from last time can’t be opened right now — here’s a new draft; it is still in the library";
    };
    readonly "project.unavailable": {
        readonly zh: "本地没有这本书，云端也拿不到";
        readonly en: "Book not available locally, and the cloud is unreachable";
    };
    readonly "edge.aria": {
        readonly zh: "侧栏";
        readonly en: "Sidebar";
    };
    readonly "top.addPage": {
        readonly zh: "这一页…（加页 / 挪到）";
        readonly en: "This page… (add / move)";
    };
    readonly "top.adv": {
        readonly zh: "逐段（Alt+T）：一次只露一段";
        readonly en: "Paragraph by paragraph (Alt+T)";
    };
    readonly "adv.aria": {
        readonly zh: "逐段";
        readonly en: "Paragraph by paragraph";
    };
    readonly "adv.entryShort": {
        readonly zh: "逐段";
        readonly en: "Paragraphs";
    };
    readonly "adv.hideBackdrop": {
        readonly zh: "收起背景";
        readonly en: "Hide the backdrop";
    };
    readonly "adv.showBackdrop": {
        readonly zh: "露出背景";
        readonly en: "Show the backdrop";
    };
    readonly "adv.inputAria": {
        readonly zh: "逐段：当前这一段";
        readonly en: "Current paragraph";
    };
    readonly "adv.navAria": {
        readonly zh: "上一段 / 下一段";
        readonly en: "Previous / next paragraph";
    };
    readonly "adv.prev": {
        readonly zh: "上一段（Ctrl+↑）";
        readonly en: "Previous paragraph (Ctrl+↑)";
    };
    readonly "adv.next": {
        readonly zh: "下一段（Ctrl+↓）";
        readonly en: "Next paragraph (Ctrl+↓)";
    };
    readonly "pip.entry": {
        readonly zh: "小窗（Alt+P）：纸搬进一个置顶的小窗口";
        readonly en: "Mini window (Alt+P): move the page into a small always-on-top window";
    };
    readonly "pip.entryShort": {
        readonly zh: "小窗";
        readonly en: "Mini window";
    };
    readonly "pip.placeholder": {
        readonly zh: "正在小窗里写。关掉这个标签页，小窗也会一起关。";
        readonly en: "Writing in the mini window. Closing this tab closes the mini window too.";
    };
    readonly "pip.restore": {
        readonly zh: "收回";
        readonly en: "Bring back";
    };
    readonly "pip.unsupported": {
        readonly zh: "这个浏览器没有小窗（电脑上的 Edge / Chrome 才有）";
        readonly en: "This browser has no mini window (desktop Edge / Chrome only)";
    };
    readonly "pip.failed": {
        readonly zh: "小窗没能打开";
        readonly en: "The mini window could not open";
    };
    readonly "edge.back": {
        readonly zh: "回到上一页";
        readonly en: "Back to the previous page";
    };
    readonly "edge.forward": {
        readonly zh: "前进（回退之后再回去）";
        readonly en: "Forward (after going back)";
    };
    readonly "edge.search": {
        readonly zh: "检索";
        readonly en: "Search";
    };
    readonly "edge.searchPh": {
        readonly zh: "检索";
        readonly en: "Search";
    };
    readonly "edge.results": {
        readonly zh: "检索「{q}」";
        readonly en: "Results for “{q}”";
    };
    readonly "edge.noResults": {
        readonly zh: "没有";
        readonly en: "Nothing";
    };
    readonly "edge.noLinks": {
        readonly zh: "还没有链接";
        readonly en: "No links yet";
    };
    readonly "edge.spawnTitle": {
        readonly zh: "分裂出去的页叫什么";
        readonly en: "Name the split-off page";
    };
    readonly "edge.spawnHint": {
        readonly zh: "选中的字会移进这一新页，当前页指向它。";
        readonly en: "The selection moves into the new page, linked from here.";
    };
    readonly "edge.spawnNoSelection": {
        readonly zh: "先在正文里选中一段字";
        readonly en: "Select some text first";
    };
    readonly "edge.namePh": {
        readonly zh: "名字";
        readonly en: "name";
    };
    readonly "edge.badName": {
        readonly zh: "名字不合法（不能有 / 之类的路径字符，不能以点开头）";
        readonly en: "Invalid name (no path characters like /, no leading dot)";
    };
    readonly "edge.purge": {
        readonly zh: "彻底删除";
        readonly en: "Delete for good";
    };
    readonly "edge.unlink": {
        readonly zh: "断开链接";
        readonly en: "Unlink";
    };
    readonly "edge.unlinked": {
        readonly zh: "已断开到「{name}」的链接（那页还在）";
        readonly en: "Unlinked “{name}” (the page stays)";
    };
    readonly "edge.discardPrefix": {
        readonly zh: "_废-";
        readonly en: "_dropped-";
    };
    readonly "edge.discard": {
        readonly zh: "废弃";
        readonly en: "Discard";
    };
    readonly "edge.discardTitle": {
        readonly zh: "废弃「{name}」？";
        readonly en: "Discard “{name}”?";
    };
    readonly "edge.discardTitleTree": {
        readonly zh: "废弃「{name}」及其 {n} 个子节？";
        readonly en: "Discard “{name}” and its {n} child page(s)?";
    };
    readonly "edge.discardMsg": {
        readonly zh: "改名为「{prefix}…」沉到底；正文不删，检索能找到，之后可彻底删除。";
        readonly en: "Renamed “{prefix}…” and sunk to the bottom; text is kept, search still finds it, and it can be deleted for good later.";
    };
    readonly "edge.discardMsgTree": {
        readonly zh: "这一支从主干拿掉：这一页改名「{prefix}…」，下面 {n} 个子节跟着它走、名字不动；正文都不删，之后可以彻底删除。";
        readonly en: "This branch leaves the trunk: this page is renamed “{prefix}…” and its {n} child page(s) go with it, names unchanged. No text is deleted; you can delete it for good later.";
    };
    readonly "edge.discarded": {
        readonly zh: "已废弃：「{from}」→「{to}」";
        readonly en: "Discarded: “{from}” → “{to}”";
    };
    readonly "edge.discardedTree": {
        readonly zh: "已废弃「{name}」（改名「{prefix}…」），{n} 个子节跟着它";
        readonly en: "Discarded “{name}” (renamed “{prefix}…”); {n} child page(s) went with it";
    };
    readonly "edge.purgeTitle": {
        readonly zh: "彻底删除「{name}」？";
        readonly en: "Delete “{name}” for good?";
    };
    readonly "edge.purgeMsg": {
        readonly zh: "它下面的 {n} 页会一起删掉。正文就没了，书里没有回收站。";
        readonly en: "The {n} page(s) under it are deleted with it. The text will be gone; there is no trash inside a book.";
    };
    readonly "edge.purgeMsgNoLinks": {
        readonly zh: "正文就没了，书里没有回收站。";
        readonly en: "Its text will be gone; there is no trash inside a book.";
    };
    readonly "edge.notDiscarded": {
        readonly zh: "只有「{prefix}」开头的页能彻底删除——先废弃";
        readonly en: "Only pages starting with “{prefix}” can be deleted for good — discard it first";
    };
    readonly "edge.detached": {
        readonly zh: "已移出主干：「{name}」连同 {n} 个子节成了另一棵树";
        readonly en: "Off the trunk: “{name}” and its {n} child page(s) are a separate tree now";
    };
    readonly "edge.detachedLeaf": {
        readonly zh: "已移出树：「{name}」成了散页";
        readonly en: "Out of the tree: “{name}” is loose now";
    };
    readonly "edge.lockedHint": {
        readonly zh: "这本书是只读的，先点顶栏的笔解除";
        readonly en: "This book is read-only — tap the pen in the top bar to unlock";
    };
    readonly "edge.download": {
        readonly zh: "下载一份";
        readonly en: "Download a copy";
    };
    readonly "edge.more": {
        readonly zh: "更多";
        readonly en: "More";
    };
    readonly "edge.up": {
        readonly zh: "上移";
        readonly en: "Move up";
    };
    readonly "edge.down": {
        readonly zh: "下移";
        readonly en: "Move down";
    };
    readonly "edge.nameTaken": {
        readonly zh: "已有同名的页";
        readonly en: "A page with that name already exists";
    };
    readonly "edge.title.ph": {
        readonly zh: "页名";
        readonly en: "Page name";
    };
    readonly "edge.title.aria": {
        readonly zh: "页名（改了就是改名）";
        readonly en: "Page name (edit to rename)";
    };
    readonly "sidebar.library": {
        readonly zh: "书库";
        readonly en: "Library";
    };
    readonly "edge.settingsBack": {
        readonly zh: "回到侧栏";
        readonly en: "Back to the sidebar";
    };
    readonly "edge.times": {
        readonly zh: "创建 {created} · 修改 {modified}";
        readonly en: "Created {created} · modified {modified}";
    };
    readonly "edge.parentTitle": {
        readonly zh: "父页：{name}";
        readonly en: "Parent: {name}";
    };
    readonly "edge.root": {
        readonly zh: "书";
        readonly en: "Book";
    };
    readonly "edge.rootTitle": {
        readonly zh: "这一层就是书的顶层";
        readonly en: "This is the book’s top level";
    };
    readonly "edge.siblings": {
        readonly zh: "兄弟";
        readonly en: "Siblings";
    };
    readonly "edge.children": {
        readonly zh: "子节";
        readonly en: "Children";
    };
    readonly "edge.links": {
        readonly zh: "链接";
        readonly en: "Links";
    };
    readonly "edge.addSibling": {
        readonly zh: "加兄弟页";
        readonly en: "Add a sibling";
    };
    readonly "edge.addChild": {
        readonly zh: "加子节";
        readonly en: "Add a child";
    };
    readonly "edge.addSiblingTitle": {
        readonly zh: "兄弟页叫什么";
        readonly en: "Name the sibling page";
    };
    readonly "edge.addChildTitle": {
        readonly zh: "子节叫什么";
        readonly en: "Name the child page";
    };
    readonly "edge.addSiblingHint": {
        readonly zh: "新页放到这页之后。打已有页的名字 = 把那页归档到这里。";
        readonly en: "The new page goes right after this one. An existing page’s name = file that page here.";
    };
    readonly "edge.addChildHint": {
        readonly zh: "新页放到这页之下（末尾）。打已有页的名字 = 把那页归档到这里。";
        readonly en: "The new page goes under this one (at the end). An existing page’s name = file that page here.";
    };
    readonly "edge.addLooseHint": {
        readonly zh: "打已有页的名字 = 从这里连过去。";
        readonly en: "An existing page’s name = link to it from here.";
    };
    readonly "edge.outdent": {
        readonly zh: "升级（出到上一层）";
        readonly en: "Promote (out one level)";
    };
    readonly "edge.indent": {
        readonly zh: "降级（进到上一个兄弟之下）";
        readonly en: "Demote (under the previous sibling)";
    };
    readonly "edge.detach": {
        readonly zh: "移出树（变散页）";
        readonly en: "Take out of the tree (loose page)";
    };
    readonly "edge.archiveAfter": {
        readonly zh: "归档到这页之后";
        readonly en: "File after this page";
    };
    readonly "edge.archiveUnder": {
        readonly zh: "归档到这页之下";
        readonly en: "File under this page";
    };
    readonly "edge.moveTo": {
        readonly zh: "挪到…";
        readonly en: "Move to…";
    };
    readonly "edge.moveTitle": {
        readonly zh: "把「{name}」挪到…";
        readonly en: "Move “{name}” to…";
    };
    readonly "edge.moveHintTree": {
        readonly zh: "它下面的 {n} 个子节跟着一起挪。";
        readonly en: "Its {n} child page(s) move with it.";
    };
    readonly "edge.movePh": {
        readonly zh: "搜页名或正文";
        readonly en: "Search page names or text";
    };
    readonly "edge.moveRootEnd": {
        readonly zh: "书的末尾（顶层）";
        readonly en: "End of the book (top level)";
    };
    readonly "edge.movePutHere": {
        readonly zh: "放到这里";
        readonly en: "Put it here";
    };
    readonly "edge.moveUnder": {
        readonly zh: "放到它之下";
        readonly en: "Put it under this page";
    };
    readonly "edge.moveAfter": {
        readonly zh: "放到它之后";
        readonly en: "Put it after this page";
    };
    readonly "edge.movedUnder": {
        readonly zh: "已把「{name}」挪到「{to}」之下";
        readonly en: "Moved “{name}” under “{to}”";
    };
    readonly "edge.movedAfter": {
        readonly zh: "已把「{name}」挪到「{to}」之后";
        readonly en: "Moved “{name}” after “{to}”";
    };
    readonly "edge.movedEnd": {
        readonly zh: "已把「{name}」挪到书的末尾";
        readonly en: "Moved “{name}” to the end of the book";
    };
    readonly "edge.exportBranch": {
        readonly zh: "导出这一支…";
        readonly en: "Export this branch…";
    };
    readonly "edge.moveNoop": {
        readonly zh: "已经到头了，没动";
        readonly en: "Already at the edge; nothing moved";
    };
    readonly "edge.sortNatural": {
        readonly zh: "按名字排";
        readonly en: "Sort by name";
    };
    readonly "edge.sortNaturalTip": {
        readonly zh: "这一层按名字自然排序（2 在 10 前面，二在十前面）";
        readonly en: "Sort this level by name, numbers by value (2 before 10)";
    };
    readonly "edge.sorted": {
        readonly zh: "已按名字排好 {n} 页";
        readonly en: "Sorted {n} pages by name";
    };
    readonly "edge.sortNoop": {
        readonly zh: "已经是按名字排的，没动";
        readonly en: "Already sorted by name; nothing moved";
    };
    readonly "edge.sortDate": {
        readonly zh: "按日期排";
        readonly en: "Sort by date";
    };
    readonly "edge.sortDateTip": {
        readonly zh: "这一层按立项日期排（页名开头的日期）；没有立项日期的页按修改时间那天";
        readonly en: "Sort this level by start date (the date at the front of the page name); pages without one use the day they were last modified";
    };
    readonly "edge.sortedDate": {
        readonly zh: "已按日期排好 {n} 页";
        readonly en: "Sorted {n} pages by date";
    };
    readonly "edge.sortDateNoop": {
        readonly zh: "已经是按日期排的，没动";
        readonly en: "Already sorted by date; nothing moved";
    };
    readonly "edge.dateSet": {
        readonly zh: "设日期";
        readonly en: "Set date";
    };
    readonly "edge.dateTitle": {
        readonly zh: "「{name}」的立项日期";
        readonly en: "Start date of “{name}”";
    };
    readonly "edge.datePick": {
        readonly zh: "从日历里选";
        readonly en: "Pick from a calendar";
    };
    readonly "edge.dateBad": {
        readonly zh: "看不懂这个日期；写成 20260102、2026-1-2 或 1/2（今年）";
        readonly en: "Couldn't read that date; use 20260102, 2026-1-2 or 1/2 (this year)";
    };
    readonly "edge.dateFromModified": {
        readonly zh: "修改那天";
        readonly en: "Last modified";
    };
    readonly "edge.dateFromCreated": {
        readonly zh: "创建那天";
        readonly en: "Created";
    };
    readonly "edge.dateToday": {
        readonly zh: "今天";
        readonly en: "Today";
    };
    readonly "edge.dateDone": {
        readonly zh: "立项日期 → {date}（写在页名开头）";
        readonly en: "Start date → {date} (written at the front of the page name)";
    };
    readonly "edge.dateCannotClear": {
        readonly zh: "这一页的名字只有日期，去掉就没有名字了；先在章节名框里起个名字";
        readonly en: "This page's name is only a date; give it a name in the title box first";
    };
    readonly "edge.dragTip": {
        readonly zh: "按住拖动可以排序";
        readonly en: "Drag to reorder";
    };
    readonly "edge.addressesFollowed": {
        readonly zh: "正文里 {n} 处图和链接的地址跟着改了";
        readonly en: "Updated {n} image and link addresses in the text";
    };
    readonly "edge.archived": {
        readonly zh: "已归档「{name}」";
        readonly en: "Filed “{name}”";
    };
    readonly "edge.alreadyInTree": {
        readonly zh: "「{name}」已在书的主干里，位置没动";
        readonly en: "“{name}” is already in the trunk; its place was kept";
    };
    readonly "edge.noSuchPage": {
        readonly zh: "没有这一页";
        readonly en: "No such page";
    };
    readonly "edge.exportTitle": {
        readonly zh: "导出「{name}」这一支";
        readonly en: "Export the branch “{name}”";
    };
    readonly "edge.exportHint": {
        readonly zh: "这页和它下面的所有页按目录顺序拼成一篇 {ext}（只拼正文页）。";
        readonly en: "This page and everything under it, in table-of-contents order, joined into one {ext} (text pages only).";
    };
    readonly "edge.exportSave": {
        readonly zh: "存进书库";
        readonly en: "Save to library";
    };
    readonly "edge.exportDownload": {
        readonly zh: "下载一份";
        readonly en: "Download a copy";
    };
    readonly "edge.exportDone": {
        readonly zh: "已导出为「{name}」";
        readonly en: "Exported as “{name}”";
    };
    readonly "edge.exportFailed": {
        readonly zh: "导出失败：{e}";
        readonly en: "Export failed: {e}";
    };
    readonly "edge.prev": {
        readonly zh: "上一页";
        readonly en: "Previous page";
    };
    readonly "edge.next": {
        readonly zh: "下一页";
        readonly en: "Next page";
    };
    readonly "edge.pageNav": {
        readonly zh: "上一页 / 下一页（沿目录顺序）";
        readonly en: "Previous / next page (table-of-contents order)";
    };
    readonly "sidebar.export": {
        readonly zh: "导出";
        readonly en: "Export";
    };
    readonly "sidebar.exportTitle": {
        readonly zh: "导出：复制文字 / 长图";
        readonly en: "Export: copy text / long image";
    };
    readonly "ui.ime.tidyNow": {
        readonly zh: "规整标点";
        readonly en: "Tidy punctuation";
    };
    readonly "ui.ime.tidyNowHint": {
        readonly zh: "引号统一成上面的样式、西文标点换成中文。正文里选中了一截就只改那一截，否则改整页。";
        readonly en: "Unifies quotes to the style above and turns Western marks into Chinese ones. With a selection in the text, only that part; otherwise the whole page.";
    };
    readonly "punct.done": {
        readonly zh: "整页已规整 {n} 处标点";
        readonly en: "Tidied {n} punctuation mark(s) on this page";
    };
    readonly "punct.doneSel": {
        readonly zh: "选中部分已规整 {n} 处标点";
        readonly en: "Tidied {n} punctuation mark(s) in the selection";
    };
    readonly "punct.none": {
        readonly zh: "标点已经是中文的了";
        readonly en: "Punctuation is already Chinese";
    };
    readonly "punct.cantEdit": {
        readonly zh: "这页现在不能改（锁定 / 只读）";
        readonly en: "This page can't be edited right now (locked / read-only)";
    };
    readonly "copy.done": {
        readonly zh: "已复制全页：{cjk} 字 {en} 词";
        readonly en: "Copied the whole page: {cjk} chars · {en} words";
    };
    readonly "copy.doneImage": {
        readonly zh: "已复制这张图";
        readonly en: "Image copied";
    };
    readonly "copy.empty": {
        readonly zh: "这一页是空的，没什么可复制";
        readonly en: "This page is empty — nothing to copy";
    };
    readonly "copy.locked": {
        readonly zh: "已锁定，先解锁再复制";
        readonly en: "Locked — unlock first to copy";
    };
    readonly "copy.failed": {
        readonly zh: "复制失败：{e}";
        readonly en: "Copy failed: {e}";
    };
    readonly "copy.imageUnsupported": {
        readonly zh: "这个浏览器不支持把图片复制到剪贴板";
        readonly en: "This browser can’t copy images to the clipboard";
    };
    readonly "export.title": {
        readonly zh: "导出";
        readonly en: "Export";
    };
    readonly "export.scope.page": {
        readonly zh: "这一页";
        readonly en: "This page";
    };
    readonly "export.scope.branch": {
        readonly zh: "这一支";
        readonly en: "This branch";
    };
    readonly "export.scope.book": {
        readonly zh: "整本";
        readonly en: "Whole book";
    };
    readonly "export.fmt.text": {
        readonly zh: "复制文字";
        readonly en: "Copy text";
    };
    readonly "export.fmt.copyImage": {
        readonly zh: "复制图片";
        readonly en: "Copy image";
    };
    readonly "export.fmt.image": {
        readonly zh: "长图";
        readonly en: "Long image";
    };
    readonly "export.fmt.pdf": {
        readonly zh: "PDF";
        readonly en: "PDF";
    };
    readonly "export.fmt.txt": {
        readonly zh: "TXT";
        readonly en: "TXT";
    };
    readonly "export.widthLabel": {
        readonly zh: "长图 / PDF 每行字数";
        readonly en: "Long image / PDF characters per line";
    };
    readonly "export.fontLabel": {
        readonly zh: "长图 / PDF 字体";
        readonly en: "Long image / PDF font";
    };
    readonly "export.bodyHeadingsLabel": {
        readonly zh: "TXT 正文里的 # 标题";
        readonly en: "TXT: # headings in page text";
    };
    readonly "export.bodyHeadings.shift": {
        readonly zh: "加级";
        readonly en: "Shift down";
    };
    readonly "export.bodyHeadings.escape": {
        readonly zh: "转义";
        readonly en: "Escape";
    };
    readonly "export.bodyHeadings.raw": {
        readonly zh: "原样";
        readonly en: "As is";
    };
    readonly "export.font.sans": {
        readonly zh: "黑体";
        readonly en: "Sans";
    };
    readonly "export.font.pinyin": {
        readonly zh: "拼音";
        readonly en: "Pinyin";
    };
    readonly "export.font.pixel": {
        readonly zh: "像素 1602";
        readonly en: "Pixel 1602";
    };
    readonly "export.font.pixel3w": {
        readonly zh: "像素 12864";
        readonly en: "Pixel 12864";
    };
    readonly "export.fontLoading": {
        readonly zh: "取字体（拼音 12 MB、像素 0.1 MB，取过就不用再取）…";
        readonly en: "Fetching the font (pinyin 12 MB, pixel 0.1 MB; cached afterwards)…";
    };
    readonly "export.fontFailed": {
        readonly zh: "字体没取到：第一次用要联网";
        readonly en: "Couldn’t fetch the font: the first use needs a connection";
    };
    readonly "pdf.readyShapeSkipped": {
        readonly zh: "这款字体有一部分选读音的规则本 app 不认识，个别多音字的拼音可能不对";
        readonly en: "Some of this font’s reading-selection rules aren’t supported here; a few polyphone readings may be wrong";
    };
    readonly "export.stamp": {
        readonly zh: "{time} 导出";
        readonly en: "exported {time}";
    };
    readonly "export.partCover": {
        readonly zh: "封面：{name}";
        readonly en: "Cover: {name}";
    };
    readonly "export.partCoverNone": {
        readonly zh: "封面：无（可以选一张图片页）";
        readonly en: "Cover: none (pick an image page)";
    };
    readonly "export.partCoverTitle": {
        readonly zh: "导出「{name}」时的封面";
        readonly en: "Cover for exporting “{name}”";
    };
    readonly "export.partCoverMsg": {
        readonly zh: "只在导出这一页 / 这一支时用，长图和 PDF 都有效；封面上印这一页的名字。整本的封面还是在图片页上点「设为封面」。";
        readonly en: "Used only when exporting this page / this branch, for both long image and PDF; the cover carries this page’s name. The whole book’s cover is still set on an image page.";
    };
    readonly "export.partCoverPh": {
        readonly zh: "找图片页…";
        readonly en: "Find an image page…";
    };
    readonly "export.partCoverNoneRow": {
        readonly zh: "不要封面";
        readonly en: "No cover";
    };
    readonly "export.partCoverUse": {
        readonly zh: "用作封面";
        readonly en: "Use as cover";
    };
    readonly "export.partCoverClear": {
        readonly zh: "不要封面";
        readonly en: "No cover";
    };
    readonly "export.embedText": {
        readonly zh: "长图里附上文字（和「复制文字」同一份，藏在图片文件里）";
        readonly en: "Attach the text inside the long image file (same as Copy text)";
    };
    readonly "export.scopeStats": {
        readonly zh: "{cjk} 字 {en} 词 · {pages} 页正文";
        readonly en: "{cjk} chars · {en} words · {pages} text pages";
    };
    readonly "export.imageSize": {
        readonly zh: "长图约 {h} px 高（{screens} 屏）";
        readonly en: "Long image ≈ {h} px tall ({screens} screens)";
    };
    readonly "export.imageSizeOver": {
        readonly zh: "长图约 {h} px 高（{screens} 屏，超过单张上限，会问你怎么切）";
        readonly en: "Long image ≈ {h} px tall ({screens} screens — over the single-image limit, you’ll be asked how to split)";
    };
    readonly "export.pdfPages": {
        readonly zh: "PDF 约 {n} 页";
        readonly en: "PDF ≈ {n} pages";
    };
    readonly "export.scopeStatsImages": {
        readonly zh: " · {images} 张图";
        readonly en: " · {images} images";
    };
    readonly "copy.doneScope": {
        readonly zh: "已复制 {pages} 页：{cjk} 字 {en} 词";
        readonly en: "Copied {pages} pages: {cjk} chars · {en} words";
    };
    readonly "export.making": {
        readonly zh: "生成长图…";
        readonly en: "Making the long image…";
    };
    readonly "export.readyTitle": {
        readonly zh: "长图好了：{n} 张";
        readonly en: "Long image ready: {n}";
    };
    readonly "export.readyMsg": {
        readonly zh: "{cjk} 字 {en} 词 · {pages} 页正文 · {images} 张图 · 共 {size}";
        readonly en: "{cjk} chars · {en} words · {pages} text pages · {images} images · {size} total";
    };
    readonly "export.tooTallTitle": {
        readonly zh: "长图太高了";
        readonly en: "The long image is too tall";
    };
    readonly "export.tooTallMsg": {
        readonly zh: "一整张约 {screens} 屏高（{cjk} 字），超过单张上限 {max} px（约 {maxScreens} 屏；再高手机相册 / 微信可能打不开）。切成几张？";
        readonly en: "One image would be about {screens} screens tall ({cjk} chars), past the single-image limit of {max} px (about {maxScreens} screens; taller images may not open in Photos / WeChat). Split how?";
    };
    readonly "export.sliceCap": {
        readonly zh: "切成 {n} 张（每张最多约 {s} 屏）";
        readonly en: "Split into {n} (≤ ~{s} screens each)";
    };
    readonly "export.sliceSocial": {
        readonly zh: "切成 {n} 张（每张约 3 屏，朋友圈 / 小红书）";
        readonly en: "Split into {n} (~3 screens each, for feeds)";
    };
    readonly "export.share": {
        readonly zh: "分享…";
        readonly en: "Share…";
    };
    readonly "export.download": {
        readonly zh: "下载";
        readonly en: "Download";
    };
    readonly "export.copyPng": {
        readonly zh: "复制到剪贴板";
        readonly en: "Copy to clipboard";
    };
    readonly "export.shared": {
        readonly zh: "已分享";
        readonly en: "Shared";
    };
    readonly "export.downloaded": {
        readonly zh: "已下载 {n} 张";
        readonly en: "Downloaded {n}";
    };
    readonly "export.downloadedName": {
        readonly zh: "已下载「{name}」";
        readonly en: "Downloaded “{name}”";
    };
    readonly "export.deliverFailed": {
        readonly zh: "分享 / 下载没成功：{e}";
        readonly en: "Share / download failed: {e}";
    };
    readonly "export.copied": {
        readonly zh: "已复制长图";
        readonly en: "Long image copied";
    };
    readonly "export.sliceLabel": {
        readonly zh: "{i} / {n}";
        readonly en: "{i} / {n}";
    };
    readonly "export.empty": {
        readonly zh: "没有可导出的内容";
        readonly en: "Nothing to export";
    };
    readonly "export.locked": {
        readonly zh: "已锁定，先解锁再导出";
        readonly en: "Locked — unlock first to export";
    };
    readonly "export.fmt.sealed": {
        readonly zh: "加密副本（整份）";
        readonly en: "Encrypted copy (whole)";
    };
    readonly "export.encryptedNote": {
        readonly zh: "这篇是加密的。「加密副本」出门还是密文，带口令可以导回；别的格式都是明文。";
        readonly en: "This is encrypted. The encrypted copy stays encrypted and can be imported back with the password; every other format is plain.";
    };
    readonly "export.plainNote": {
        readonly zh: "这是明文：这篇在小黑屋里是加密的，但这个文件谁拿到都能读。";
        readonly en: "This is plain: the draft is encrypted in the app, but anyone who gets this file can read it.";
    };
    readonly "export.sealedReadyTitle": {
        readonly zh: "加密副本好了";
        readonly en: "Encrypted copy ready";
    };
    readonly "export.sealedReadyMsg": {
        readonly zh: "{size}。没有口令打不开。要导回：拖到纸上，或者在书库选「打开本机的书」。";
        readonly en: "{size}. It cannot be opened without the password. To import it back, drop it on the page or use “open a local book” in the library.";
    };
    readonly "export.sealedNotSaved": {
        readonly zh: "还有字没存上，先等它存好再导出加密副本";
        readonly en: "Some text has not been saved yet. Wait for it before exporting the encrypted copy";
    };
    readonly "export.sealedFailed": {
        readonly zh: "这份拿不到加密的字节，没有导出";
        readonly en: "Could not get the encrypted bytes; nothing was exported";
    };
    readonly "edge.exportPlainNote": {
        readonly zh: "这本书是加密的：存进书库还是加密的；「下载一份」是明文，这个文件谁拿到都能读。";
        readonly en: "This book is encrypted: saved to the library it stays encrypted; “Download a copy” is plain, and anyone who gets that file can read it.";
    };
    readonly "import.sealedPwTitle": {
        readonly zh: "这个文件的口令";
        readonly en: "Password for this file";
    };
    readonly "import.sealedPwHint": {
        readonly zh: "「{name}」不是用现在的口令封的。输入当时的口令；导回后用现在的口令封。";
        readonly en: "“{name}” was not sealed with your current password. Enter the one it was sealed with; once imported it is sealed with your current password.";
    };
    readonly "import.sealedPwOk": {
        readonly zh: "导回";
        readonly en: "Import";
    };
    readonly "import.sealedDone": {
        readonly zh: "导回了「{name}」（加密）";
        readonly en: "Imported “{name}” (encrypted)";
    };
    readonly "export.failed": {
        readonly zh: "长图生成失败：{e}";
        readonly en: "Long image failed: {e}";
    };
    readonly "img.isCover": {
        readonly zh: "当前封面";
        readonly en: "Current cover";
    };
    readonly "edge.toMarkdown": {
        readonly zh: "改成 Markdown 页";
        readonly en: "Turn into a Markdown page";
    };
    readonly "edge.toPlain": {
        readonly zh: "改回纯文本页";
        readonly en: "Turn back into a plain text page";
    };
    readonly "edge.toMarkdownDone": {
        readonly zh: "「{name}」改成 Markdown 页了（字没动）";
        readonly en: "“{name}” is now a Markdown page (text unchanged)";
    };
    readonly "edge.toPlainDone": {
        readonly zh: "「{name}」改回纯文本页了（字没动）";
        readonly en: "“{name}” is a plain text page again (text unchanged)";
    };
    readonly "draft.toMarkdown": {
        readonly zh: "改成 Markdown 稿";
        readonly en: "Turn into a Markdown draft";
    };
    readonly "draft.toPlain": {
        readonly zh: "改回纯文本稿";
        readonly en: "Turn back into a plain text draft";
    };
    readonly "draft.toMarkdownDone": {
        readonly zh: "「{name}」改成 Markdown 稿了（字没动）";
        readonly en: "“{name}” is now a Markdown draft (text unchanged)";
    };
    readonly "draft.toPlainDone": {
        readonly zh: "「{name}」改回纯文本稿了（字没动）";
        readonly en: "“{name}” is a plain text draft again (text unchanged)";
    };
    readonly "draft.convertFailed": {
        readonly zh: "没改成，这一篇还是原来的样子";
        readonly en: "Couldn't change it; the draft stays as it was";
    };
    readonly "edge.newMarkdown": {
        readonly zh: "Markdown 页";
        readonly en: "Markdown page";
    };
    readonly "edge.hide": {
        readonly zh: "隐藏（不出门）";
        readonly en: "Hide (keep out of exports)";
    };
    readonly "edge.unhide": {
        readonly zh: "取消隐藏";
        readonly en: "Unhide";
    };
    readonly "edge.hiddenTip": {
        readonly zh: "隐藏：这一页和它的子节不出门（导出 / 长图 / 字数）";
        readonly en: "Hidden: this page and its children stay out of exports and word counts";
    };
    readonly "edge.hiddenBy": {
        readonly zh: "由「{name}」隐藏，到那一页取消";
        readonly en: "Hidden by “{name}” — unhide it there";
    };
    readonly "edge.hiddenDone": {
        readonly zh: "已隐藏「{name}」（连同子节不出门）";
        readonly en: "Hidden “{name}” (with its children)";
    };
    readonly "edge.unhiddenDone": {
        readonly zh: "「{name}」已取消隐藏";
        readonly en: "“{name}” is visible again";
    };
    readonly "txt.readyTitle": {
        readonly zh: "TXT 好了：{pages} 页正文";
        readonly en: "TXT ready: {pages} text pages";
    };
    readonly "txt.readyMsg": {
        readonly zh: "{cjk} 字 {en} 词 · {size}";
        readonly en: "{cjk} chars · {en} words · {size}";
    };
    readonly "txt.readyTree": {
        readonly zh: "。markdown 格式：页名按目录层级写成 # / ## / ### 标题，正文跟在后面；不带图片";
        readonly en: ". Markdown: page names become # / ## / ### headings by their place in the tree, each followed by its text; no images";
    };
    readonly "pdf.making": {
        readonly zh: "生成 PDF…";
        readonly en: "Making the PDF…";
    };
    readonly "pdf.readyTitle": {
        readonly zh: "PDF 好了：{pages} 页";
        readonly en: "PDF ready: {pages} pages";
    };
    readonly "pdf.readyMsg": {
        readonly zh: "{cjk} 字 {en} 词 · {size} · 字体 {font}";
        readonly en: "{cjk} chars · {en} words · {size} · font {font}";
    };
    readonly "pdf.readyMissing": {
        readonly zh: "{n} 个字这款字体里没有，印成了方框：{chars}";
        readonly en: "{n} characters are not in this font and print as boxes: {chars}";
    };
    readonly "pdf.fontTitle": {
        readonly zh: "PDF 要嵌一款字体";
        readonly en: "A PDF needs an embedded font";
    };
    readonly "pdf.fontMsg": {
        readonly zh: "内置字体还没装。先选一个本机的 TrueType 字体文件（.ttf）——这次打开期间一直用它；字体只在你的设备上读，不上传、不保存。";
        readonly en: "The built-in font isn’t installed yet. Pick a TrueType font file (.ttf) from this device — it’s used until you close the app; the font is only read on your device, never uploaded or stored.";
    };
    readonly "pdf.fontPick": {
        readonly zh: "选字体文件…";
        readonly en: "Choose a font file…";
    };
    readonly "pdf.fontBad": {
        readonly zh: "这个字体文件用不了：要 TrueType 轮廓的 .ttf（不支持 .otf / CFF）";
        readonly en: "This font file can’t be used: a TrueType-outline .ttf is required (.otf / CFF is not supported)";
    };
    readonly "pdf.failed": {
        readonly zh: "PDF 生成失败：{e}";
        readonly en: "PDF failed: {e}";
    };
    readonly "kin.parentTitle": {
        readonly zh: "回到上一级：{name}";
        readonly en: "Up to “{name}”";
    };
    readonly "gal.aria": {
        readonly zh: "书库";
        readonly en: "Library";
    };
    readonly "gal.title": {
        readonly zh: "书库";
        readonly en: "Library";
    };
    readonly "gal.editedAt": {
        readonly zh: "上次编辑 {time}";
        readonly en: "Last edited {time}";
    };
    readonly "gal.back": {
        readonly zh: "回到编辑器";
        readonly en: "Back to editor";
    };
    readonly "gal.new": {
        readonly zh: "新建";
        readonly en: "New";
    };
    readonly "gal.trash": {
        readonly zh: "回收站";
        readonly en: "Trash";
    };
    readonly "gal.settings": {
        readonly zh: "设置";
        readonly en: "Settings";
    };
    readonly "gal.trashBack": {
        readonly zh: "回到文件";
        readonly en: "Back to files";
    };
    readonly "gal.aside": {
        readonly zh: "回收站和备份箱";
        readonly en: "Trash and backups";
    };
    readonly "gal.backup": {
        readonly zh: "备份箱";
        readonly en: "Backups";
    };
    readonly "gal.empty": {
        readonly zh: "清空";
        readonly en: "Empty";
    };
    readonly "gal.emptyTrash": {
        readonly zh: "清空回收站";
        readonly en: "Empty trash";
    };
    readonly "gal.emptyBackup": {
        readonly zh: "清空备份箱";
        readonly en: "Empty backups";
    };
    readonly "gal.emptyWhich": {
        readonly zh: "清空哪一端";
        readonly en: "Empty which side";
    };
    readonly "gal.emptyLocal": {
        readonly zh: "只清本机";
        readonly en: "Local only";
    };
    readonly "gal.emptyCloud": {
        readonly zh: "只清云端";
        readonly en: "Cloud only";
    };
    readonly "gal.emptyBoth": {
        readonly zh: "两端都清";
        readonly en: "Both";
    };
    readonly "galx.emptyNone": {
        readonly zh: "还没有稿。点「新建」开始写，或打开本机的书。";
        readonly en: "No documents yet. Tap New to start writing, or open a local book.";
    };
    readonly "galx.emptyFolder": {
        readonly zh: "「{f}」是空的";
        readonly en: "“{f}” is empty";
    };
    readonly "galx.emptyTrash": {
        readonly zh: "回收站是空的";
        readonly en: "Trash is empty";
    };
    readonly "galx.firstFrameFailed": {
        readonly zh: "书库读取失败（详见诊断日志）";
        readonly en: "Library failed to load (see diagnostics)";
    };
    readonly "galx.firstFrameTimeout": {
        readonly zh: "书库读取超时：本地存储没有响应";
        readonly en: "Library timed out: local storage did not respond";
    };
    readonly "galx.openActive": {
        readonly zh: "这篇正开着——先回到书库再{verb}";
        readonly en: "This one is open — go back to the library first, then {verb}";
    };
    readonly "galx.folderNeedSignin": {
        readonly zh: "书库离线（未登录或权限失效），无法新建文件夹";
        readonly en: "Library is offline (not signed in or access expired); cannot create a folder";
    };
    readonly "galx.quotaCritical": {
        readonly zh: "本地存储 {pct}% 已满——立即去书库卸载不常用的稿";
        readonly en: "Local storage is {pct}% full — unload rarely used documents from the library now";
    };
    readonly "edge.orphans": {
        readonly zh: "孤儿页 · {n}";
        readonly en: "Orphans · {n}";
    };
    readonly "edge.orphansTitle": {
        readonly zh: "孤儿页";
        readonly en: "Orphan pages";
    };
    readonly "edge.orphansHint": {
        readonly zh: "废弃的页，和没有任何页指向、也不在主干里的散页。选一页：打开、归入主干、废弃或彻底删除。";
        readonly en: "Discarded pages, and loose pages nothing points to. Pick one to open, move into the trunk, discard, or delete for good.";
    };
    readonly "edge.orphansPh": {
        readonly zh: "搜索孤儿页";
        readonly en: "Search orphans";
    };
    readonly "edge.orphanDiscarded": {
        readonly zh: "废弃";
        readonly en: "discarded";
    };
    readonly "edge.orphanLoose": {
        readonly zh: "散页";
        readonly en: "loose";
    };
    readonly "edge.orphanOpen": {
        readonly zh: "打开";
        readonly en: "Open";
    };
    readonly "img.pasteAddTitle": {
        readonly zh: "把 {n} 张图片加成新页？";
        readonly en: "Add {n} image(s) as new pages?";
    };
    readonly "img.pasteAddMsg": {
        readonly zh: "会作为当前页的子节加进书里。要放进参考窗的话，先点一下参考窗再粘贴。";
        readonly en: "They will be added under the current page. To put them in the reference window instead, click the window first, then paste.";
    };
    readonly "fig.autoName": {
        readonly zh: "图{n}";
        readonly en: "fig{n}";
    };
    readonly "fig.insert": {
        readonly zh: "正文里插图…";
        readonly en: "Insert picture…";
    };
    readonly "fig.notHere": {
        readonly zh: "公式里还放不了图，光标先回到正文";
        readonly en: "Pictures can't go inside a formula yet; move the caret back to the text";
    };
    readonly "fig.sizeTitle": {
        readonly zh: "这张图放多大？";
        readonly en: "What size?";
    };
    readonly "fig.sizeMany": {
        readonly zh: "{n} 张图";
        readonly en: "{n} pictures";
    };
    readonly "fig.toShort": {
        readonly zh: "短边缩到 {n}";
        readonly en: "Short edge {n}";
    };
    readonly "fig.asIs": {
        readonly zh: "原样";
        readonly en: "As is";
    };
    readonly "fig.custom": {
        readonly zh: "自己定…";
        readonly en: "Custom…";
    };
    readonly "fig.customTitle": {
        readonly zh: "短边多少像素";
        readonly en: "Short edge in pixels";
    };
    readonly "fig.customHint": {
        readonly zh: "只缩小，不放大。下次默认用这个数。";
        readonly en: "Only shrinks, never enlarges. Becomes the default next time.";
    };
    readonly "fig.customBad": {
        readonly zh: "要填 16 以上的整数";
        readonly en: "Enter a whole number, 16 or more";
    };
    readonly "fig.added": {
        readonly zh: "放进来了：{name} · {w}×{h} · {size}";
        readonly en: "Added {name} · {w}×{h} · {size}";
    };
    readonly "fig.addedMany": {
        readonly zh: "放进来 {n} 张图";
        readonly en: "Added {n} pictures";
    };
    readonly "fig.twin": {
        readonly zh: "和「{name}」完全相同，用的是同一张";
        readonly en: "Identical to “{name}”; reusing it";
    };
    readonly "fig.alike": {
        readonly zh: "「{a}」和「{b}」像是同一张，两张都留着";
        readonly en: "“{a}” looks like “{b}”; both are kept";
    };
    readonly "fig.row": {
        readonly zh: "配图 {n}";
        readonly en: "Pictures · {n}";
    };
    readonly "fig.rowTip": {
        readonly zh: "正文里用着的图。点开逐张看";
        readonly en: "Pictures used in the text. Click to list them";
    };
    readonly "fig.loose": {
        readonly zh: "正文里没用到的图";
        readonly en: "Pictures not used in the text";
    };
    readonly "fig.clipboard": {
        readonly zh: "读不到剪贴板里的图：{e}";
        readonly en: "Can't read the picture on the clipboard: {e}";
    };
    readonly "fig.lift": {
        readonly zh: "单篇稿里放不下图。变成书以后，图就放在光标那儿。原稿留在书库里。";
        readonly en: "A single draft can't hold pictures. Once it is a book, the picture goes in at the caret. The original draft stays in the library.";
    };
    readonly "board.title": {
        readonly zh: "白板";
        readonly en: "Whiteboard";
    };
    readonly "board.insert": {
        readonly zh: "正文里插白板";
        readonly en: "Insert whiteboard";
    };
    readonly "board.autoName": {
        readonly zh: "白板{n}";
        readonly en: "board{n}";
    };
    readonly "board.open": {
        readonly zh: "打开白板";
        readonly en: "Open whiteboard";
    };
    readonly "board.openTip": {
        readonly zh: "点开接着画";
        readonly en: "Click to keep drawing";
    };
    readonly "board.behind": {
        readonly zh: "有几笔还没画进图里，点开再点「完成」就补上";
        readonly en: "Some strokes aren't in the picture yet. Open it and press Done";
    };
    readonly "board.done": {
        readonly zh: "完成";
        readonly en: "Done";
    };
    readonly "board.doneTip": {
        readonly zh: "完成（Esc）";
        readonly en: "Done (Esc)";
    };
    readonly "board.pen": {
        readonly zh: "笔（P）";
        readonly en: "Pen (P)";
    };
    readonly "board.eraser": {
        readonly zh: "橡皮（E）";
        readonly en: "Eraser (E)";
    };
    readonly "board.select": {
        readonly zh: "套索：圈起来能挪、复制、删（S）";
        readonly en: "Lasso: circle to move, copy or delete (S)";
    };
    readonly "board.text": {
        readonly zh: "文字：拖一个框，$…$ 里写公式，回车写完（T）";
        readonly en: "Text: drag a box, write formulas in $…$, Enter to finish (T)";
    };
    readonly "board.hand": {
        readonly zh: "平移（H，或者按住空格拖）";
        readonly en: "Pan (H, or hold Space and drag)";
    };
    readonly "board.ink": {
        readonly zh: "墨色";
        readonly en: "Ink";
    };
    readonly "board.red": {
        readonly zh: "红";
        readonly en: "Red";
    };
    readonly "board.blue": {
        readonly zh: "蓝";
        readonly en: "Blue";
    };
    readonly "board.green": {
        readonly zh: "绿";
        readonly en: "Green";
    };
    readonly "board.thin": {
        readonly zh: "细";
        readonly en: "Thin";
    };
    readonly "board.medium": {
        readonly zh: "中";
        readonly en: "Medium";
    };
    readonly "board.thick": {
        readonly zh: "粗";
        readonly en: "Thick";
    };
    readonly "board.undo": {
        readonly zh: "撤销（Ctrl+Z）";
        readonly en: "Undo (Ctrl+Z)";
    };
    readonly "board.redo": {
        readonly zh: "重做（Ctrl+Y）";
        readonly en: "Redo (Ctrl+Y)";
    };
    readonly "board.copy": {
        readonly zh: "复制选中的（Ctrl+D）";
        readonly en: "Duplicate selection (Ctrl+D)";
    };
    readonly "board.delete": {
        readonly zh: "删掉选中的（Delete）";
        readonly en: "Delete selection (Delete)";
    };
    readonly "board.fit": {
        readonly zh: "回到写过的地方（0）";
        readonly en: "Back to what's drawn (0)";
    };
    readonly "board.finger": {
        readonly zh: "手指也能写";
        readonly en: "Draw with a finger";
    };
    readonly "board.textPlaceholder": {
        readonly zh: "打字，$…$ 里是公式";
        readonly en: "Type; $…$ makes a formula";
    };
    readonly "board.lift": {
        readonly zh: "单篇稿里放不下白板。变成书以后，白板就放在光标那儿。原稿留在书库里。";
        readonly en: "A single draft can't hold a whiteboard. Once it is a book, the whiteboard goes in at the caret. The original draft stays in the library.";
    };
    readonly "board.failed": {
        readonly zh: "白板没打开：{e}";
        readonly en: "Couldn't open the whiteboard: {e}";
    };
    readonly "board.libFailed": {
        readonly zh: "公式要用的部件没取到，照原文显示：{e}";
        readonly en: "Couldn't load the formula parts; showing the source: {e}";
    };
    readonly "board.unreadable": {
        readonly zh: "这块白板的原稿读不了，图还在，没有动它";
        readonly en: "Can't read this whiteboard's strokes. The picture is untouched";
    };
    readonly "board.diverged": {
        readonly zh: "别的设备也改过这块白板，这边的另存成「{name}」，两块都在";
        readonly en: "Another device also changed this whiteboard. This copy is saved as “{name}”; both are kept";
    };
    readonly "board.gone": {
        readonly zh: "这块白板已经不在书里了";
        readonly en: "This whiteboard is no longer in the book";
    };
    readonly "board.drawFailed": {
        readonly zh: "笔迹存好了，图没画成：{e}";
        readonly en: "The strokes are saved, but the picture wasn't redrawn: {e}";
    };
    readonly "board.skipped": {
        readonly zh: "有 {n} 块文字没画进图里，原稿里还在";
        readonly en: "{n} text blocks aren't in the picture; they are still on the whiteboard";
    };
    readonly "board.stuckTitle": {
        readonly zh: "这几笔现在存不进去";
        readonly en: "These strokes can't be saved right now";
    };
    readonly "board.stuckMsg": {
        readonly zh: "书现在不能改（刚锁上，或者正在换成云端的新版）。可以先不关，等一会儿再点「完成」。";
        readonly en: "The book can't be changed at the moment (just locked, or being replaced by the cloud version). You can keep the whiteboard open and press Done later.";
    };
    readonly "board.stuckOk": {
        readonly zh: "不要这几笔，关掉";
        readonly en: "Discard them and close";
    };
    readonly "img.pasteAddOk": {
        readonly zh: "加成新页";
        readonly en: "Add as pages";
    };
    readonly "ref.title": {
        readonly zh: "参考窗";
        readonly en: "Reference window";
    };
    readonly "ref.temporary": {
        readonly zh: "临时参考：不存进稿子，刷新页面就没了";
        readonly en: "Temporary references: not saved with the draft, gone after a reload";
    };
    readonly "ref.sendToRef": {
        readonly zh: "发到参考窗";
        readonly en: "Send to reference window";
    };
    readonly "ref.load": {
        readonly zh: "导入文件…";
        readonly en: "Import file…";
    };
    readonly "ref.paste": {
        readonly zh: "粘贴";
        readonly en: "Paste";
    };
    readonly "ref.oneToOne": {
        readonly zh: "原大";
        readonly en: "Actual size";
    };
    readonly "ref.delete": {
        readonly zh: "删除这张";
        readonly en: "Remove this card";
    };
    readonly "ref.deleteConfirm": {
        readonly zh: "确认删除";
        readonly en: "Confirm remove";
    };
    readonly "ref.closeWin": {
        readonly zh: "关闭参考窗";
        readonly en: "Close reference window";
    };
    readonly "ref.minimize": {
        readonly zh: "缩成小图标";
        readonly en: "Minimize to icon";
    };
    readonly "ref.restore": {
        readonly zh: "点一下恢复，按住拖动挪位置";
        readonly en: "Tap to restore, drag to move";
    };
    readonly "ref.ram": {
        readonly zh: "只放内存（不存进书里）";
        readonly en: "Keep in memory only (not saved in the book)";
    };
    readonly "ref.ramMissing": {
        readonly zh: "只在内存里，没存进书里——把这个文件拖进来，或者点 ＋ 重新导入，就补回这里";
        readonly en: "Kept in memory only, not saved — drop the file in or re-import with ＋ to put it back here";
    };
    readonly "ref.prev": {
        readonly zh: "上一张";
        readonly en: "Previous";
    };
    readonly "ref.next": {
        readonly zh: "下一张";
        readonly en: "Next";
    };
    readonly "ref.prevFrame": {
        readonly zh: "上一帧";
        readonly en: "Previous frame";
    };
    readonly "ref.nextFrame": {
        readonly zh: "下一帧";
        readonly en: "Next frame";
    };
    readonly "ref.newerMinor": {
        readonly zh: "参考窗的内容是更新版本写的；这版没有的功能保存时不丢，只是看不到";
        readonly en: "The reference panel was saved by a newer version; features this version lacks are kept on save, just not shown";
    };
    readonly "ref.menu": {
        readonly zh: "参考窗菜单";
        readonly en: "Reference menu";
    };
    readonly "ref.move": {
        readonly zh: "点一下缩成小图标，按住拖动挪位置";
        readonly en: "Tap to minimize, drag to move";
    };
    readonly "ref.resize": {
        readonly zh: "调整大小";
        readonly en: "Resize";
    };
    readonly "ref.moveEarlier": {
        readonly zh: "往前挪一位";
        readonly en: "Move earlier";
    };
    readonly "ref.moveLater": {
        readonly zh: "往后挪一位";
        readonly en: "Move later";
    };
    readonly "ref.jump": {
        readonly zh: "跳到…";
        readonly en: "Jump to…";
    };
    readonly "ref.kindImage": {
        readonly zh: "图片";
        readonly en: "Image";
    };
    readonly "ref.kindText": {
        readonly zh: "文字";
        readonly en: "Text";
    };
    readonly "ref.linkMissing": {
        readonly zh: "这一页已不在书里";
        readonly en: "This page is no longer in the book";
    };
    readonly "ref.unsupported": {
        readonly zh: "「{name}」不是图片或文字，参考窗放不下";
        readonly en: "“{name}” is not an image or text; the reference window can't show it";
    };
    readonly "ref.importFailed": {
        readonly zh: "「{name}」导入失败";
        readonly en: "Failed to import “{name}”";
    };
    readonly "ref.imported": {
        readonly zh: "已加入参考窗（{n}）";
        readonly en: "Added to reference window ({n})";
    };
    readonly "ref.pasteEmpty": {
        readonly zh: "剪贴板里没有图片或文字";
        readonly en: "No image or text on the clipboard";
    };
    readonly "ref.tooNew": {
        readonly zh: "参考窗是新版本写的（清单 v{file}，本机只认到 v{lib}）：原样保留，本机不显示也不改";
        readonly en: "References were written by a newer version (manifest v{file}, this build reads up to v{lib}): kept untouched, not shown or edited here";
    };
};
