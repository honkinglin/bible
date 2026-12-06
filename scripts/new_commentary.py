#!/usr/bin/env python3
"""
解经模板快速生成器
使用方式:
    python3 scripts/new_commentary.py <bookId> <chapter>
例如:
    python3 scripts/new_commentary.py genesis 2
    python3 scripts/new_commentary.py matthew 5
"""

import sys
import os
import json

def generate_template(book_id: str, chapter: int):
    target_path = f"public/data/commentaries/{book_id}_{chapter}.json"
    if os.path.exists(target_path):
        print(f"⚠️ 文件已存在: {target_path}，为防止覆盖未做修改。")
        return

    # 读取书卷信息
    books_manifest_path = "public/data/books.json"
    book_meta = None
    if os.path.exists(books_manifest_path):
        with open(books_manifest_path, 'r', encoding='utf-8') as f:
            manifest = json.load(f)
            for b in manifest:
                if b["id"] == book_id:
                    book_meta = b
                    break

    name_zh = book_meta["nameZh"] if book_meta else book_id
    name_en = book_meta["nameEn"] if book_meta else book_id.capitalize()

    template = {
        "bookId": book_id,
        "chapter": chapter,
        "status": "draft",
        "title": {
            "zh": f"{name_zh} 第 {chapter} 章：[请在此填写本章精彩标题]",
            "en": f"{name_en} Chapter {chapter}: [Enter Chapter Title Here]"
        },
        "subtitle": {
            "zh": "[一句话核心概括]",
            "en": "[One-sentence thematic summary]"
        },
        "readingTime": "3 min",
        "funOverview": {
            "zh": "【一分钟趣读】用通俗、生动、接现代地气的语言，向初读者介绍本章讲了什么故事或核心主题...",
            "en": "[1-Minute Tour] An engaging, modern summary introducing what happens in this chapter..."
        },
        "qaList": [
            {
                "id": f"q_{chapter}_1",
                "question": {
                    "zh": "【自问自答 1】很多初学者读到这里常有的疑问是？",
                    "en": "[Q&A 1] What common question do beginners have here?"
                },
                "answer": {
                    "zh": "【通俗解答】以幽默、扎实、结合历史背景或人性的方式解答...",
                    "en": "[Insightful Answer] Clear, context-rich and relatable explanation..."
                },
                "relatedVerses": [1],
                "tag": {
                    "zh": "趣味问答",
                    "en": "Curious Q&A"
                }
            }
        ],
        "keyHighlights": [
            {
                "id": f"h_{chapter}_1",
                "verses": [1],
                "title": {
                    "zh": "【核心看点】第一节的关键启发",
                    "en": "Key Takeaway from Verse 1"
                },
                "note": {
                    "zh": "为什么这节经文值得标注？它的深刻含义是...",
                    "en": "Why this verse stands out and how to appreciate it..."
                },
                "badge": {
                    "zh": "金句精读",
                    "en": "Key Verse"
                }
            }
        ],
        "lifeTakeaway": {
            "zh": "【现代生活共鸣】今天在你的职场、情绪、人际关系中，这一章可以带给你怎样的温暖与力量？",
            "en": "[Life Application] How this chapter brings perspective and peace to modern everyday challenges."
        }
    }

    os.makedirs(os.path.dirname(target_path), exist_ok=True)
    with open(target_path, 'w', encoding='utf-8') as f:
        json.dump(template, f, ensure_ascii=False, indent=2)

    print(f"✅ 成功生成解经模板文件: {target_path}")
    print(f"   编辑该 JSON 文件后，刷新页面即可直接在站点查看！")

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("用法: python3 scripts/new_commentary.py <bookId> <chapter>")
        print("示例: python3 scripts/new_commentary.py genesis 2")
        sys.exit(1)

    book_arg = sys.argv[1].lower()
    chapter_arg = int(sys.argv[2])
    generate_template(book_arg, chapter_arg)
