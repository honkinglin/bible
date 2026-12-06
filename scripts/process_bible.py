"""
圣经经文预处理脚本：把 raw_data/ 里的原始译本合并成前端使用的分卷 JSON。

用法:
    python3 scripts/process_bible.py                     # 只生成公有领域译本（可公开部署）
    python3 scripts/process_bible.py --include-licensed  # 额外加入有版权的译本（仅限本地自用）

输出:
    public/data/books.json          66 卷元数据
    public/data/translations.json   本次生成包含的译本列表
    public/data/bible/<bookId>.json 每卷经文，每节形如 {"verse": 1, "zh_cuv": "...", "en_bsb": "..."}
"""
import argparse
import json
import os
import re
import shutil

# 66 卷书的标准元数据（全称、简称、英文名、分类）
BIBLE_BOOKS_META = [
    # 旧约 39 卷
    {"id": "genesis", "nameZh": "创世记", "shortZh": "创", "nameEn": "Genesis", "shortEn": "Gen", "testament": "OT", "categoryZh": "摩西五经", "categoryEn": "Pentateuch"},
    {"id": "exodus", "nameZh": "出埃及记", "shortZh": "出", "nameEn": "Exodus", "shortEn": "Exo", "testament": "OT", "categoryZh": "摩西五经", "categoryEn": "Pentateuch"},
    {"id": "leviticus", "nameZh": "利未记", "shortZh": "利", "nameEn": "Leviticus", "shortEn": "Lev", "testament": "OT", "categoryZh": "摩西五经", "categoryEn": "Pentateuch"},
    {"id": "numbers", "nameZh": "民数记", "shortZh": "民", "nameEn": "Numbers", "shortEn": "Num", "testament": "OT", "categoryZh": "摩西五经", "categoryEn": "Pentateuch"},
    {"id": "deuteronomy", "nameZh": "申命记", "shortZh": "申", "nameEn": "Deuteronomy", "shortEn": "Deu", "testament": "OT", "categoryZh": "摩西五经", "categoryEn": "Pentateuch"},
    {"id": "joshua", "nameZh": "约书亚记", "shortZh": "书", "nameEn": "Joshua", "shortEn": "Jos", "testament": "OT", "categoryZh": "历史书", "categoryEn": "Historical Books"},
    {"id": "judges", "nameZh": "士师记", "shortZh": "士", "nameEn": "Judges", "shortEn": "Jdg", "testament": "OT", "categoryZh": "历史书", "categoryEn": "Historical Books"},
    {"id": "ruth", "nameZh": "路得记", "shortZh": "得", "nameEn": "Ruth", "shortEn": "Rut", "testament": "OT", "categoryZh": "历史书", "categoryEn": "Historical Books"},
    {"id": "1samuel", "nameZh": "撒母耳记上", "shortZh": "撒上", "nameEn": "1 Samuel", "shortEn": "1Sa", "testament": "OT", "categoryZh": "历史书", "categoryEn": "Historical Books"},
    {"id": "2samuel", "nameZh": "撒母耳记下", "shortZh": "撒下", "nameEn": "2 Samuel", "shortEn": "2Sa", "testament": "OT", "categoryZh": "历史书", "categoryEn": "Historical Books"},
    {"id": "1kings", "nameZh": "列王纪上", "shortZh": "王上", "nameEn": "1 Kings", "shortEn": "1Ki", "testament": "OT", "categoryZh": "历史书", "categoryEn": "Historical Books"},
    {"id": "2kings", "nameZh": "列王纪下", "shortZh": "王下", "nameEn": "2 Kings", "shortEn": "2Ki", "testament": "OT", "categoryZh": "历史书", "categoryEn": "Historical Books"},
    {"id": "1chronicles", "nameZh": "历代志上", "shortZh": "代上", "nameEn": "1 Chronicles", "shortEn": "1Ch", "testament": "OT", "categoryZh": "历史书", "categoryEn": "Historical Books"},
    {"id": "2chronicles", "nameZh": "历代志下", "shortZh": "代下", "nameEn": "2 Chronicles", "shortEn": "2Ch", "testament": "OT", "categoryZh": "历史书", "categoryEn": "Historical Books"},
    {"id": "ezra", "nameZh": "以斯拉记", "shortZh": "拉", "nameEn": "Ezra", "shortEn": "Ezr", "testament": "OT", "categoryZh": "历史书", "categoryEn": "Historical Books"},
    {"id": "nehemiah", "nameZh": "尼希米记", "shortZh": "尼", "nameEn": "Nehemiah", "shortEn": "Neh", "testament": "OT", "categoryZh": "历史书", "categoryEn": "Historical Books"},
    {"id": "esther", "nameZh": "以斯帖记", "shortZh": "斯", "nameEn": "Esther", "shortEn": "Est", "testament": "OT", "categoryZh": "历史书", "categoryEn": "Historical Books"},
    {"id": "job", "nameZh": "约伯记", "shortZh": "伯", "nameEn": "Job", "shortEn": "Job", "testament": "OT", "categoryZh": "诗歌·智慧书", "categoryEn": "Poetry & Wisdom"},
    {"id": "psalms", "nameZh": "诗篇", "shortZh": "诗", "nameEn": "Psalms", "shortEn": "Psa", "testament": "OT", "categoryZh": "诗歌·智慧书", "categoryEn": "Poetry & Wisdom"},
    {"id": "proverbs", "nameZh": "箴言", "shortZh": "箴", "nameEn": "Proverbs", "shortEn": "Pro", "testament": "OT", "categoryZh": "诗歌·智慧书", "categoryEn": "Poetry & Wisdom"},
    {"id": "ecclesiastes", "nameZh": "传道书", "shortZh": "传", "nameEn": "Ecclesiastes", "shortEn": "Ecc", "testament": "OT", "categoryZh": "诗歌·智慧书", "categoryEn": "Poetry & Wisdom"},
    {"id": "songofsongs", "nameZh": "雅歌", "shortZh": "歌", "nameEn": "Song of Songs", "shortEn": "Sng", "testament": "OT", "categoryZh": "诗歌·智慧书", "categoryEn": "Poetry & Wisdom"},
    {"id": "isaiah", "nameZh": "以赛亚书", "shortZh": "赛", "nameEn": "Isaiah", "shortEn": "Isa", "testament": "OT", "categoryZh": "大先知书", "categoryEn": "Major Prophets"},
    {"id": "jeremiah", "nameZh": "耶利米书", "shortZh": "耶", "nameEn": "Jeremiah", "shortEn": "Jer", "testament": "OT", "categoryZh": "大先知书", "categoryEn": "Major Prophets"},
    {"id": "lamentations", "nameZh": "耶利米哀歌", "shortZh": "哀", "nameEn": "Lamentations", "shortEn": "Lam", "testament": "OT", "categoryZh": "大先知书", "categoryEn": "Major Prophets"},
    {"id": "ezekiel", "nameZh": "以西结书", "shortZh": "结", "nameEn": "Ezekiel", "shortEn": "Ezk", "testament": "OT", "categoryZh": "大先知书", "categoryEn": "Major Prophets"},
    {"id": "daniel", "nameZh": "但以理书", "shortZh": "但", "nameEn": "Daniel", "shortEn": "Dan", "testament": "OT", "categoryZh": "大先知书", "categoryEn": "Major Prophets"},
    {"id": "hosea", "nameZh": "何西阿书", "shortZh": "何", "nameEn": "Hosea", "shortEn": "Hos", "testament": "OT", "categoryZh": "小先知书", "categoryEn": "Minor Prophets"},
    {"id": "joel", "nameZh": "约珥书", "shortZh": "珥", "nameEn": "Joel", "shortEn": "Jol", "testament": "OT", "categoryZh": "小先知书", "categoryEn": "Minor Prophets"},
    {"id": "amos", "nameZh": "阿摩司书", "shortZh": "摩", "nameEn": "Amos", "shortEn": "Amo", "testament": "OT", "categoryZh": "小先知书", "categoryEn": "Minor Prophets"},
    {"id": "obadiah", "nameZh": "俄巴底亚书", "shortZh": "俄", "nameEn": "Obadiah", "shortEn": "Oba", "testament": "OT", "categoryZh": "小先知书", "categoryEn": "Minor Prophets"},
    {"id": "jonah", "nameZh": "约拿书", "shortZh": "拿", "nameEn": "Jonah", "shortEn": "Jon", "testament": "OT", "categoryZh": "小先知书", "categoryEn": "Minor Prophets"},
    {"id": "micah", "nameZh": "弥迦书", "shortZh": "弥", "nameEn": "Micah", "shortEn": "Mic", "testament": "OT", "categoryZh": "小先知书", "categoryEn": "Minor Prophets"},
    {"id": "nahum", "nameZh": "那鸿书", "shortZh": "鸿", "nameEn": "Nahum", "shortEn": "Nam", "testament": "OT", "categoryZh": "小先知书", "categoryEn": "Minor Prophets"},
    {"id": "habakkuk", "nameZh": "哈巴谷书", "shortZh": "哈", "nameEn": "Habakkuk", "shortEn": "Hab", "testament": "OT", "categoryZh": "小先知书", "categoryEn": "Minor Prophets"},
    {"id": "zephaniah", "nameZh": "西番雅书", "shortZh": "番", "nameEn": "Zephaniah", "shortEn": "Zep", "testament": "OT", "categoryZh": "小先知书", "categoryEn": "Minor Prophets"},
    {"id": "haggai", "nameZh": "哈该书", "shortZh": "该", "nameEn": "Haggai", "shortEn": "Hag", "testament": "OT", "categoryZh": "小先知书", "categoryEn": "Minor Prophets"},
    {"id": "zechariah", "nameZh": "撒迦利亚书", "shortZh": "亚", "nameEn": "Zechariah", "shortEn": "Zec", "testament": "OT", "categoryZh": "小先知书", "categoryEn": "Minor Prophets"},
    {"id": "malachi", "nameZh": "玛拉基书", "shortZh": "玛", "nameEn": "Malachi", "shortEn": "Mal", "testament": "OT", "categoryZh": "小先知书", "categoryEn": "Minor Prophets"},

    # 新约 27 卷
    {"id": "matthew", "nameZh": "马太福音", "shortZh": "太", "nameEn": "Matthew", "shortEn": "Mat", "testament": "NT", "categoryZh": "四福音书", "categoryEn": "Gospels"},
    {"id": "mark", "nameZh": "马可福音", "shortZh": "可", "nameEn": "Mark", "shortEn": "Mrk", "testament": "NT", "categoryZh": "四福音书", "categoryEn": "Gospels"},
    {"id": "luke", "nameZh": "路加福音", "shortZh": "路", "nameEn": "Luke", "shortEn": "Luk", "testament": "NT", "categoryZh": "四福音书", "categoryEn": "Gospels"},
    {"id": "john", "nameZh": "约翰福音", "shortZh": "约", "nameEn": "John", "shortEn": "Jhn", "testament": "NT", "categoryZh": "四福音书", "categoryEn": "Gospels"},
    {"id": "acts", "nameZh": "使徒行传", "shortZh": "徒", "nameEn": "Acts", "shortEn": "Act", "testament": "NT", "categoryZh": "教会历史", "categoryEn": "Church History"},
    {"id": "romans", "nameZh": "罗马书", "shortZh": "罗", "nameEn": "Romans", "shortEn": "Rom", "testament": "NT", "categoryZh": "保罗书信", "categoryEn": "Pauline Epistles"},
    {"id": "1corinthians", "nameZh": "哥林多前书", "shortZh": "林前", "nameEn": "1 Corinthians", "shortEn": "1Co", "testament": "NT", "categoryZh": "保罗书信", "categoryEn": "Pauline Epistles"},
    {"id": "2corinthians", "nameZh": "哥林多后书", "shortZh": "林后", "nameEn": "2 Corinthians", "shortEn": "2Co", "testament": "NT", "categoryZh": "保罗书信", "categoryEn": "Pauline Epistles"},
    {"id": "galatians", "nameZh": "加拉太书", "shortZh": "加", "nameEn": "Galatians", "shortEn": "Gal", "testament": "NT", "categoryZh": "保罗书信", "categoryEn": "Pauline Epistles"},
    {"id": "ephesians", "nameZh": "以弗所书", "shortZh": "弗", "nameEn": "Ephesians", "shortEn": "Eph", "testament": "NT", "categoryZh": "保罗书信", "categoryEn": "Pauline Epistles"},
    {"id": "philippians", "nameZh": "腓立比书", "shortZh": "腓", "nameEn": "Philippians", "shortEn": "Php", "testament": "NT", "categoryZh": "保罗书信", "categoryEn": "Pauline Epistles"},
    {"id": "colossians", "nameZh": "歌罗西书", "shortZh": "西", "nameEn": "Colossians", "shortEn": "Col", "testament": "NT", "categoryZh": "保罗书信", "categoryEn": "Pauline Epistles"},
    {"id": "1thessalonians", "nameZh": "帖撒罗尼迦前书", "shortZh": "帖前", "nameEn": "1 Thessalonians", "shortEn": "1Th", "testament": "NT", "categoryZh": "保罗书信", "categoryEn": "Pauline Epistles"},
    {"id": "2thessalonians", "nameZh": "帖撒罗尼迦后书", "shortZh": "帖后", "nameEn": "2 Thessalonians", "shortEn": "2Th", "testament": "NT", "categoryZh": "保罗书信", "categoryEn": "Pauline Epistles"},
    {"id": "1timothy", "nameZh": "提摩太前书", "shortZh": "提前", "nameEn": "1 Timothy", "shortEn": "1Ti", "testament": "NT", "categoryZh": "保罗书信", "categoryEn": "Pauline Epistles"},
    {"id": "2timothy", "nameZh": "提摩太后书", "shortZh": "提后", "nameEn": "2 Timothy", "shortEn": "2Ti", "testament": "NT", "categoryZh": "保罗书信", "categoryEn": "Pauline Epistles"},
    {"id": "titus", "nameZh": "提多书", "shortZh": "多", "nameEn": "Titus", "shortEn": "Tit", "testament": "NT", "categoryZh": "保罗书信", "categoryEn": "Pauline Epistles"},
    {"id": "philemon", "nameZh": "腓利门书", "shortZh": "门", "nameEn": "Philemon", "shortEn": "Phm", "testament": "NT", "categoryZh": "保罗书信", "categoryEn": "Pauline Epistles"},
    {"id": "hebrews", "nameZh": "希伯来书", "shortZh": "来", "nameEn": "Hebrews", "shortEn": "Heb", "testament": "NT", "categoryZh": "普通书信", "categoryEn": "General Epistles"},
    {"id": "james", "nameZh": "雅各书", "shortZh": "雅", "nameEn": "James", "shortEn": "Jas", "testament": "NT", "categoryZh": "普通书信", "categoryEn": "General Epistles"},
    {"id": "1peter", "nameZh": "彼得前书", "shortZh": "彼前", "nameEn": "1 Peter", "shortEn": "1Pe", "testament": "NT", "categoryZh": "普通书信", "categoryEn": "General Epistles"},
    {"id": "2peter", "nameZh": "彼得后书", "shortZh": "彼后", "nameEn": "2 Peter", "shortEn": "2Pe", "testament": "NT", "categoryZh": "普通书信", "categoryEn": "General Epistles"},
    {"id": "1john", "nameZh": "约翰一书", "shortZh": "约一", "nameEn": "1 John", "shortEn": "1Jn", "testament": "NT", "categoryZh": "普通书信", "categoryEn": "General Epistles"},
    {"id": "2john", "nameZh": "约翰二书", "shortZh": "约二", "nameEn": "2 John", "shortEn": "2Jn", "testament": "NT", "categoryZh": "普通书信", "categoryEn": "General Epistles"},
    {"id": "3john", "nameZh": "约翰三书", "shortZh": "约三", "nameEn": "3 John", "shortEn": "3Jn", "testament": "NT", "categoryZh": "普通书信", "categoryEn": "General Epistles"},
    {"id": "jude", "nameZh": "犹大书", "shortZh": "犹", "nameEn": "Jude", "shortEn": "Jud", "testament": "NT", "categoryZh": "普通书信", "categoryEn": "General Epistles"},
    {"id": "revelation", "nameZh": "启示录", "shortZh": "启", "nameEn": "Revelation", "shortEn": "Rev", "testament": "NT", "categoryZh": "启示录", "categoryEn": "Apocalyptic"}
]



