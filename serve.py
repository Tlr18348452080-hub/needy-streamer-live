#!/usr/bin/env python3
# 开发用本地服务器：多线程 + 禁止缓存（避免 200+ PNG 把单线程 server 拖死 / 页面复用旧缓存）
import os
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

os.chdir(os.path.dirname(os.path.abspath(__file__)))


class H(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        SimpleHTTPRequestHandler.end_headers(self)


if __name__ == '__main__':
    import sys
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    print('serving %s on http://127.0.0.1:%d' % (os.getcwd(), port), flush=True)
    ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
