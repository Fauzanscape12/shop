"""
dev_watcher.py — Auto-rebuild, reload & console capture untuk ShopeeMax extension.

Cara pakai:
1. Buka Brave dengan remote debugging:
   brave.exe --remote-debugging-port=9222 --user-data-dir="./brave-profile"
2. Load extension dari extension/build/chrome-mv3-prod/
3. Buka halaman Shopee
4. Jalankan: python dev_watcher.py

Options:
  --no-watch    Disable file watcher (console capture only)
  --no-filter   Show ALL console logs, not just [ShopeeMax]
  --port 9222   CDP port (default: 9222)
"""

import asyncio
import io
import json
import os
import signal
import subprocess
import sys
import time
from pathlib import Path
from typing import Optional

# Force UTF-8 output on Windows
if sys.platform == "win32":
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")
    os.system("")  # enable ANSI escape codes on Windows

import websockets
from watchfiles import awatch, Change

# --- Config ---
EXTENSION_DIR = Path(__file__).parent / "extension"
WATCH_EXTENSIONS = {".ts", ".tsx", ".css", ".json"}
WATCH_IGNORE = {"node_modules", ".plasmo", "build", "dist", ".parcel-cache"}
CDP_PORT = 9222
REBUILD_DEBOUNCE = 1.5  # seconds
RECONNECT_DELAY = 3  # seconds

# --- Colors ---
RESET = "\033[0m"
BOLD = "\033[1m"
DIM = "\033[2m"
RED = "\033[91m"
YELLOW = "\033[93m"
GREEN = "\033[92m"
CYAN = "\033[96m"
MAGENTA = "\033[95m"
BLUE = "\033[94m"
GRAY = "\033[90m"

LOG_COLORS = {
    "log": CYAN,
    "info": GREEN,
    "warning": YELLOW,
    "error": RED,
    "debug": GRAY,
    "dir": MAGENTA,
    "table": MAGENTA,
}


def colored(text: str, color: str) -> str:
    return f"{color}{text}{RESET}"


def format_timestamp() -> str:
    t = time.strftime("%H:%M:%S")
    return colored(t, DIM)


def print_status(msg: str, color: str = GREEN):
    print(f"{format_timestamp()} {colored('*', color)} {msg}", flush=True)


def print_console(level: str, args: list, stack_trace=None):
    color = LOG_COLORS.get(level, CYAN)
    prefix = colored(f"[{level.upper():>7}]", color)

    parts = []
    for arg in args:
        val = arg.get("value")
        if val is not None:
            parts.append(str(val))
        elif arg.get("type") == "object":
            desc = arg.get("description", "")
            preview = arg.get("preview")
            if preview:
                props = preview.get("properties", [])
                obj_parts = []
                for p in props[:10]:
                    obj_parts.append(f"{p['name']}: {p.get('value', '...')}")
                desc = "{ " + ", ".join(obj_parts) + " }"
            parts.append(desc or "[Object]")
        elif arg.get("type") == "undefined":
            parts.append("undefined")
        elif arg.get("type") == "function":
            parts.append(f"[Function: {arg.get('description', '?')[:50]}]")
        else:
            parts.append(arg.get("description", str(arg.get("unserializableValue", "?"))))

    text = " ".join(parts)
    print(f"{format_timestamp()} {prefix} {text}", flush=True)

    if stack_trace and level == "error":
        for frame in stack_trace.get("callFrames", [])[:3]:
            loc = f"{frame.get('url', '?')}:{frame.get('lineNumber', '?')}:{frame.get('columnNumber', '?')}"
            print(f"           {colored('  at', DIM)} {colored(loc, DIM)}", flush=True)


