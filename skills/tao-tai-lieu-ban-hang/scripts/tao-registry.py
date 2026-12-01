"""Sinh / cập nhật hub-doc-registry.json cho bộ tài liệu bán hàng.

Cách dùng:
    python tao-registry.py <thu-muc-tai-lieu> <projectCode> <ddMMyyyy> <so-bat-dau>
Ví dụ:
    python tao-registry.py sasuco-taisan/Docs/tai-lieu-ban-hang TAI_SAN 13102026 40

- Mục đã có trong registry (theo `file`) được GIỮ NGUYÊN docCode/slug/articleId; chỉ cập nhật title.
- File mới được cấp docCode = ddMMyyyy + số tăng dần từ <so-bat-dau> (bỏ qua mã đã dùng).
- Group: `tai-lieu-ban-hang` (Sale/BOD) hoặc `tai-lieu-ban-hang-ky-thuat` (bản kỹ thuật:
  *.ky-thuat.md, hoặc P0-*/A1-* không có hậu tố -v1.0).
- summary tạm lấy từ dòng "Mục đích" của bảng header; PHẢI rà lại trước khi đẩy hub.
"""
import io
import json
import os
import re
import sys

SALE, KT = "tai-lieu-ban-hang", "tai-lieu-ban-hang-ky-thuat"


def la_ky_thuat(rel):
    name = os.path.basename(rel)
    if name.endswith(".ky-thuat.md"):
        return True
    return bool(re.match(r"^(P0|A1)-", name)) and "-v1.0" not in name


def doc_title_summary(path):
    title, summary = None, None
    with io.open(path, encoding="utf-8") as f:
        for line in f:
            if title is None and line.startswith("# "):
                title = line[2:].strip()
            m = re.match(r"^\|\s*\**Mục đích\**\s*\|\s*(.+?)\s*\|\s*$", line)
            if m and summary is None:
                summary = m.group(1).strip()
    return title, summary


def slug_part(rel):
    base = os.path.basename(rel)[:-3].lower()
    base = base.replace(".ky-thuat", "-ky-thuat").replace(".", "-")
    return re.sub(r"[^a-z0-9-]+", "-", base).strip("-")


def main():
    root, project, ngay, start = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
    reg_path = os.path.join(root, "hub-doc-registry.json")
    reg = {"projectCode": project, "docs": []}
    if os.path.exists(reg_path):
        reg = json.load(io.open(reg_path, encoding="utf-8"))
    by_file = {d["file"]: d for d in reg["docs"]}
    used = {d["docCode"] for d in reg["docs"]}

    files = []
    for dp, _, fs in os.walk(root):
        for fn in fs:
            if fn.endswith(".md"):
                files.append(os.path.relpath(os.path.join(dp, fn), root).replace("\\", "/"))
    # Sale/BOD trước, kỹ thuật sau; README và kế hoạch lên đầu
    files.sort(key=lambda r: (la_ky_thuat(r), not r.startswith("README"), not r.startswith("00-"), r))

    n = start
    for rel in files:
        title, summary = doc_title_summary(os.path.join(root, rel))
        if rel in by_file:
            by_file[rel]["title"] = title or by_file[rel].get("title")
            continue
        while f"{ngay}{n:02d}" in used:
            n += 1
        code = f"{ngay}{n:02d}"
        used.add(code)
        n += 1
        reg["docs"].append({
            "file": rel, "docCode": code, "slug": f"{code}-ban-hang-{slug_part(rel)}",
            "title": title or rel, "summary": summary or "CẦN VIẾT SUMMARY",
            "groupCode": KT if la_ky_thuat(rel) else SALE,
            "docType": 1, "status": "Draft", "submitted": False,
        })

    missing = [d["file"] for d in reg["docs"] if not os.path.exists(os.path.join(root, d["file"]))]
    io.open(reg_path, "w", encoding="utf-8").write(json.dumps(reg, ensure_ascii=False, indent=2))
    sys.stdout.reconfigure(encoding="utf-8")
    print(f"{len(reg['docs'])} mục -> {reg_path}")
    for d in reg["docs"]:
        print(d["docCode"], d["groupCode"], d["file"])
    if missing:
        print("CẢNH BÁO: file trong registry không còn tồn tại (có thể đã bị di chuyển):", missing)


if __name__ == "__main__":
    main()