# 译本登记表。licensed=True 的译本有版权，默认不生成，也会被 npm run build 拦截。
TRANSLATIONS = [
    {"id": "zh_cuv", "lang": "zh", "short": "和合本", "nameZh": "新标点和合本", "nameEn": "Chinese Union Version",
     "license": "Public Domain", "licensed": False, "source": ("vpl", "raw_data/zh_cuv_vpl.txt"),
     "sourceUrl": "https://ebible.org/find/details.php?id=cmn-cu89s"},
    # 当代译本开放资源：CC BY-SA 4.0。原样转载，必须保留下面这段版权声明（含 Biblica® 商标），见 raw_data/zh_ccb_about.htm
    {"id": "zh_ccb", "lang": "zh", "short": "当代译本", "nameZh": "圣经当代译本开放资源", "nameEn": "Open Chinese Contemporary Bible",
     "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/", "licensed": False,
     "source": ("vpl", "raw_data/zh_ccb_vpl.txt"), "mergesVerses": True,
     "sourceUrl": "https://open.bible",
     "notice": [
         "Biblica® 圣经当代译本™开放资源",
         "版权所有©1979, 2005, 2007, 2011, 2022 Biblica, Inc.",
         "Biblica® Open Chinese Contemporary Bible™ (Simplified Script)",
         "Copyright © 1979, 2005, 2007, 2011, 2022 by Biblica, Inc.",
         "“Biblica”是国际圣经协会在美国专利和商标局注册的商标。获得授权使用。",
         "“Biblica” is a trademark registered in the United States Patent and Trademark Office by Biblica, Inc. Used with permission.",
     ]},
    {"id": "en_bsb", "lang": "en", "short": "BSB", "nameZh": "伯里安标准译本", "nameEn": "Berean Standard Bible",
     "license": "Public Domain", "licensed": False, "source": ("json", "raw_data/en_bsb.json"),
     "sourceUrl": "https://berean.bible"},
    {"id": "zh_cnvs", "lang": "zh", "short": "新译本", "nameZh": "圣经新译本", "nameEn": "Chinese New Version",
     "license": "© Worldwide Bible Society", "licensed": True, "source": ("json", "raw_data/zh_cnvs.json")},
    {"id": "en_niv", "lang": "en", "short": "NIV", "nameZh": "新国际版", "nameEn": "New International Version",
     "license": "© Biblica", "licensed": True, "source": ("json", "raw_data/en_niv.json")},
]