class CDPClient:
    def __init__(self, port: int, filter_shopeemax: bool = True):
        self.port = port
        self.filter_shopeemax = filter_shopeemax
        self.connections: dict[str, websockets.ClientConnection] = {}
        self._running = True
        self._listener_tasks: dict[str, asyncio.Task] = {}

    async def get_targets(self) -> list[dict]:
        import urllib.request
        url = f"http://localhost:{self.port}/json"
        try:
            loop = asyncio.get_event_loop()
            resp = await loop.run_in_executor(None, lambda: urllib.request.urlopen(url, timeout=5).read())
            return json.loads(resp)
        except Exception as e:
            return []

    def _is_shopee_tab(self, target: dict) -> bool:
        url = target.get("url", "")
        return (
            target.get("type") == "page"
            and "shopee.co.id" in url
            and target.get("webSocketDebuggerUrl")
        )

    async def _send(self, ws, method: str, params: dict = None, msg_id: int = None) -> int:
        if msg_id is None:
            msg_id = int(time.time() * 1000) % 100000
        msg = {"id": msg_id, "method": method}
        if params:
            msg["params"] = params
        await ws.send(json.dumps(msg))
        return msg_id

    async def _listen_tab(self, target: dict):
        tab_id = target["id"]
        ws_url = target["webSocketDebuggerUrl"]
        title = target.get("title", "?")[:60]

        try:
            async with websockets.connect(ws_url, max_size=10 * 1024 * 1024) as ws:
                self.connections[tab_id] = ws
                print_status(f"Connected to tab: {colored(title, BOLD)}")

                await self._send(ws, "Runtime.enable")
                await self._send(ws, "Runtime.setAsyncCallStackDepth", {"maxDepth": 4})

                async for raw in ws:
                    if not self._running:
                        break
                    try:
                        msg = json.loads(raw)
                    except json.JSONDecodeError:
                        continue

                    if msg.get("method") == "Runtime.consoleAPICalled":
                        params = msg["params"]
                        level = params.get("type", "log")
                        args = params.get("args", [])
                        stack = params.get("stackTrace")

                        if self.filter_shopeemax:
                            text = " ".join(str(a.get("value", a.get("description", ""))) for a in args)
                            if "[ShopeeMax]" not in text:
                                continue

                        print_console(level, args, stack)

                    elif msg.get("method") == "Inspector.detached":
                        print_status(f"Tab detached: {title}", YELLOW)
                        break

        except websockets.exceptions.ConnectionClosedError:
            print_status(f"Tab closed: {title}", YELLOW)
        except Exception as e:
            print_status(f"Tab error ({title}): {e}", RED)
        finally:
            self.connections.pop(tab_id, None)
            self._listener_tasks.pop(tab_id, None)

    async def connect_shopee_tabs(self):
        targets = await self.get_targets()
        shopee_tabs = [t for t in targets if self._is_shopee_tab(t)]

        if not shopee_tabs:
            return 0

        new_count = 0
        for tab in shopee_tabs:
            tab_id = tab["id"]
            if tab_id not in self._listener_tasks or self._listener_tasks[tab_id].done():
                task = asyncio.create_task(self._listen_tab(tab))
                self._listener_tasks[tab_id] = task
                new_count += 1

        return new_count

    async def reload_shopee_tabs(self):
        targets = await self.get_targets()
        shopee_tabs = [t for t in targets if self._is_shopee_tab(t)]
        count = 0

        for tab in shopee_tabs:
            tab_id = tab["id"]
            ws = self.connections.get(tab_id)
            if ws:
                try:
                    await self._send(ws, "Page.reload", {"ignoreCache": True})
                    count += 1
                except Exception:
                    pass

        # Reconnect to tabs yang belum terconnect
        for tab in shopee_tabs:
            tab_id = tab["id"]
            if tab_id not in self.connections:
                if tab_id not in self._listener_tasks or self._listener_tasks[tab_id].done():
                    task = asyncio.create_task(self._listen_tab(tab))
                    self._listener_tasks[tab_id] = task

        return count

    async def poll_loop(self):
        """Periodically scan for new Shopee tabs."""
        while self._running:
            try:
                n = await self.connect_shopee_tabs()
                if n > 0:
                    print_status(f"Connected to {n} new Shopee tab(s)")
            except Exception:
                pass
            await asyncio.sleep(5)

    async def close(self):
        self._running = False
        for task in self._listener_tasks.values():
            task.cancel()
        for ws in self.connections.values():
            await ws.close()


