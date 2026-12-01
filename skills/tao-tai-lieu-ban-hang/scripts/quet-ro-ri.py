"""Quét thuật ngữ kỹ thuật lọt vào bản Sale/BOD của bộ tài liệu bán hàng.

Cách dùng:
    python quet-ro-ri.py <thu-muc-tai-lieu>

Bỏ qua: *.ky-thuat.md, P0-*/A1-* không có hậu tố -v1.0 (bản kỹ thuật), README.md, 00-*.md.
Mỗi dòng bị báo cần người xem lại: sửa nếu là rò rỉ; giữ nếu là nghĩa nghiệp vụ hợp lệ
(ví dụ "API" khi so sánh tính năng của đối thủ).
"""
import io
import os
import re
import sys

PATTERNS = [
    r"\.ky-thuat\.md", r"\bendpoint\b", r"\bAPI\b", r"\bmock", r"placeholder",
    r"\.cs\b", r"\.tsx?\b", r"NotImplemented", r"domainId", r"\bL\d{1,2}\b",
    r"\bGS-\d", r"\[CẦN BỔ SUNG\]", r"Controller\b", r"Service\.", r"\bMongo",
    r"\bJWT\b", r"\btoggle\b", r"\benum\b", r"/api/", r"chưa có code", r"đang mock",
]
RX = re.compile("|".join(PATTERNS), re.IGNORECASE)


def la_ban_sale(rel):
    name = os.path.basename(rel)
    if not name.endswith(".md") or name.endswith(".ky-thuat.md"):
        return False
    if name == "README.md" or name.startswith("00-"):
        return False
    if re.match(r"^(P0|A1)-", name) and "-v1.0" not in name:
        return False
    return True


def main():
    root = sys.argv[1]
    sys.stdout.reconfigure(encoding="utf-8")
    total = 0
    for dp, _, fs in os.walk(root):
        for fn in sorted(fs):
            rel = os.path.relpath(os.path.join(dp, fn), root)
            if not la_ban_sale(rel):
                continue
            with io.open(os.path.join(dp, fn), encoding="utf-8") as f:
                for i, line in enumerate(f, 1):
                    if RX.search(line):
                        total += 1
                        print(f"{rel}:{i}: {line.strip()[:160]}")
    print(f"--- {total} dòng cần xem lại")


if __name__ == "__main__":
    main()