def load_json_source(path):
    """thiagobodruk/bible 格式：[{abbrev, chapters: [[verse_text, ...], ...]}, ...]，按 66 卷顺序排列。
    返回 list[book] -> dict[chapter] -> dict[verse] -> text"""
    with open(path, "r", encoding="utf-8-sig") as f:
        raw = json.load(f)
    if len(raw) != 66:
        raise ValueError(f"{path}: 期望 66 卷，实际 {len(raw)}")
    books = []
    for book in raw:
        chapters = {}
        for ci, verses in enumerate(book["chapters"]):
            chapters[ci + 1] = {vi + 1: t.strip() for vi, t in enumerate(verses) if t and t.strip()}
        books.append(chapters)
    return books


VPL_LINE = re.compile(r"^(\S+) (\d+):(\d+) ?(.*)$")


def load_vpl_source(path):
    """eBible.org VPL 格式：每行 `GEN 1:1 经文`，书卷按 66 卷顺序出现。"""
    books, order = [], {}
    with open(path, "r", encoding="utf-8-sig") as f:
        for line in f:
            line = line.rstrip("\n")
            if not line.strip():
                continue
            m = VPL_LINE.match(line)
            if not m:
                raise ValueError(f"{path}: 无法解析的行: {line[:60]}")
            code, ch, v, text = m.group(1), int(m.group(2)), int(m.group(3)), m.group(4).strip()
            if code not in order:
                order[code] = len(books)
                books.append({})
            if text:
                books[order[code]].setdefault(ch, {})[v] = text
    if len(books) != 66:
        raise ValueError(f"{path}: 期望 66 卷，实际 {len(books)}")
    return books


