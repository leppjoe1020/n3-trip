#!/usr/bin/env python3
"""只有一個網頁的 WebKit 視窗，給 webkit.mjs 用。

WebKitGTK 附的 MiniBrowser 有工具列，最窄只能縮到 447 px，試不出手機的寬度，所以自己開一個沒有邊框的。
系統沒有 GTK 的 Python 介面也能跑：直接用 ctypes 呼叫 libwebkit2gtk。
資料存在暫存資料夾，關掉就刪；和「加到主畫面」一樣有完整的 IndexedDB 和離線快取，不是無痕視窗。
"""
import ctypes as c
import shutil
import sys
import tempfile

gtk, wk, go = c.CDLL("libgtk-3.so.0"), c.CDLL("libwebkit2gtk-4.1.so.0"), c.CDLL("libgobject-2.0.so.0")
P, S, I = c.c_void_p, c.c_char_p, c.c_int


def fn(lib, name, *args, ret=P):
    f = getattr(lib, name)
    f.restype, f.argtypes = ret, list(args)
    return f


HANDLER = c.CFUNCTYPE(P, P, P, P)
keep = []  # 回呼函式不能被回收


def connect(obj, signal, py):
    f = HANDLER(py)
    keep.append(f)
    fn(go, "g_signal_connect_data", P, S, HANDLER, P, P, I)(obj, signal, f, None, None, 0)


home = tempfile.mkdtemp(prefix="n3wk-")
fn(gtk, "gtk_init", P, P, ret=None)(None, None)
data = go.g_object_new
data.restype = P
manager = data(P(fn(wk, "webkit_website_data_manager_get_type", ret=c.c_size_t)()), b"base-data-directory", S(f"{home}/data".encode()),
               b"base-cache-directory", S(f"{home}/cache".encode()), None)
ctx = fn(wk, "webkit_web_context_new_with_website_data_manager", P)(manager)
fn(wk, "webkit_web_context_set_automation_allowed", P, I, ret=None)(ctx, 1)
settings = fn(wk, "webkit_settings_new")()
for name in ("enable_media_stream", "enable_mock_capture_devices"):
    fn(wk, f"webkit_settings_set_{name}", P, I, ret=None)(settings, 1)
for a in sys.argv[1:]:
    if a.startswith("--user-agent="):
        fn(wk, "webkit_settings_set_user_agent", P, S, ret=None)(settings, a.split("=", 1)[1].encode())


def allow(_view, request, _data):
    fn(wk, "webkit_permission_request_allow", P, ret=None)(request)
    return 1


def new_view(_session, _x, _y=None):
    view = data(P(fn(wk, "webkit_web_view_get_type", ret=c.c_size_t)()), b"web-context", P(ctx), b"settings", P(settings), b"is-controlled-by-automation", I(1), None)
    connect(view, b"permission-request", allow)
    win = fn(gtk, "gtk_window_new", I)(0)
    fn(gtk, "gtk_window_set_decorated", P, I, ret=None)(win, 0)
    fn(gtk, "gtk_window_set_default_size", P, I, I, ret=None)(win, 390, 844)
    fn(gtk, "gtk_container_add", P, P, ret=None)(win, view)
    fn(gtk, "gtk_widget_show_all", P, ret=None)(win)
    fn(gtk, "gtk_widget_grab_focus", P, ret=None)(view)
    return view


def started(_ctx, session, _data):
    info = fn(wk, "webkit_application_info_new")()
    fn(wk, "webkit_application_info_set_name", P, S, ret=None)(info, b"n3wk")
    fn(wk, "webkit_automation_session_set_application_info", P, P, ret=None)(session, info)
    connect(session, b"create-web-view", new_view)
    connect(session, b"will-close", lambda *_: gtk.gtk_main_quit())


connect(ctx, b"automation-started", started)
try:
    gtk.gtk_main()
finally:
    shutil.rmtree(home, ignore_errors=True)