class FileWatcher:
    def __init__(self, cdp: CDPClient):
        self.cdp = cdp
        self._building = False
        self._last_build = 0

    def _should_watch(self, path: str) -> bool:
        p = Path(path)
        if any(part in WATCH_IGNORE for part in p.parts):
            return False
        return p.suffix in WATCH_EXTENSIONS

    async def build(self) -> bool:
        if self._building:
            return False

        now = time.time()
        if now - self._last_build < REBUILD_DEBOUNCE:
            return False

        self._building = True
        self._last_build = now
        print_status(f"Building extension...", BLUE)

        try:
            proc = await asyncio.create_subprocess_exec(
                "npx", "plasmo", "build",
                cwd=str(EXTENSION_DIR),
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            stdout, stderr = await proc.communicate()

            if proc.returncode == 0:
                print_status(f"Build OK", GREEN)
                return True
            else:
                error_text = stderr.decode("utf-8", errors="replace")[-500:]
                print_status(f"Build FAILED (exit {proc.returncode})", RED)
                if error_text.strip():
                    for line in error_text.strip().split("\n")[-5:]:
                        print(f"           {colored(line, RED)}")
                return False
        except FileNotFoundError:
            print_status("npx not found — is Node.js installed?", RED)
            return False
        except Exception as e:
            print_status(f"Build error: {e}", RED)
            return False
        finally:
            self._building = False

    async def watch(self):
        print_status(f"Watching {EXTENSION_DIR} for changes...")

        async for changes in awatch(
            EXTENSION_DIR,
            watch_filter=lambda change, path: self._should_watch(path),
            recursive=True,
            step=500,
        ):
            relevant = [(c, p) for c, p in changes if self._should_watch(p)]
            if not relevant:
                continue

            for change_type, path in relevant[:3]:
                rel = Path(path).relative_to(EXTENSION_DIR)
                label = {Change.added: "+", Change.modified: "~", Change.deleted: "-"}.get(change_type, "?")
                print_status(f"File {label} {colored(str(rel), BOLD)}", MAGENTA)

            if len(relevant) > 3:
                print_status(f"  ...and {len(relevant) - 3} more", DIM)

            success = await self.build()
            if success:
                await asyncio.sleep(1)  # wait for build output to flush
                count = await self.cdp.reload_shopee_tabs()
                if count:
                    print_status(f"Reloaded {count} Shopee tab(s)", GREEN)
                else:
                    print_status("No Shopee tabs to reload", YELLOW)


async def main():
    args = sys.argv[1:]
    no_watch = "--no-watch" in args
    no_filter = "--no-filter" in args
    port = CDP_PORT

    if "--port" in args:
        idx = args.index("--port")
        if idx + 1 < len(args):
            port = int(args[idx + 1])

    print(flush=True)
    print(colored("  ShopeeMax Dev Watcher", BOLD + CYAN), flush=True)
    print(colored("  ---------------------", DIM), flush=True)
    print(f"  CDP port:    {port}", flush=True)
    print(f"  Watch:       {'OFF' if no_watch else str(EXTENSION_DIR)}", flush=True)
    print(f"  Log filter:  {'ALL' if no_filter else '[ShopeeMax] only'}", flush=True)
    print(flush=True)

    cdp = CDPClient(port=port, filter_shopeemax=not no_filter)
    watcher = FileWatcher(cdp)

    stop_event = asyncio.Event()

    def handle_signal():
        print_status("Shutting down...", YELLOW)
        stop_event.set()

    try:
        loop = asyncio.get_event_loop()
        for sig in (signal.SIGINT, signal.SIGTERM):
            try:
                loop.add_signal_handler(sig, handle_signal)
            except NotImplementedError:
                # Windows doesn't support add_signal_handler
                pass
    except Exception:
        pass

    # Initial connection
    print_status(f"Connecting to CDP on port {port}...")
    targets = await cdp.get_targets()
    if not targets:
        print_status(f"No CDP targets found. Is Brave running with --remote-debugging-port={port}?", RED)
        print()
        print(f"  Start Brave with:")
        print(f"  {colored(f'brave.exe --remote-debugging-port={port} --user-data-dir=./brave-profile', BOLD)}")
        print()
        print_status("Waiting for Brave to start...", YELLOW)

    tasks = []
    tasks.append(asyncio.create_task(cdp.poll_loop()))

    if not no_watch:
        tasks.append(asyncio.create_task(watcher.watch()))

    # Wait for stop signal or ctrl+c
    try:
        await stop_event.wait()
    except (KeyboardInterrupt, SystemExit):
        pass
    finally:
        await cdp.close()
        for t in tasks:
            t.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        print_status("Done.", DIM)


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