def load_source(kind, path):
    return load_vpl_source(path) if kind == "vpl" else load_json_source(path)


def process_bible_data(include_licensed=False):
    selected = [t for t in TRANSLATIONS if include_licensed or not t["licensed"]]
    sources = {}
    for t in selected:
        kind, path = t["source"]
        if not os.path.exists(path):
            if t["licensed"]:
                print(f"跳过 {t['id']}：找不到 {path}")
                continue
            raise FileNotFoundError(path)
        sources[t["id"]] = load_source(kind, path)
    selected = [t for t in selected if t["id"] in sources]

    out_dir = "public/data/bible"
    shutil.rmtree(out_dir, ignore_errors=True)
    os.makedirs(out_dir, exist_ok=True)
    os.makedirs("public/data/commentaries", exist_ok=True)

    books_manifest = []
    for idx, meta in enumerate(BIBLE_BOOKS_META):
        per_source = {tid: books[idx] for tid, books in sources.items()}
        chapters_count = max(max(chs.keys(), default=0) for chs in per_source.values())

        book_info = {**meta, "order": idx + 1, "totalChapters": chapters_count}
        books_manifest.append(book_info)

        book_chapters = []
        for ch in range(1, chapters_count + 1):
            verse_nums = sorted({v for chs in per_source.values() for v in chs.get(ch, {})})
            verses = []
            for v in verse_nums:
                item = {"verse": v}
                for tid, chs in per_source.items():
                    item[tid] = chs.get(ch, {}).get(v, "")
                verses.append(item)
            book_chapters.append({"chapter": ch, "verses": verses})

        with open(f"{out_dir}/{meta['id']}.json", "w", encoding="utf-8") as f_out:
            json.dump({"book": book_info, "chapters": book_chapters}, f_out, ensure_ascii=False)

    with open("public/data/books.json", "w", encoding="utf-8") as f:
        json.dump(books_manifest, f, ensure_ascii=False, indent=2)

    translations_manifest = [{k: v for k, v in t.items() if k != "source"} for t in selected]
    with open("public/data/translations.json", "w", encoding="utf-8") as f:
        json.dump(translations_manifest, f, ensure_ascii=False, indent=2)

    names = ", ".join(t["id"] for t in selected)
    print(f"已生成 {len(books_manifest)} 卷经文，译本: {names}")
    if any(t["licensed"] for t in selected):
        print("⚠️  已包含有版权的译本，仅限本地自用，不要部署到公开网站！")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--include-licensed", action="store_true", help="加入有版权的译本（仅限本地）")
    args = parser.parse_args()
    process_bible_data(include_licensed=args.include_licensed)
