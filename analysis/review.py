"""Trang duyệt phụ đề chạy trên máy này.

    python -m analysis.review KET_QUA.json --video VIDEO

File gốc không bị sửa. Khi lưu sẽ có KET_QUA.reviewed.json; khi đã duyệt hết
còn có KET_QUA.reviewed.srt và KET_QUA.nhan_xet.txt.
"""

import argparse
import copy
import json
import mimetypes
import re
import secrets
import sys
import unicodedata
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from analysis import feedback, subtitles
from analysis.contract import ContractError, validate

PAGE = Path(__file__).with_name("review.html")
MAX_BODY = 20 * 1024 * 1024
CHUNK = 256 * 1024


def reviewed_path(source):
    return source.with_name(f"{source.stem}.reviewed.json")


def load(path):
    document = json.loads(path.read_text(encoding="utf-8"))
    validate(document, reviewed=True)
    return document


def load_progress(base, path):
    """Bản đang duyệt dở, hoặc bản gốc nếu chưa có hay đã phân tích lại."""
    if path.is_file():
        saved = load(path)
        def fingerprint(document):
            return document["source"], [
                (w["id"], w["heard_text"], w["start"], w["end"]) for w in document["words"]
            ]
        if fingerprint(saved) != fingerprint(base):
            raise ValueError(f"{path.name} thuộc lần phân tích khác. Hãy đổi tên hoặc chuyển file đó đi rồi mở lại")
        return saved
    return copy.deepcopy(base)


def apply_decisions(base, decisions):
    """Chỉ nhận thay đổi intended_text và needs_review của đúng các từ đã có."""
    if not isinstance(decisions, list) or len(decisions) != len(base["words"]):
        raise ContractError("Danh sách từ gửi lên không khớp")
    document = copy.deepcopy(base)
    for word, decision in zip(document["words"], decisions):
        if not isinstance(decision, dict) or decision.get("id") != word["id"]:
            raise ContractError("Danh sách từ gửi lên không khớp")
        text = decision.get("intended_text")
        if not isinstance(text, str):
            raise ContractError(f"{word['id']}: nội dung không hợp lệ")
        word["intended_text"] = " ".join(unicodedata.normalize("NFC", text).split())
        word["needs_review"] = decision.get("needs_review")
    validate(document, reviewed=True)
    return document


def save(source, base, decisions):
    document = apply_decisions(base, decisions)
    result = {"pending": subtitles.pending_count(document), "files": [], "feedback": None}

    def write(path, text):
        subtitles.write_text(text, path)
        result["files"].append(path.name)

    write(reviewed_path(source), json.dumps(document, ensure_ascii=False, indent=2) + "\n")
    srt_path, note_path = source.with_name(f"{source.stem}.reviewed.srt"), source.with_name(f"{source.stem}.nhan_xet.txt")
    if not result["pending"]:
        srt = subtitles.to_srt(document)
        if srt:
            write(srt_path, srt)
        note = feedback.build_feedback(document)
        if note:
            write(note_path, feedback.to_text(note))
            result["feedback"] = note
    return result


def make_server(source, video=None, port=0):
    base = load(source)
    load_progress(base, reviewed_path(source))
    token = secrets.token_urlsafe(24)

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def _send(self, status, body, content_type="application/json; charset=utf-8"):
            if not isinstance(body, bytes):
                body = json.dumps(body, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            self.end_headers()
            self.wfile.write(body)

        def _allowed(self):
            # Mã trong địa chỉ chặn trang web khác đọc hoặc ghi qua cổng này.
            given = parse_qs(urlsplit(self.path).query).get("token", [""])[0]
            host = self.headers.get("Host", "")
            if host == f"127.0.0.1:{self.server.server_port}" and secrets.compare_digest(given.encode(), token.encode()):
                return True
            self._send(403, {"error": "Không có quyền truy cập"})
            return False

        def do_GET(self):
            if not self._allowed():
                return
            path = urlsplit(self.path).path
            if path == "/":
                self._send(200, PAGE.read_bytes(), "text/html; charset=utf-8")
            elif path == "/data":
                try:
                    current = load_progress(base, reviewed_path(source))
                except (OSError, ValueError) as error:
                    return self._send(500, {"error": str(error)})
                self._send(200, {"base": base, "current": current, "video": bool(video)})
            elif path == "/video" and video:
                self._send_video()
            else:
                self._send(404, {"error": "Không tìm thấy"})

        def _send_video(self):
            size = video.stat().st_size
            start, end, status = 0, size - 1, 200
            match = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers.get("Range", ""))
            if match and any(match.groups()):
                first, last = match.groups()
                if first:
                    start, end = int(first), min(int(last), size - 1) if last else size - 1
                else:
                    start = max(size - int(last), 0)
                if start > end:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
                status = 206
            self.send_response(status)
            self.send_header("Content-Type", mimetypes.guess_type(video.name)[0] or "application/octet-stream")
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Length", str(end - start + 1))
            if status == 206:
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            self.end_headers()
            try:
                with video.open("rb") as file:
                    file.seek(start)
                    left = end - start + 1
                    while left and (chunk := file.read(min(CHUNK, left))):
                        self.wfile.write(chunk)
                        left -= len(chunk)
            except ConnectionError:
                pass  # Trình duyệt tự ngắt khi tua video.

        def do_POST(self):
            if not self._allowed():
                return
            try:
                length = int(self.headers.get("Content-Length", 0))
                if urlsplit(self.path).path != "/save" or not 0 < length <= MAX_BODY:
                    self.close_connection = True
                    return self._send(400, {"error": "Yêu cầu không hợp lệ"})
                self._send(200, save(source, base, json.loads(self.rfile.read(length))))
            except ValueError as error:
                self._send(400, {"error": str(error)})
            except OSError as error:
                self._send(500, {"error": f"Không ghi được file: {error}"})

    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.daemon_threads = True
    return server, f"http://127.0.0.1:{server.server_port}/?token={token}"


def main(argv=None):
    parser = argparse.ArgumentParser(description="Duyệt phụ đề trước khi xuất")
    parser.add_argument("input", type=Path, help="File JSON do analysis.export_contract tạo")
    parser.add_argument("--video", type=Path, help="Video gốc để nghe lại từng từ")
    parser.add_argument("--no-browser", action="store_true", help="Chỉ in địa chỉ, không mở trình duyệt")
    args = parser.parse_args(argv)
    try:
        if args.input.name.endswith(".reviewed.json"):
            raise ValueError("Hãy mở file phân tích gốc, phần đã duyệt sẽ được nạp lại tự động")
        if args.video and not args.video.is_file():
            raise ValueError(f"Không tìm thấy video: {args.video}")
        server, url = make_server(args.input.resolve(), args.video)
        if args.video:
            expected = load(args.input)["source"]["file"]
            if unicodedata.normalize("NFC", args.video.name) != expected:
                print(f"[WARN] File phân tích là của {expected}, không phải {args.video.name}", file=sys.stderr)
    except (OSError, ValueError) as error:
        print(f"[ERROR] {error}", file=sys.stderr)
        return 1
    print(f"Trang duyệt: {url}\nNhấn Ctrl+C để đóng.", flush=True)
    if not args.no_browser:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
