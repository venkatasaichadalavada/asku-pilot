// Asku Pilot, native helper for Windows. MIT licence.
// Speaks the protocol in docs/helper-protocol.md over stdin and stdout.
// Must stay C# 5: it is compiled with the csc.exe that ships inside Windows (see build.ps1).

using System;
using System.Collections;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Reflection;
using System.Runtime.ExceptionServices;
using System.Runtime.InteropServices;
using System.Speech.Recognition;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Automation;
using WPoint = System.Windows.Point;
using WRect = System.Windows.Rect;

// Without this the runtime falls back to .NET 4.0 behaviour for UI Automation and more.
[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8", FrameworkDisplayName = ".NET Framework 4.8")]
[assembly: AssemblyTitle("Asku Pilot helper")]
[assembly: AssemblyProduct("Asku Pilot")]
[assembly: AssemblyVersion("1.0.2.0")]

namespace AskuPilot
{
    // An error with one of the protocol's codes.
    class HelperError : Exception
    {
        public readonly string Code;
        public HelperError(string code, string message) : base(message) { Code = code; }
    }

    // ------------------------------------------------------------------ Windows API

    static class Native
    {
        [StructLayout(LayoutKind.Sequential)]
        public struct POINT { public int X; public int Y; }

        [StructLayout(LayoutKind.Sequential)]
        public struct RECT
        {
            public int Left; public int Top; public int Right; public int Bottom;
            public int Width { get { return Right - Left; } }
            public int Height { get { return Bottom - Top; } }
            public bool Empty { get { return Right <= Left || Bottom <= Top; } }
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct MOUSEINPUT
        {
            public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct KEYBDINPUT
        {
            public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo;
        }

        [StructLayout(LayoutKind.Explicit)]
        public struct INPUTUNION
        {
            [FieldOffset(0)] public MOUSEINPUT mi;
            [FieldOffset(0)] public KEYBDINPUT ki;
        }

        // On everything we send. Input that other programs send, such as remote desktop or a shared mouse, is still the person's.
        public static readonly IntPtr OurMark = new IntPtr(0x41534B55);

        // 4 bytes of type, 4 of padding, 32 of union: 40 on x64.
        [StructLayout(LayoutKind.Sequential)]
        public struct INPUT { public uint type; public INPUTUNION u; }

        [StructLayout(LayoutKind.Sequential)]
        public struct MSLLHOOKSTRUCT { public POINT pt; public uint mouseData; public uint flags; public uint time; public IntPtr dwExtraInfo; }

        [StructLayout(LayoutKind.Sequential)]
        public struct KBDLLHOOKSTRUCT { public uint vkCode; public uint scanCode; public uint flags; public uint time; public IntPtr dwExtraInfo; }

        [StructLayout(LayoutKind.Sequential)]
        public struct MSG { public IntPtr hwnd; public uint message; public IntPtr wParam; public IntPtr lParam; public uint time; public POINT pt; }

        [StructLayout(LayoutKind.Sequential)]
        public struct MONITORINFO { public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags; }

        [StructLayout(LayoutKind.Sequential)]
        public struct GUITHREADINFO
        {
            public int cbSize; public uint flags;
            public IntPtr hwndActive; public IntPtr hwndFocus; public IntPtr hwndCapture;
            public IntPtr hwndMenuOwner; public IntPtr hwndMoveSize; public IntPtr hwndCaret;
            public RECT rcCaret;
        }

        public delegate IntPtr HookProc(int nCode, IntPtr wParam, IntPtr lParam);
        public delegate void WinEventProc(IntPtr hook, uint ev, IntPtr hwnd, int idObject, int idChild, uint thread, uint time);
        public delegate bool EnumWindowsProc(IntPtr hwnd, IntPtr lParam);

        // Display scaling
        [DllImport("user32.dll", SetLastError = true)] public static extern bool SetProcessDpiAwarenessContext(IntPtr value);
        [DllImport("shcore.dll")] public static extern int SetProcessDpiAwareness(int value);
        [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();

        // Input
        [DllImport("user32.dll", SetLastError = true)] public static extern uint SendInput(uint count, [In] INPUT[] inputs, int size);
        [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
        [DllImport("user32.dll")] public static extern int GetSystemMetrics(int index);
        [DllImport("user32.dll", EntryPoint = "SystemParametersInfoW")] public static extern bool SystemParametersInfo(uint action, uint param, out uint value, uint winIni);
        [DllImport("user32.dll", CharSet = CharSet.Unicode, EntryPoint = "VkKeyScanExW")] public static extern short VkKeyScanEx(char ch, IntPtr layout);
        [DllImport("user32.dll", EntryPoint = "MapVirtualKeyW")] public static extern uint MapVirtualKey(uint code, uint mapType);
        [DllImport("user32.dll")] public static extern IntPtr GetKeyboardLayout(uint thread);

        // Hooks and the message loop
        [DllImport("user32.dll", SetLastError = true, EntryPoint = "SetWindowsHookExW")] public static extern IntPtr SetWindowsHookEx(int id, HookProc proc, IntPtr module, uint thread);
        [DllImport("user32.dll")] public static extern bool UnhookWindowsHookEx(IntPtr hook);
        [DllImport("user32.dll")] public static extern IntPtr CallNextHookEx(IntPtr hook, int nCode, IntPtr wParam, IntPtr lParam);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, EntryPoint = "GetModuleHandleW")] public static extern IntPtr GetModuleHandle(string name);
        [DllImport("user32.dll")] public static extern IntPtr SetWinEventHook(uint min, uint max, IntPtr module, WinEventProc proc, uint process, uint thread, uint flags);
        [DllImport("user32.dll")] public static extern bool UnhookWinEvent(IntPtr hook);
        [DllImport("user32.dll", EntryPoint = "GetMessageW")] public static extern int GetMessage(out MSG msg, IntPtr hwnd, uint min, uint max);
        [DllImport("user32.dll", EntryPoint = "PeekMessageW")] public static extern bool PeekMessage(out MSG msg, IntPtr hwnd, uint min, uint max, uint remove);
        [DllImport("user32.dll", EntryPoint = "DispatchMessageW")] public static extern IntPtr DispatchMessage(ref MSG msg);
        [DllImport("user32.dll", EntryPoint = "PostThreadMessageW")] public static extern bool PostThreadMessage(uint thread, uint message, IntPtr wParam, IntPtr lParam);
        [DllImport("user32.dll")] public static extern UIntPtr SetTimer(IntPtr hwnd, UIntPtr id, uint ms, IntPtr proc);
        [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
        [DllImport("user32.dll")] public static extern short GetKeyState(int key);
        [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int key);
        [DllImport("winmm.dll")] public static extern uint timeBeginPeriod(uint ms);
        [DllImport("winmm.dll")] public static extern uint timeEndPeriod(uint ms);

        // Windows
        [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
        [DllImport("shlwapi.dll", CharSet = CharSet.Unicode)] public static extern int AssocQueryStringW(uint flags, int what, string of, string verb, System.Text.StringBuilder to, ref uint length);
        [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hwnd);
        [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hwnd);
        [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint from, uint to, bool attach);
        [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hwnd, int command);
        [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hwnd, IntPtr after, int x, int y, int w, int h, uint flags);
        [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr hwnd);
        [DllImport("user32.dll")] public static extern bool IsHungAppWindow(IntPtr hwnd);
        [DllImport("user32.dll")] public static extern IntPtr GetLastActivePopup(IntPtr hwnd);
        [DllImport("user32.dll")] public static extern IntPtr GetShellWindow();
        [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc proc, IntPtr lParam);
        [DllImport("user32.dll")] public static extern bool EnumChildWindows(IntPtr parent, EnumWindowsProc proc, IntPtr lParam);
        [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr hwnd);
        [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hwnd);
        [DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr hwnd);
        [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hwnd);
        [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hwnd, out RECT rect);
        [DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr hwnd, uint command);
        [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr hwnd, uint flags);
        [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT p);
        [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] public static extern IntPtr GetWindowLongPtr(IntPtr hwnd, int index);
        [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
        [DllImport("user32.dll", CharSet = CharSet.Unicode, EntryPoint = "GetWindowTextW")] public static extern int GetWindowText(IntPtr hwnd, StringBuilder text, int max);
        [DllImport("user32.dll", CharSet = CharSet.Unicode, EntryPoint = "GetClassNameW")] public static extern int GetClassName(IntPtr hwnd, StringBuilder text, int max);
        [DllImport("user32.dll")] public static extern bool GetGUIThreadInfo(uint thread, ref GUITHREADINFO info);
        [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint flags);
        [DllImport("user32.dll")] public static extern IntPtr MonitorFromPoint(POINT p, uint flags);
        [DllImport("user32.dll", EntryPoint = "GetMonitorInfoW")] public static extern bool GetMonitorInfo(IntPtr monitor, ref MONITORINFO info);
        [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr hwnd, int attribute, out int value, int size);
        [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr hwnd, int attribute, out RECT value, int size);
        [DllImport("user32.dll", EntryPoint = "PostMessageW")] public static extern bool PostMessage(IntPtr hwnd, uint message, IntPtr wParam, IntPtr lParam);

        // Processes
        [DllImport("kernel32.dll", SetLastError = true)] public static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
        [DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr handle);
        [DllImport("kernel32.dll")] public static extern IntPtr GetCurrentProcess();
        [DllImport("kernel32.dll")] public static extern bool TerminateProcess(IntPtr process, uint code);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true, EntryPoint = "QueryFullProcessImageNameW")]
        public static extern bool QueryFullProcessImageName(IntPtr process, uint flags, StringBuilder name, ref uint size);
        [DllImport("advapi32.dll", SetLastError = true)] public static extern bool OpenProcessToken(IntPtr process, uint access, out IntPtr token);
        [DllImport("advapi32.dll", SetLastError = true)] public static extern bool GetTokenInformation(IntPtr token, int infoClass, IntPtr info, int size, out int needed);
        [DllImport("advapi32.dll")] public static extern IntPtr GetSidSubAuthorityCount(IntPtr sid);
        [DllImport("advapi32.dll")] public static extern IntPtr GetSidSubAuthority(IntPtr sid, uint index);

        public static string ClassOf(IntPtr hwnd)
        {
            StringBuilder sb = new StringBuilder(256);
            GetClassName(hwnd, sb, sb.Capacity);
            return sb.ToString();
        }

        public static string TitleOf(IntPtr hwnd)
        {
            StringBuilder sb = new StringBuilder(512);
            GetWindowText(hwnd, sb, sb.Capacity);
            return sb.ToString();
        }

        public static long Style(IntPtr hwnd) { return GetWindowLongPtr(hwnd, -16).ToInt64(); }
        public static long ExStyle(IntPtr hwnd) { return GetWindowLongPtr(hwnd, -20).ToInt64(); }

        public static uint PidOf(IntPtr hwnd)
        {
            uint pid;
            GetWindowThreadProcessId(hwnd, out pid);
            return pid;
        }

        // Windows on other virtual desktops and suspended store apps are "visible" but cloaked.
        public static bool IsCloaked(IntPtr hwnd)
        {
            int value;
            return DwmGetWindowAttribute(hwnd, 14, out value, 4) == 0 && value != 0;
        }

        // Second opinion on password boxes, straight from the classic edit control's style.
        public static bool IsPasswordEdit(IntPtr hwnd)
        {
            if (hwnd == IntPtr.Zero) return false;
            if (ClassOf(hwnd).IndexOf("edit", StringComparison.OrdinalIgnoreCase) < 0) return false;
            return (Style(hwnd) & 0x20) != 0;
        }

        public static IntPtr RootAt(int x, int y)
        {
            POINT p; p.X = x; p.Y = y;
            IntPtr h = WindowFromPoint(p);
            return h == IntPtr.Zero ? h : GetAncestor(h, 2);
        }

        public static void SetDpiAwareness()
        {
            try { if (SetProcessDpiAwarenessContext(new IntPtr(-4))) return; }
            catch (EntryPointNotFoundException) { }
            try { if (SetProcessDpiAwareness(2) == 0) return; }
            catch (DllNotFoundException) { }
            catch (EntryPointNotFoundException) { }
            SetProcessDPIAware();
        }
    }

    // ------------------------------------------------------------------ Transport

    static class Wire
    {
        static readonly object gate = new object();
        static readonly Encoding utf8 = new UTF8Encoding(false);
        static readonly BlockingCollection<Action> events = new BlockingCollection<Action>(512);
        static Stream output;

        public static void Start()
        {
            output = Console.OpenStandardOutput();
            // Nothing but protocol lines may reach stdout, whatever a library prints.
            Console.SetOut(Console.Error);
            Thread t = new Thread(PumpEvents);
            t.IsBackground = true;
            t.Name = "events";
            t.Start();
        }

        public static Dictionary<string, object> Obj(params object[] pairs)
        {
            Dictionary<string, object> d = new Dictionary<string, object>();
            for (int i = 0; i + 1 < pairs.Length; i += 2) d[(string)pairs[i]] = pairs[i + 1];
            return d;
        }

        public static JavaScriptSerializer Json()
        {
            JavaScriptSerializer s = new JavaScriptSerializer();
            s.MaxJsonLength = int.MaxValue;
            s.RecursionLimit = 64;
            return s;
        }

        static void Send(object message)
        {
            byte[] bytes = utf8.GetBytes(Json().Serialize(message) + "\n");
            try
            {
                lock (gate)
                {
                    output.Write(bytes, 0, bytes.Length);
                    output.Flush();
                }
            }
            catch (IOException) { Program.Shutdown(0); }
            catch (ObjectDisposedException) { Program.Shutdown(0); }
        }

        public static void Reply(object id, object result) { Send(Obj("id", id, "result", result)); }

        public static void Fail(object id, string code, string message)
        {
            Send(Obj("id", id, "error", Obj("code", code, "message", message)));
        }

        // Events go through a queue so that a hook callback never waits for a pipe.
        public static void Later(Action work) { events.TryAdd(work); }

        public static void Event(string name, params object[] pairs)
        {
            Dictionary<string, object> d = Obj("event", name);
            for (int i = 0; i + 1 < pairs.Length; i += 2) d[(string)pairs[i]] = pairs[i + 1];
            Later(delegate { Send(d); });
        }

        public static void EventNow(Dictionary<string, object> d) { Send(d); }

        static void PumpEvents()
        {
            foreach (Action work in events.GetConsumingEnumerable())
            {
                try { work(); }
                catch (Exception e) { Log("event: " + e.Message); }
            }
        }

        public static void Log(string text)
        {
            try { Console.Error.WriteLine("asku-helper: " + text); }
            catch (Exception) { }
        }
    }

    // Reads request params and turns anything odd into bad_request.
    class Params
    {
        readonly Dictionary<string, object> map;
        public Params(Dictionary<string, object> m) { map = m; }

        static HelperError Bad(string key, string want)
        {
            return new HelperError("bad_request", "\"" + key + "\" must be " + want + ".");
        }

        object Raw(string key)
        {
            object v;
            return map.TryGetValue(key, out v) ? v : null;
        }

        public bool Has(string key) { return Raw(key) != null; }

        public double Num(string key) { return ToNumber(Raw(key), key); }

        // Any number the JSON reader may hand over, whatever it was written as.
        public static double ToNumber(object v, string key)
        {
            double d;
            if (v is int) d = (int)v;
            else if (v is long) d = (long)v;
            else if (v is decimal) d = (double)(decimal)v;
            else if (v is double) d = (double)v;
            else throw Bad(key, "a number");
            if (double.IsNaN(d) || Math.Abs(d) > 1e9) throw Bad(key, "a sensible number");
            return d;
        }

        // A list of exactly this many numbers, such as a rectangle.
        public double[] Numbers(string key, int count)
        {
            object v = Raw(key);
            IEnumerable list = v as IEnumerable;
            if (list == null || v is string) throw Bad(key, "a list of " + count + " numbers");
            List<double> all = new List<double>();
            foreach (object o in list) all.Add(ToNumber(o, key));
            if (all.Count != count) throw Bad(key, "a list of " + count + " numbers");
            return all.ToArray();
        }

        // A list of objects, each with its own names.
        public List<Dictionary<string, object>> Objects(string key)
        {
            object v = Raw(key);
            IEnumerable list = v as IEnumerable;
            if (list == null || v is string) throw Bad(key, "a list");
            List<Dictionary<string, object>> all = new List<Dictionary<string, object>>();
            foreach (object o in list)
            {
                Dictionary<string, object> d = o as Dictionary<string, object>;
                if (d == null) throw Bad(key, "a list of objects");
                all.Add(d);
            }
            return all;
        }

        // A window handle: may be far above what Num calls sensible.
        public IntPtr Handle(string key)
        {
            object v = Raw(key);
            if (v is int) return new IntPtr((int)v);
            if (v is long) return new IntPtr((long)v);
            throw Bad(key, "a window's number");
        }

        public double NumOr(string key, double fallback) { return Has(key) ? Num(key) : fallback; }
        public int Int(string key) { return (int)Math.Round(Num(key)); }
        public int IntOr(string key, int fallback) { return Has(key) ? Int(key) : fallback; }

        public bool BoolOr(string key, bool fallback)
        {
            object v = Raw(key);
            if (v == null) return fallback;
            if (v is bool) return (bool)v;
            throw Bad(key, "true or false");
        }

        public string Str(string key)
        {
            string s = Raw(key) as string;
            if (s == null) throw Bad(key, "text");
            return s;
        }

        public string StrOr(string key, string fallback) { return Has(key) ? Str(key) : fallback; }

        /// A list of words, or an empty one when it was not sent.
        public List<string> Words(string key)
        {
            List<string> all = new List<string>();
            IEnumerable list = Raw(key) as IEnumerable;
            if (list == null || list is string) return all;
            foreach (object o in list) if (o is string && ((string)o).Length > 0) all.Add(((string)o).ToLowerInvariant());
            return all;
        }
        public HashSet<uint> Pids(string key)
        {
            HashSet<uint> set = new HashSet<uint>();
            object v = Raw(key);
            if (v == null) return set;
            IEnumerable list = v as IEnumerable;
            if (list == null || v is string) throw Bad(key, "a list of numbers");
            foreach (object o in list)
            {
                if (!(o is int) || (int)o < 0) throw Bad(key, "a list of numbers");
                set.Add((uint)(int)o);
            }
            return set;
        }
    }

    // ------------------------------------------------------------------ Program

    static class Program
    {
        class Request { public object Id; public string Method; public Params P; }

        const string Version = "1.0.2";
        static readonly BlockingCollection<Request> queue = new BlockingCollection<Request>();
        static int exiting;

        public static bool Exiting { get { return Thread.VolatileRead(ref exiting) != 0; } }

        // UI Automation clients belong on multithreaded threads that own no windows.
        [MTAThread]
        static int Main()
        {
            // Must run before anything that touches a window or a screen size.
            Native.SetDpiAwareness();
            Wire.Start();
            AppDomain.CurrentDomain.UnhandledException += delegate(object s, UnhandledExceptionEventArgs e)
            {
                Wire.Log("crash: " + e.ExceptionObject);
            };
            int size = Marshal.SizeOf(typeof(Native.INPUT));
            if (size != 40)
            {
                Wire.Log("INPUT is " + size + " bytes, expected 40. Build for x64.");
                return 2;
            }

            Hooks.Start();
            Speech.StartThread();
            Eyes.WarmUp();
            Apps.WarmUp();
            Thread worker = new Thread(Work);
            worker.IsBackground = true;
            worker.Name = "requests";
            worker.SetApartmentState(ApartmentState.MTA);
            worker.Start();

            using (StreamReader input = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false)))
            {
                while (true)
                {
                    string line;
                    try { line = input.ReadLine(); }
                    catch (IOException) { break; }
                    if (line == null) break;
                    line = line.Trim().TrimStart('\uFEFF');
                    if (line.Length > 0) Receive(line);
                }
                Shutdown(0);
            }
            return 0;
        }

        static void Receive(string line)
        {
            Dictionary<string, object> message = null;
            try { message = Wire.Json().DeserializeObject(line) as Dictionary<string, object>; }
            catch (Exception) { }
            if (message == null)
            {
                Wire.Fail(null, "bad_request", "That line is not a JSON object.");
                return;
            }
            object id;
            message.TryGetValue("id", out id);
            object method;
            message.TryGetValue("method", out method);
            object raw;
            message.TryGetValue("params", out raw);
            Dictionary<string, object> map = raw as Dictionary<string, object>;
            if (!(method is string) || (raw != null && map == null))
            {
                Wire.Fail(id, "bad_request", "A request needs a method name, and params must be an object.");
                return;
            }
            Request r = new Request();
            r.Id = id;
            r.Method = (string)method;
            r.P = new Params(map != null ? map : new Dictionary<string, object>());
            // A new look through a video begins unstopped. Stopping one must not wait behind the look it stops.
            if (r.Method == "film") Film.Begin();
            if (r.Method == "film_stop") Film.Stop();
            // These never wait behind a slow click or snapshot.
            if (r.Method == "ping" || r.Method == "speech_start" || r.Method == "speech_stop" || r.Method == "film_stop") Answer(r);
            else queue.Add(r);
        }

        static void Work()
        {
            foreach (Request r in queue.GetConsumingEnumerable())
            {
                if (Exiting) return;
                Answer(r);
            }
        }

        static void Answer(Request r)
        {
            object result;
            try { result = Run(r.Method, r.P); }
            catch (HelperError e) { Wire.Fail(r.Id, e.Code, e.Message); return; }
            catch (ElementNotAvailableException) { Wire.Fail(r.Id, "stale", "That element is gone."); return; }
            catch (Exception e)
            {
                Wire.Log(r.Method + ": " + e);
                Wire.Fail(r.Id, "failed", e.Message);
                return;
            }
            Wire.Reply(r.Id, result);
        }

        static object Run(string method, Params p)
        {
            Dictionary<string, object> nothing = new Dictionary<string, object>();
            switch (method)
            {
                case "ping": return Wire.Obj("version", Version, "platform", "win");
                case "permissions":
                    string ask = p.StrOr("request", "screen");
                    if (ask != "screen" && ask != "control" && ask != "speech")
                        throw new HelperError("bad_request", "\"request\" must be screen, control or speech.");
                    return Wire.Obj("screen", "granted", "control", "granted", "speech", "granted");
                case "shortcut": return nothing;   // Windows gives a shortcut to one app only
                case "watch": return nothing;   // pictures are quick enough one by one
                case "teach":
                {
                    bool on = p.BoolOr("on", false);
                    Teach.Set(on, p.IntOr("own", 0), p.Words("blocked").ToArray());
                    return Wire.Obj("on", on);
                }
                case "wake": return nothing;   // Windows apps list their controls when asked
                case "snapshot": return Eyes.Snapshot(p);
                case "prompt": return Eyes.Prompt(p.StrOr("name", ""));
                case "element_at": return Eyes.ElementAt(p.Int("x"), p.Int("y"));
                case "click": return Hands.Click(p);
                case "drag": Hands.Drag(p.Int("fromX"), p.Int("fromY"), p.Int("toX"), p.Int("toY")); return nothing;
                case "scroll": Hands.Scroll(p.Int("x"), p.Int("y"), p.NumOr("dx", 0), p.NumOr("dy", 0)); return nothing;
                case "hover": return Hands.Hover(p.Int("x"), p.Int("y"));
                case "type": Hands.Reach(p); Hands.Type(p); return nothing;
                case "key": Hands.Reach(p); Hands.Key(p.Str("keys")); return nothing;
                case "open_app": return Wire.Obj("app", Apps.Open(p.Str("name")));
                case "quit_app": return Apps.Quit(p.Str("name"), p.Has("own") ? (uint)p.Int("own") : 0);
                case "clear_notices": return Notices.Clear(p.BoolOr("look", false));
                case "film": return Film.Run(p);
                case "film_stop": return nothing;   // done the moment it arrived, see Receive
                case "open_url": Apps.OpenUrl(p.Str("url")); return nothing;
                case "apps": return Wire.Obj("apps", Apps.List());
                case "focus": Apps.Focus(p.Int("pid")); return nothing;
                case "opens_with": return Wire.Obj("kind", Apps.OpensWith(p.Str("ending")));
                case "window": return Apps.WindowInfo(p);
                case "windows": return Apps.Seen(p);
                case "read_text": return Apps.ReadText(p);
                case "arrange": Hands.Stay(p); Arrange.Window(p); return nothing;
                case "close_window": Apps.Close(p.Handle("id")); return nothing;
                case "speech_start": Speech.Begin(p.StrOr("locale", "")); return nothing;
                case "speech_hints": return nothing;
                case "speech_next": return nothing;   // Windows ends each phrase by itself
                case "speech_stop": Speech.End(); return nothing;
            }
            throw new HelperError("bad_request", "Unknown method \"" + method + "\".");
        }

        public static void Shutdown(int code)
        {
            if (Interlocked.Exchange(ref exiting, 1) != 0) return;
            // Whatever hangs below, the helper must not outlive the app.
            Thread guard = new Thread(delegate()
            {
                Thread.Sleep(2000);
                Native.TerminateProcess(Native.GetCurrentProcess(), (uint)code);
            });
            guard.IsBackground = true;
            guard.Start();
            Hands.ReleaseMouse();
            Hooks.Stop();
            Speech.Abandon();
            Environment.Exit(code);
        }
    }

    // Runs work on its own thread so that a frozen app cannot freeze the helper.
    static class Timed
    {
        // False when it did not finish in time. The thread is left to end by itself.
        public static bool Run(Action work, int ms)
        {
            return Run(work, ms, ApartmentState.MTA);
        }

        public static bool Run(Action work, int ms, ApartmentState apartment)
        {
            Exception error = null;
            Thread t = new Thread(delegate()
            {
                try { work(); }
                catch (Exception e) { error = e; }
            });
            t.IsBackground = true;
            t.SetApartmentState(apartment);
            t.Start();
            if (!t.Join(ms)) return false;
            if (error != null) ExceptionDispatchInfo.Capture(error).Throw();
            return true;
        }
    }

    // ------------------------------------------------------------------ What the person does

    static class Hooks
    {
        struct Sample { public long At; public int X; public int Y; }

        // Kept in fields: the garbage collector must not take callbacks Windows still holds.
        static readonly Native.HookProc mouseProc = OnMouse;
        static readonly Native.HookProc keyProc = OnKey;
        static readonly Native.WinEventProc frontProc = OnFront;

        static readonly Stopwatch clock = Stopwatch.StartNew();
        static readonly Queue<Sample> trail = new Queue<Sample>();
        static long lastMouse = -1000, lastClick = -1000, lastKey = -1000;
        static bool escapeDown;
        static uint frontPid;

        static IntPtr mouseHook, keyHook, frontHook;
        static uint threadId;
        static Thread thread;

        public static void Start()
        {
            ManualResetEvent ready = new ManualResetEvent(false);
            thread = new Thread(delegate() { Loop(ready); });
            thread.IsBackground = true;
            thread.Name = "hooks";
            // Windows drops low-level hooks that answer slowly.
            thread.Priority = ThreadPriority.Highest;
            thread.Start();
            ready.WaitOne(3000);
        }

        public static void Stop()
        {
            if (threadId == 0) return;
            Native.PostThreadMessage(threadId, 0x0012, IntPtr.Zero, IntPtr.Zero);
            thread.Join(700);
        }

        static void Loop(ManualResetEvent ready)
        {
            Native.MSG msg;
            // Makes sure this thread has a message queue before anyone posts to it.
            Native.PeekMessage(out msg, IntPtr.Zero, 0, 0, 0);
            threadId = Native.GetCurrentThreadId();
            IntPtr front = Native.GetForegroundWindow();
            if (front != IntPtr.Zero) { frontPid = Apps.RealPid(front); Apps.WasFront(front); }
            frontHook = Native.SetWinEventHook(3, 3, IntPtr.Zero, frontProc, 0, 0, 2);
            Hook();
            Native.SetTimer(IntPtr.Zero, UIntPtr.Zero, 120, IntPtr.Zero);
            long hooked = clock.ElapsedMilliseconds;
            ready.Set();
            while (Native.GetMessage(out msg, IntPtr.Zero, 0, 0) > 0)
            {
                // Windows removes a slow hook without telling us, so put it back now and then.
                if (msg.message == 0x0113)
                {
                    LookAtPointer();
                    if (clock.ElapsedMilliseconds - hooked >= 30000) { hooked = clock.ElapsedMilliseconds; Hook(); }
                }
                else Native.DispatchMessage(ref msg);
            }
            if (mouseHook != IntPtr.Zero) Native.UnhookWindowsHookEx(mouseHook);
            if (keyHook != IntPtr.Zero) Native.UnhookWindowsHookEx(keyHook);
            if (frontHook != IntPtr.Zero) Native.UnhookWinEvent(frontHook);
        }

        static void Hook()
        {
            IntPtr module = Native.GetModuleHandle(null);
            IntPtr mouse = Native.SetWindowsHookEx(14, mouseProc, module, 0);
            if (mouse == IntPtr.Zero) Wire.Log("mouse hook failed: " + Marshal.GetLastWin32Error());
            else
            {
                if (mouseHook != IntPtr.Zero) Native.UnhookWindowsHookEx(mouseHook);
                mouseHook = mouse;
            }
            IntPtr key = Native.SetWindowsHookEx(13, keyProc, module, 0);
            if (key == IntPtr.Zero) Wire.Log("keyboard hook failed: " + Marshal.GetLastWin32Error());
            else
            {
                if (keyHook != IntPtr.Zero) Native.UnhookWindowsHookEx(keyHook);
                keyHook = key;
            }
        }

        // On a busy computer Windows can skip the mouse hook, so the pointer itself is looked at as well.
        public static volatile int OursAt = Environment.TickCount - 100000;
        // Where the helper last put the pointer. Far off every screen until it has moved it once.
        public static volatile int OursX = -1000000, OursY = -1000000;
        static Native.POINT seen;
        static bool haveSeen;

        // Until when input that a program made counts as ours, see Acting.
        static volatile int actingUntil = Environment.TickCount - 100000;

        // Windows presses some old controls (menus, toolbar buttons, list headers) for UI Automation by moving and
        // clicking the mouse itself, from inside this program. That input does not carry our mark. So while such a press
        // runs, and for this long after, input that a program made is not the person's. What comes from their own mouse
        // and keyboard is never marked as made by a program, and is still told.
        public static void Acting(int ms)
        {
            actingUntil = unchecked(Environment.TickCount + ms);
            OursAt = Environment.TickCount;
        }

        static bool StillActing() { return unchecked(actingUntil - Environment.TickCount) > 0; }

        static bool Ours(IntPtr mark, bool madeByProgram)
        {
            return mark == Native.OurMark || (madeByProgram && StillActing());
        }

        static void LookAtPointer()
        {
            Native.POINT now;
            if (!Native.GetCursorPos(out now)) return;
            Native.POINT was = seen;
            bool had = haveSeen;
            seen = now;
            haveSeen = true;
            if (!had || StillActing() || unchecked(Environment.TickCount - OursAt) < 400) return;
            // On a computer that stood still for a moment this look can come late. A pointer that rests where we put it was not moved by the person.
            if (Math.Abs((long)now.X - OursX) <= 1 && Math.Abs((long)now.Y - OursY) <= 1) return;
            double dx = now.X - was.X, dy = now.Y - was.Y;
            if (dx * dx + dy * dy >= 24 * 24) Report("mouse", ref lastMouse, now.X, now.Y);
        }

        static void Report(string kind, ref long last, int x, int y)
        {
            // Whoever uses their mouse or keys ends a look through a video at once.
            Film.Took();
            long now = clock.ElapsedMilliseconds;
            if (now - last < 200) return;
            last = now;
            Wire.Event("user_input", "kind", kind, "x", x, "y", y);
        }

        static IntPtr OnMouse(int code, IntPtr wParam, IntPtr lParam)
        {
            if (code >= 0)
            {
                Native.MSLLHOOKSTRUCT m = (Native.MSLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(Native.MSLLHOOKSTRUCT));
                int message = wParam.ToInt32();
                // 1 in the flags: made by a program.
                bool ours = Ours(m.dwExtraInfo, (m.flags & 1) != 0);
                if (Teach.On && !ours && message != 0x0200) Teach.Mouse(message, m.pt.X, m.pt.Y, m.mouseData);
                if (ours)
                {
                    // Our own jump must not count as distance the person moved.
                    if (message == 0x0200) trail.Clear();
                }
                else if (message == 0x0200) Moved(m.pt.X, m.pt.Y);
                else if (message == 0x0201 || message == 0x0204 || message == 0x0207 || message == 0x020B ||
                    message == 0x020A || message == 0x020E)
                    // A wheel turn is as deliberate as a click, and the Mac helper reports it the same way.
                    Report("click", ref lastClick, m.pt.X, m.pt.Y);
            }
            return Native.CallNextHookEx(IntPtr.Zero, code, wParam, lParam);
        }

        static void Moved(int x, int y)
        {
            long now = clock.ElapsedMilliseconds;
            while (trail.Count > 0 && now - trail.Peek().At > 250) trail.Dequeue();
            foreach (Sample s in trail)
            {
                double dx = x - s.X, dy = y - s.Y;
                if (dx * dx + dy * dy < 24 * 24) continue;
                Report("mouse", ref lastMouse, x, y);
                break;
            }
            Sample here;
            here.At = now; here.X = x; here.Y = y;
            trail.Enqueue(here);
        }

        static IntPtr OnKey(int code, IntPtr wParam, IntPtr lParam)
        {
            if (code >= 0)
            {
                Native.KBDLLHOOKSTRUCT k = (Native.KBDLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(Native.KBDLLHOOKSTRUCT));
                // 0x10 in the flags: made by a program.
                if (!Ours(k.dwExtraInfo, (k.flags & 0x10) != 0))
                {
                    int message = wParam.ToInt32();
                    bool down = message == 0x0100 || message == 0x0104;
                    if (k.vkCode == 0x1B)
                    {
                        // Holding Escape repeats; one event is enough.
                        if (down && !escapeDown) { Film.Took(); Wire.Event("escape"); if (Teach.On) Teach.Key(k.vkCode); }
                        escapeDown = down;
                    }
                    else if (down && !IsModifier(k.vkCode))
                    {
                        if (Teach.On) Teach.Key(k.vkCode);
                        Native.POINT p;
                        Native.GetCursorPos(out p);
                        Report("key", ref lastKey, p.X, p.Y);
                    }
                }
            }
            return Native.CallNextHookEx(IntPtr.Zero, code, wParam, lParam);
        }

        // Holding only Shift or Ctrl does nothing yet.
        static bool IsModifier(uint vk)
        {
            return (vk >= 0x10 && vk <= 0x12) || (vk >= 0xA0 && vk <= 0xA5) || vk == 0x5B || vk == 0x5C;
        }

        static void OnFront(IntPtr hook, uint ev, IntPtr hwnd, int idObject, int idChild, uint t, uint time)
        {
            if (hwnd == IntPtr.Zero) return;
            Apps.WasFront(hwnd);
            // Finding the name reads files, so it happens on the event thread, not here.
            Wire.Later(delegate
            {
                uint pid = Apps.RealPid(hwnd);
                if (pid == 0 || pid == frontPid) return;
                frontPid = pid;
                string name = Apps.NameOf(pid, hwnd);
                Wire.EventNow(Wire.Obj("event", "front", "app", name, "pid", (int)pid));
                if (Teach.On) Teach.Front(name, (int)pid, hwnd);
            });
        }
    }

    // ------------------------------------------------------------------ Watching the person do a task once

    // While this is on, what the person does themselves is told to the app as "shown" events: the control under each
    // click, what a box holds when they leave it, shortcuts, the app in front and the address a browser shows. Keys are
    // never told one by one, a password box is never read, and nothing is kept here. It turns itself off after six minutes.
    static class Teach
    {
        public static volatile bool On;
        static volatile int own;
        static volatile string[] blocked = new string[0];
        static int round;
        static readonly BlockingCollection<Action> work = new BlockingCollection<Action>();
        static readonly Stopwatch clock = Stopwatch.StartNew();
        static Thread thread;
        static Timer off, again, soon;

        // Only touched on the worker thread.
        static Eyes.BoxSeen box;
        static string boxApp = "", boxWindow = "", lastAddress = "";
        static bool dirty;

        // Only touched on the hook thread.
        static long lastClick = -10000, lastScroll = -10000;
        static int lastX, lastY;
        static bool lastRight;

        public static void Set(bool on, int ownPid, string[] names)
        {
            if (thread == null)
            {
                thread = new Thread(Loop);
                thread.IsBackground = true;
                thread.Name = "teach";
                thread.Start();
            }
            // Waited for, so what the last box held is told before the app hears that the watching has ended.
            ManualResetEvent done = new ManualResetEvent(false);
            Later(delegate
            {
                try { Apply(on, ownPid, names); }
                finally { done.Set(); }
            });
            done.WaitOne(3000);
        }

        static void Apply(bool on, int ownPid, string[] names)
        {
            if (!on) Flush();
            own = ownPid;
            blocked = names;
            box = null;
            dirty = false;
            lastAddress = "";
            On = on;
            int mine = Interlocked.Increment(ref round);
            if (off != null) off.Dispose();
            off = null;
            if (!on) return;
            // Where they begin: the app that is in front, unless that is Asku himself.
            IntPtr front = Native.GetForegroundWindow();
            if (front != IntPtr.Zero && !Mine(front))
            {
                Tell("app", "app", Apps.NameOf(Apps.RealPid(front), front), "window", Native.TitleOf(front));
                Address(front);
            }
            off = new Timer(delegate
            {
                Later(delegate
                {
                    if (Thread.VolatileRead(ref round) != mine || !On) return;
                    Flush();
                    On = false;
                });
            }, null, 360000, Timeout.Infinite);
        }

        static void Later(Action a) { work.Add(a); }

        static void Loop()
        {
            foreach (Action a in work.GetConsumingEnumerable())
            {
                try { a(); }
                catch (Exception e) { Wire.Log("teach: " + e.Message); }
            }
        }

        static bool Mine(IntPtr hwnd)
        {
            return hwnd != IntPtr.Zero && (int)Apps.RealPid(hwnd) == own;
        }

        // From the mouse hook, which has to answer at once: the looking happens on the worker thread.
        public static void Mouse(int message, int x, int y, uint data)
        {
            long now = clock.ElapsedMilliseconds;
            if (message == 0x0201 || message == 0x0204)
            {
                bool right = message == 0x0204;
                bool twice = right == lastRight && now - lastClick < 500 && Math.Abs(x - lastX) < 5 && Math.Abs(y - lastY) < 5;
                lastClick = twice ? -10000 : now;
                lastX = x;
                lastY = y;
                lastRight = right;
                Later(delegate { Flush(); Click(x, y, right, twice); });
            }
            else if (message == 0x020A && now - lastScroll >= 1000)
            {
                lastScroll = now;
                int dy = (short)(data >> 16) > 0 ? -1 : 1;
                Later(delegate { Tell("scroll", "dy", dy); });
            }
        }

        static bool Held(int vk) { return (Native.GetAsyncKeyState(vk) & 0x8000) != 0; }

        static string KeyName(uint vk)
        {
            if (vk >= 0x41 && vk <= 0x5A) return ((char)('a' + (vk - 0x41))).ToString();
            if (vk >= 0x30 && vk <= 0x39) return ((char)('0' + (vk - 0x30))).ToString();
            if (vk >= 0x70 && vk <= 0x7B) return "f" + (vk - 0x70 + 1).ToString(CultureInfo.InvariantCulture);
            switch (vk)
            {
                case 0x0D: return "enter";
                case 0x09: return "tab";
                case 0x1B: return "escape";
                case 0x20: return "space";
                case 0x08: return "backspace";
                case 0x2E: return "delete";
                case 0x25: return "left";
                case 0x26: return "up";
                case 0x27: return "right";
                case 0x28: return "down";
                case 0x24: return "home";
                case 0x23: return "end";
                case 0x21: return "pageup";
                case 0x22: return "pagedown";
            }
            return null;
        }

        // From the keyboard hook. Letters, digits and signs are words: they are never told, only what the box holds afterwards.
        public static void Key(uint vk)
        {
            bool ctrl = Held(0x11), alt = Held(0x12), shift = Held(0x10), win = Held(0x5B) || Held(0x5C);
            string name = KeyName(vk);
            bool letter = name == null || name.Length == 1 || name == "space" || name == "backspace" || name == "delete";
            // Ctrl with Alt is how some keyboards write their own letters.
            if (letter && !win && (ctrl == alt)) { Typing(); return; }
            if (name == null) return;
            if (ctrl && !alt && !win && name == "v") { Typing(); return; }   // pasted words are read from the box like typed ones
            bool moves = !ctrl && !alt && !win && (name == "left" || name == "right" || name == "up" || name == "down" || name == "home" || name == "end");
            string keys = (ctrl ? "ctrl+" : "") + (alt ? "alt+" : "") + (shift ? "shift+" : "") + (win ? "win+" : "") + name;
            bool enters = name == "enter";
            Later(delegate
            {
                if (moves && dirty) return;   // moving about inside the words they are typing
                Flush();
                Tell("key", "keys", keys);
                if (enters) AddressSoon();
            });
        }

        static void Typing()
        {
            Later(delegate
            {
                IntPtr front = Native.GetForegroundWindow();
                if (front == IntPtr.Zero || Mine(front)) return;   // words for Asku himself
                dirty = true;
                if (box == null) Read(front);
            });
            // A little after the last key, what the box holds is looked at once more: a Return may empty it.
            if (again == null) again = new Timer(delegate { Later(delegate { if (On && dirty && box != null && !box.Secure) { string now = Eyes.HeldBy(box); if (now.Length > 0) box.Value = now; } }); }, null, Timeout.Infinite, Timeout.Infinite);
            again.Change(80, Timeout.Infinite);
        }

        static void Read(IntPtr front)
        {
            Eyes.BoxSeen b = Eyes.FocusedBox();
            if (b == null) return;
            box = b;
            boxApp = Apps.NameOf(Apps.RealPid(front), front);
            boxWindow = Native.TitleOf(front);
        }

        // Tells what the box held when they left it.
        static void Flush()
        {
            if (!dirty) { box = null; return; }
            dirty = false;
            Eyes.BoxSeen b = box;
            box = null;
            if (b == null) { Tell("typed", "role", "other", "name", "", "text", "", "secure", false); return; }
            if (!b.Secure)
            {
                string now = Eyes.HeldBy(b);
                if (now.Length > 0) b.Value = now;
            }
            Tell("typed", "role", b.Role, "name", b.Name, "text", b.Secure ? "" : b.Value, "secure", b.Secure, "app", boxApp, "window", boxWindow);
        }

        static void Click(int x, int y, bool right, bool twice)
        {
            IntPtr root = Native.RootAt(x, y);
            if (root == IntPtr.Zero || Mine(root)) return;
            Dictionary<string, object> at = Eyes.ElementAt(x, y) as Dictionary<string, object>;
            string role = "other", name = "";
            bool secure = false;
            if (at != null)
            {
                object v;
                if (at.TryGetValue("role", out v) && v is string && ((string)v).Length > 0) role = (string)v;
                if (at.TryGetValue("name", out v) && v is string) name = (string)v;
                if (at.TryGetValue("secure", out v) && v is bool) secure = (bool)v;
            }
            if (name.Length > 120) name = name.Substring(0, 120);
            Tell("click", "role", role, "name", name, "secure", secure, "right", right, "double", twice, "app", Apps.NameOf(Apps.RealPid(root), root), "window", Native.TitleOf(root));
            AddressSoon();
        }

        // Called on the event thread when another app comes to the front.
        public static void Front(string name, int pid, IntPtr hwnd)
        {
            Later(delegate
            {
                Flush();
                if (pid == own) return;
                Tell("app", "app", name, "window", Native.TitleOf(hwnd));
                AddressSoon();
            });
        }

        static bool IsBrowser(IntPtr hwnd)
        {
            string exe = Path.GetFileNameWithoutExtension(Apps.PathOf(Apps.RealPid(hwnd))).ToLowerInvariant();
            return exe == "chrome" || exe == "msedge" || exe == "firefox" || exe == "brave" || exe == "opera" || exe == "vivaldi" || exe == "arc" || exe == "zen";
        }

        // A page takes a moment to open, so the address is read a little later.
        static void AddressSoon()
        {
            if (soon == null) soon = new Timer(delegate { Later(delegate { if (On) Address(Native.GetForegroundWindow()); }); }, null, Timeout.Infinite, Timeout.Infinite);
            soon.Change(1500, Timeout.Infinite);
        }

        static void Address(IntPtr front)
        {
            if (front == IntPtr.Zero || Mine(front) || !IsBrowser(front)) return;
            string url = Eyes.AddressOf(front).Trim();
            if (url.Length == 0 || url.IndexOf(' ') >= 0) return;
            // Browsers leave the beginning out.
            if (!url.StartsWith("http://", StringComparison.OrdinalIgnoreCase) && !url.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
            {
                if (url.IndexOf('.') < 0 || url.IndexOf("://", StringComparison.Ordinal) >= 0) return;
                url = "https://" + url;
            }
            if (url == lastAddress) return;
            lastAddress = url;
            Tell("url", "url", url, "app", Apps.NameOf(Apps.RealPid(front), front));
        }

        // Nothing from Asku's own window or from an app on the list of those he leaves alone is ever told.
        static void Tell(string kind, params object[] pairs)
        {
            if (!On) return;
            Dictionary<string, object> d = Wire.Obj("event", "shown", "kind", kind);
            for (int i = 0; i + 1 < pairs.Length; i += 2) d[(string)pairs[i]] = pairs[i + 1];
            if (!d.ContainsKey("app"))
            {
                IntPtr front = Native.GetForegroundWindow();
                if (front == IntPtr.Zero || Mine(front)) return;
                d["app"] = Apps.NameOf(Apps.RealPid(front), front);
                d["window"] = Native.TitleOf(front);
            }
            string app = ((string)d["app"] ?? "").ToLowerInvariant();
            if (app.Length == 0) return;
            foreach (string b in blocked) if (b.Length > 0 && app.Contains(b)) return;
            Wire.EventNow(d);
        }
    }

    // ------------------------------------------------------------------ Apps and windows

    static class Apps
    {
        static readonly ConcurrentDictionary<string, string> names = new ConcurrentDictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        static readonly int ownIntegrity = Integrity((uint)Process.GetCurrentProcess().Id);

        // Store apps live inside a frame window owned by another process. This finds the app itself.
        public static uint RealPid(IntPtr hwnd)
        {
            uint pid = Native.PidOf(hwnd);
            if (Native.ClassOf(hwnd) != "ApplicationFrameWindow") return pid;
            uint inner = 0;
            Native.EnumChildWindows(hwnd, delegate(IntPtr child, IntPtr l)
            {
                uint other = Native.PidOf(child);
                if (other == pid || Native.ClassOf(child) != "Windows.UI.Core.CoreWindow") return true;
                inner = other;
                return false;
            }, IntPtr.Zero);
            return inner != 0 ? inner : pid;
        }

        public static string PathOf(uint pid)
        {
            IntPtr h = Native.OpenProcess(0x1000, false, pid);
            if (h == IntPtr.Zero) return "";
            try
            {
                StringBuilder sb = new StringBuilder(1024);
                uint size = (uint)sb.Capacity;
                return Native.QueryFullProcessImageName(h, 0, sb, ref size) ? sb.ToString() : "";
            }
            finally { Native.CloseHandle(h); }
        }

        public static string NameOf(uint pid, IntPtr hwnd)
        {
            string path = PathOf(pid);
            string name = "";
            if (path.Length > 0 && !names.TryGetValue(path, out name))
            {
                name = "";
                try { name = FileVersionInfo.GetVersionInfo(path).FileDescription; }
                catch (Exception) { }
                name = name == null ? "" : name.Trim();
                names[path] = name;
            }
            if (!string.IsNullOrEmpty(name)) return name;
            if (hwnd != IntPtr.Zero && Native.ClassOf(hwnd) == "ApplicationFrameWindow")
            {
                string title = Native.TitleOf(hwnd);
                if (title.Length > 0) return title;
            }
            return path.Length > 0 ? Path.GetFileNameWithoutExtension(path) : "";
        }

        public static bool IsShell(IntPtr h)
        {
            string c = Native.ClassOf(h);
            return c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd";
        }

        // The windows a person would call an app: what the taskbar shows.
        static bool IsAppWindow(IntPtr h)
        {
            if (!Native.IsWindowVisible(h) || Native.IsCloaked(h) || IsShell(h)) return false;
            long ex = Native.ExStyle(h);
            bool appWindow = (ex & 0x40000) != 0;
            if ((ex & 0x80) != 0 && !appWindow) return false;
            if (Native.GetWindow(h, 4) != IntPtr.Zero && !appWindow) return false;
            return Native.TitleOf(h).Length > 0;
        }

        // Every top-level window, front to back.
        public static List<IntPtr> TopLevel()
        {
            List<IntPtr> all = new List<IntPtr>();
            Native.EnumWindows(delegate(IntPtr h, IntPtr l) { all.Add(h); return true; }, IntPtr.Zero);
            return all;
        }

        static List<IntPtr> AppWindows()
        {
            return TopLevel().FindAll(IsAppWindow);
        }

        public static object List()
        {
            IntPtr fg = Native.GetForegroundWindow();
            uint front = fg == IntPtr.Zero ? 0 : RealPid(fg);
            List<object> list = new List<object>();
            HashSet<uint> seen = new HashSet<uint>();
            foreach (IntPtr h in AppWindows())
            {
                uint pid = RealPid(h);
                if (!seen.Add(pid)) continue;
                list.Add(Wire.Obj("name", NameOf(pid, h), "pid", (int)pid, "front", pid == front));
            }
            return list;
        }

        // Windows in the order they were last in front, newest last.
        static readonly List<IntPtr> recent = new List<IntPtr>();

        public static void WasFront(IntPtr hwnd)
        {
            lock (recent)
            {
                recent.Remove(hwnd);
                recent.Add(hwnd);
                if (recent.Count > 16) recent.RemoveAt(0);
            }
        }

        // The window the person is working in, never one that belongs to the assistant.
        public static IntPtr FrontWindow(HashSet<uint> excluded)
        {
            IntPtr fg = Native.GetForegroundWindow();
            if (fg != IntPtr.Zero && Native.IsWindowVisible(fg) && !Excluded(fg, excluded)) return fg;
            // While the assistant has the keyboard, the person's window is the one they came from. Stacking order
            // would give a window that is merely kept on top.
            List<IntPtr> before;
            lock (recent) before = new List<IntPtr>(recent);
            for (int i = before.Count - 1; i >= 0; i--)
            {
                IntPtr h = before[i];
                if (Native.IsWindowVisible(h) && !Native.IsIconic(h) && !Native.IsCloaked(h) && !IsShell(h) && !Excluded(h, excluded) && Native.TitleOf(h).Length > 0) return h;
            }
            foreach (IntPtr h in TopLevel())
            {
                if (!Native.IsWindowVisible(h) || Native.IsIconic(h) || Native.IsCloaked(h) || IsShell(h)) continue;
                if (Excluded(h, excluded)) continue;
                long ex = Native.ExStyle(h);
                if ((ex & 0x08000000) != 0 || ((ex & 0x80) != 0 && (ex & 0x40000) == 0)) continue;
                IntPtr owner = Native.GetWindow(h, 4);
                if (owner == IntPtr.Zero ? Native.TitleOf(h).Length == 0 : !Native.IsWindowVisible(owner)) continue;
                Native.RECT r;
                if (!Native.GetWindowRect(h, out r) || r.Width < 40 || r.Height < 40) continue;
                return h;
            }
            return Native.GetShellWindow();
        }

        static bool Excluded(IntPtr h, HashSet<uint> excluded)
        {
            return excluded.Contains(Native.PidOf(h)) || excluded.Contains(RealPid(h));
        }

        // The window plus the menus, lists and dialogs its app has open above it.
        public static List<IntPtr> WithPopups(IntPtr main)
        {
            List<IntPtr> roots = new List<IntPtr>();
            uint pid = Native.PidOf(main), real = RealPid(main);
            IntPtr owner = Native.GetAncestor(main, 3);
            foreach (IntPtr h in TopLevel())
            {
                if (h == main) break;
                uint p = Native.PidOf(h);
                if ((p != pid && p != real) || !Native.IsWindowVisible(h) || Native.IsCloaked(h)) continue;
                if (!Native.IsWindowEnabled(h)) continue;
                Native.RECT r;
                if (!Native.GetWindowRect(h, out r) || r.Width < 8 || r.Height < 8) continue;
                string c = Native.ClassOf(h);
                long style = Native.Style(h);
                bool barePopup = (style & 0x80000000L) != 0 && (style & 0x00C00000L) != 0x00C00000L;
                if (c == "#32768" || c == "ComboLBox" || Native.GetAncestor(h, 3) == owner || (barePopup && p == real)) roots.Add(h);
                if (roots.Count >= 8) break;
            }
            roots.Add(main);
            return roots;
        }

        // ---- Bringing windows forward

        public static bool BringToFront(IntPtr hwnd)
        {
            if (Native.IsIconic(hwnd))
            {
                Native.ShowWindowAsync(hwnd, 9);
                for (int i = 0; i < 20 && Native.IsIconic(hwnd); i++) Thread.Sleep(20);
            }
            IntPtr target = Native.GetLastActivePopup(hwnd);
            if (target == IntPtr.Zero || !Native.IsWindowVisible(target)) target = hwnd;
            if (IsFront(target)) return true;

            // Only the process behind the latest input may change the front window.
            // An empty mouse event makes that us without moving anything.
            Hands.Nudge();
            Native.SetForegroundWindow(target);
            if (WaitFront(target, 150)) return true;

            Native.MSG msg;
            Native.PeekMessage(out msg, IntPtr.Zero, 0, 0, 0);
            uint ignored;
            uint me = Native.GetCurrentThreadId();
            IntPtr fg = Native.GetForegroundWindow();
            uint other = fg == IntPtr.Zero || Native.IsHungAppWindow(fg) ? 0 : Native.GetWindowThreadProcessId(fg, out ignored);
            bool attached = other != 0 && other != me && Native.AttachThreadInput(me, other, true);
            try
            {
                Native.BringWindowToTop(target);
                Native.SetForegroundWindow(target);
            }
            finally { if (attached) Native.AttachThreadInput(me, other, false); }
            return WaitFront(target, 400);
        }

        static bool IsFront(IntPtr hwnd)
        {
            IntPtr fg = Native.GetForegroundWindow();
            return fg != IntPtr.Zero && (fg == hwnd || Native.GetAncestor(fg, 3) == Native.GetAncestor(hwnd, 3));
        }

        static bool WaitFront(IntPtr hwnd, int ms)
        {
            Stopwatch sw = Stopwatch.StartNew();
            while (true)
            {
                if (IsFront(hwnd)) return true;
                if (sw.ElapsedMilliseconds > ms) return false;
                Thread.Sleep(15);
            }
        }

        // The kind of file Windows takes an ending for, or "" when no app opens it. Opening such a file only brings up
        // the "pick an app" box, and Windows still says that it went well. 0x400 leaves that box out of the answer, 20 asks for the kind.
        public static string OpensWith(string ending)
        {
            if (!System.Text.RegularExpressions.Regex.IsMatch(ending, "^\\.[A-Za-z0-9-]{1,20}$")) throw new HelperError("bad_request", "\"ending\" is a file ending such as .ics.");
            uint length = 512;
            System.Text.StringBuilder to = new System.Text.StringBuilder((int)length);
            return Native.AssocQueryStringW(0x400, 20, ending, null, to, ref length) == 0 ? to.ToString() : "";
        }

        public static void Focus(int pid)
        {
            foreach (IntPtr h in AppWindows())
            {
                if (RealPid(h) != (uint)pid && Native.PidOf(h) != (uint)pid) continue;
                if (!BringToFront(h)) throw new HelperError("failed", "Windows did not let that app come to the front.");
                return;
            }
            throw new HelperError("not_found", "No open window belongs to process " + pid + ".");
        }

        // ---- Following one window

        // Asked about ten times a second, so with an id it looks at nothing but that window and the one in front.
        public static object WindowInfo(Params p)
        {
            HashSet<uint> excluded = p.Pids("excludePids");
            IntPtr h;
            if (p.Has("id")) h = p.Handle("id");
            else if (p.StrOr("app", "") == "camera") h = CameraWindow();
            else throw new HelperError("bad_request", "\"window\" needs an \"id\", or \"app\" set to camera.");
            Native.RECT r;
            if (h == IntPtr.Zero || !Native.IsWindowVisible(h) || !Native.GetWindowRect(h, out r)) return new Dictionary<string, object>();
            // The frame a person sees, without the invisible border used for resizing.
            Native.RECT frame;
            if (Native.DwmGetWindowAttribute(h, 9, out frame, Marshal.SizeOf(typeof(Native.RECT))) == 0 && frame.Width > 0 && frame.Height > 0) r = frame;
            return Wire.Obj("id", h.ToInt64(), "rect", new int[] { r.Left, r.Top, r.Width, r.Height }, "covered", IsCovered(h, excluded));
        }

        // The windows a person sees on the display they work on, front to back, and the room there is for them.
        public static object Seen(Params p)
        {
            HashSet<uint> excluded = p.Pids("excludePids");
            List<object> list = new List<object>();
            IntPtr front = FrontWindow(excluded);
            Native.MONITORINFO info = new Native.MONITORINFO();
            info.cbSize = Marshal.SizeOf(typeof(Native.MONITORINFO));
            IntPtr monitor = front == IntPtr.Zero ? IntPtr.Zero : Native.MonitorFromWindow(front, 2u);
            if (monitor == IntPtr.Zero || !Native.GetMonitorInfo(monitor, ref info)) return Wire.Obj("windows", list, "area", new int[0]);
            foreach (IntPtr h in AppWindows())
            {
                Native.RECT r, frame;
                if (Native.IsIconic(h) || Excluded(h, excluded) || Native.MonitorFromWindow(h, 2u) != monitor || !Native.GetWindowRect(h, out r)) continue;
                if (Native.DwmGetWindowAttribute(h, 9, out frame, Marshal.SizeOf(typeof(Native.RECT))) == 0 && frame.Width > 0 && frame.Height > 0) r = frame;
                uint pid = RealPid(h);
                list.Add(Wire.Obj("pid", (int)pid, "app", NameOf(pid, h), "rect", new int[] { r.Left, r.Top, r.Width, r.Height }));
            }
            Native.RECT a = info.rcWork;
            return Wire.Obj("windows", list, "area", new int[] { a.Left, a.Top, a.Width, a.Height });
        }

        // The longest text a person has open in a window of that app: a note, a document. Never a password box, and nothing comes to the front.
        public static object ReadText(Params p)
        {
            IntPtr h = IntPtr.Zero;
            if (p.Has("pid")) { uint want = (uint)p.Int("pid"); foreach (IntPtr w in AppWindows()) { if (RealPid(w) == want && !Native.IsIconic(w)) { h = w; break; } } }
            else h = FrontWindow(p.Pids("excludePids"));
            if (h == IntPtr.Zero) throw new HelperError("not_found", "That app has no window to read.");
            int most = Math.Max(200, Math.Min(60000, p.Has("max") ? p.Int("max") : 20000));
            string longest = "";
            try
            {
                // Step by step and with a limit: every later request waits for this one, and a long document or a busy app can take very long.
                Timed.Run(delegate
                {
                    Stopwatch sw = Stopwatch.StartNew();
                    Queue<AutomationElement> todo = new Queue<AutomationElement>();
                    todo.Enqueue(AutomationElement.FromHandle(h));
                    while (todo.Count > 0 && sw.ElapsedMilliseconds < 2500)
                    {
                        AutomationElementCollection children;
                        try { children = todo.Dequeue().FindAll(TreeScope.Children, Automation.ControlViewCondition); }
                        catch (Exception) { continue; }
                        foreach (AutomationElement el in children)
                        {
                            try
                            {
                                int kind = el.Current.ControlType.Id;
                                if (kind != ControlType.Document.Id && kind != ControlType.Edit.Id) { todo.Enqueue(el); continue; }
                                if (el.Current.IsPassword || Native.IsPasswordEdit(new IntPtr(el.Current.NativeWindowHandle))) continue;
                                string text = null;
                                object o;
                                try { if (el.TryGetCurrentPattern(TextPattern.Pattern, out o)) text = ((TextPattern)o).DocumentRange.GetText(most); } catch (Exception) { }
                                if (string.IsNullOrEmpty(text)) text = el.GetCurrentPropertyValue(ValuePattern.ValueProperty, true) as string;
                                if (text != null && text.Length > longest.Length) longest = text;
                            }
                            catch (Exception) { }
                        }
                    }
                }, 3500);
            }
            catch (Exception e) { Wire.Log("read_text: " + e.Message); }
            string best = longest.Replace("\uFFFC", "").Replace("\r\n", "\n").Replace('\r', '\n');
            uint pid = RealPid(h);
            return Wire.Obj("app", NameOf(pid, h), "window", Native.TitleOf(h), "text", best.Length > most ? best.Substring(0, most) : best);
        }

        static bool IsCovered(IntPtr h, HashSet<uint> excluded)
        {
            if (Native.IsIconic(h) || Native.IsCloaked(h)) return true;
            IntPtr fg = Native.GetForegroundWindow();
            if (fg == IntPtr.Zero || fg == h || Excluded(fg, excluded)) return false;
            return RealPid(fg) != RealPid(h);
        }

        static IntPtr CameraWindow()
        {
            string wanted = Environment.GetEnvironmentVariable("ASKU_CAMERA_TITLE");
            IntPtr byTitle = IntPtr.Zero;
            foreach (IntPtr h in TopLevel())
            {
                if (!Native.IsWindowVisible(h)) continue;
                string title = Native.TitleOf(h);
                if (title.Length == 0) continue;
                if (!string.IsNullOrEmpty(wanted)) { if (title == wanted) return h; continue; }
                // A store app that is asleep keeps a cloaked window: that is not an open camera.
                if (Native.IsCloaked(h)) continue;
                if (string.Equals(Path.GetFileName(PathOf(RealPid(h))), "WindowsCamera.exe", StringComparison.OrdinalIgnoreCase)) return h;
                if (byTitle == IntPtr.Zero && title == "Camera" && Native.ClassOf(h) == "ApplicationFrameWindow") byTitle = h;
            }
            return byTitle;
        }

        // Asks the window to close, as its X does.
        public static void Close(IntPtr h)
        {
            if (h != IntPtr.Zero && Native.IsWindow(h)) Native.PostMessage(h, 0x0010, IntPtr.Zero, IntPtr.Zero);
        }

        // ---- Closing an app

        // Windows itself, and what it needs to show the desktop. These are never asked to close.
        static readonly string[] keptOpen =
        {
            "explorer", "dwm", "csrss", "winlogon", "wininit", "services", "lsass", "smss", "svchost", "fontdrvhost", "sihost",
            "taskhostw", "ctfmon", "runtimebroker", "applicationframehost", "shellexperiencehost", "startmenuexperiencehost",
            "searchhost", "searchapp", "searchui", "textinputhost", "lockapp", "logonui", "systemsettingsbroker", "dllhost",
            "conhost", "securityhealthsystray", "widgets", "asku-helper"
        };

        // Asks every window of that app to close, as its X does, so unsaved work still gets its own question.
        // Nothing is ever ended by force.
        public static object Quit(string wanted, uint own)
        {
            string name = wanted.Trim();
            if (name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) name = name.Substring(0, name.Length - 4);
            string query = Plain(name);
            if (query.Length == 0 || name.Length > 200) throw new HelperError("bad_request", "\"name\" must be the name of an app.");

            uint me = (uint)Process.GetCurrentProcess().Id;
            List<IntPtr> windows = new List<IntPtr>();
            List<string> labels = new List<string>();
            List<int> scores = new List<int>();
            string best = null;
            int top = 0;
            foreach (IntPtr h in AppWindows())
            {
                uint pid = RealPid(h), outer = Native.PidOf(h);
                // Never Asku himself, whichever of his windows it is.
                if (pid == me || outer == me || (own != 0 && (pid == own || outer == own))) continue;
                string exe = "";
                try { exe = Path.GetFileNameWithoutExtension(PathOf(pid)); }
                catch (ArgumentException) { }
                if (exe == null) exe = "";
                if (Array.IndexOf(keptOpen, exe.ToLowerInvariant()) >= 0) continue;
                string label = NameOf(pid, h);
                if (label == null) label = "";
                if (Plain(label).IndexOf("asku pilot", StringComparison.Ordinal) >= 0) continue;
                int score = Math.Max(Score(query, label), Score(query, exe));
                if (score < 50) continue;
                windows.Add(h);
                labels.Add(label.Length > 0 ? label : exe);
                scores.Add(score);
                if (score > top) { top = score; best = label.Length > 0 ? label : exe; }
            }
            if (best == null) throw new HelperError("not_found", name + " is not open.");

            // Only the app that fits best, and every window it has.
            int asked = 0;
            for (int i = 0; i < windows.Count; i++)
            {
                if (scores[i] != top || !string.Equals(labels[i], best, StringComparison.OrdinalIgnoreCase)) continue;
                if (Native.IsWindow(windows[i]) && Native.PostMessage(windows[i], 0x0010, IntPtr.Zero, IntPtr.Zero)) asked++;
            }
            if (asked == 0) throw new HelperError("failed", best + " did not take the request to close.");
            return Wire.Obj("app", best, "asked", asked);
        }

        // ---- Administrator windows

        // The process's integrity level, -1 when Windows refuses to say, -2 when unknown.
        static int Integrity(uint pid)
        {
            IntPtr process = Native.OpenProcess(0x1000, false, pid);
            if (process == IntPtr.Zero) return Marshal.GetLastWin32Error() == 5 ? -1 : -2;
            IntPtr token = IntPtr.Zero, buffer = IntPtr.Zero;
            try
            {
                if (!Native.OpenProcessToken(process, 8, out token)) return Marshal.GetLastWin32Error() == 5 ? -1 : -2;
                int size;
                Native.GetTokenInformation(token, 25, IntPtr.Zero, 0, out size);
                if (size <= 0) return -2;
                buffer = Marshal.AllocHGlobal(size);
                if (!Native.GetTokenInformation(token, 25, buffer, size, out size)) return -2;
                IntPtr sid = Marshal.ReadIntPtr(buffer);
                byte count = Marshal.ReadByte(Native.GetSidSubAuthorityCount(sid));
                return Marshal.ReadInt32(Native.GetSidSubAuthority(sid, (uint)(count - 1)));
            }
            finally
            {
                if (buffer != IntPtr.Zero) Marshal.FreeHGlobal(buffer);
                if (token != IntPtr.Zero) Native.CloseHandle(token);
                Native.CloseHandle(process);
            }
        }

        // Windows silently drops input sent to a window with higher rights, so say so instead.
        public static void RequireAccess(IntPtr hwnd)
        {
            if (hwnd == IntPtr.Zero) return;
            int level = Integrity(Native.PidOf(hwnd));
            bool higher = level == -1 ? ownIntegrity < 0x3000 : level > ownIntegrity;
            if (higher && ownIntegrity >= 0)
                throw new HelperError("permission", "That window runs as administrator, so Windows does not let Asku control it.");
        }

        // ---- Opening

        class Candidate { public string Name; public string Lnk; public string AppId; public string Exe; }

        static volatile List<Candidate> storeApps;
        static DateTime storeAppsAt;

        public static string Open(string wanted)
        {
            string name = wanted.Trim();
            if (name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) name = name.Substring(0, name.Length - 4);
            string query = Plain(name);
            if (query.Length == 0 || name.Length > 200) throw new HelperError("bad_request", "\"name\" must be the name of an app.");

            // Already open under that very name.
            foreach (IntPtr h in AppWindows())
            {
                uint pid = RealPid(h);
                string shown = NameOf(pid, h);
                if (Score(query, shown) < 95 && Score(query, Path.GetFileNameWithoutExtension(PathOf(pid))) < 95) continue;
                BringToFront(h);
                return shown;
            }

            List<Candidate> menu = StartMenu();
            Candidate pick = Best(query, menu, 95);
            if (pick == null) pick = Best(query, StoreApps(), 95);
            if (pick == null) pick = OnPath(name);
            if (pick == null) pick = Best(query, menu, 50);
            if (pick == null) pick = Best(query, StoreApps(), 50);
            if (pick == null) throw new HelperError("not_found", "No app called \"" + name + "\" was found.");

            IntPtr running = RunningWindow(pick);
            if (running != IntPtr.Zero)
            {
                BringToFront(running);
                return pick.Name;
            }
            Launch(pick);
            return pick.Name;
        }

        static void Launch(Candidate pick)
        {
            HashSet<IntPtr> before = new HashSet<IntPtr>(AppWindows());
            IntPtr frontBefore = Native.GetForegroundWindow();
            // Only paths and ids that Windows gave us are started, never the requested text.
            ProcessStartInfo info;
            if (pick.AppId != null)
            {
                if (pick.AppId.IndexOf('"') >= 0) throw new HelperError("failed", "That app has an unusable id.");
                string explorer = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "explorer.exe");
                info = new ProcessStartInfo(explorer, "\"shell:AppsFolder\\" + pick.AppId + "\"");
            }
            else info = new ProcessStartInfo(pick.Lnk != null ? pick.Lnk : pick.Exe);
            // Also keeps the new program from inheriting our protocol pipes.
            info.UseShellExecute = true;
            Hands.Nudge();
            Start(info);

            // Give it a moment to show a window, so that the next snapshot sees the app.
            Stopwatch sw = Stopwatch.StartNew();
            while (sw.ElapsedMilliseconds < 4000 && !Program.Exiting)
            {
                Thread.Sleep(80);
                foreach (IntPtr h in AppWindows())
                {
                    if (before.Contains(h)) continue;
                    BringToFront(h);
                    return;
                }
                // Apps that allow one copy only bring their old window forward.
                IntPtr fg = Native.GetForegroundWindow();
                if (fg != IntPtr.Zero && fg != frontBefore && before.Contains(fg)) return;
            }
        }

        static void Start(ProcessStartInfo info)
        {
            try
            {
                // Windows may first ask about an app that wants administrator rights, and waits for the answer as long as it takes.
                if (!Timed.Run(delegate { using (Process p = Process.Start(info)) { } }, 12000, ApartmentState.STA))
                    throw new HelperError("permission", "Windows is still waiting for an answer about that app.");
            }
            catch (Win32Exception e)
            {
                if (e.NativeErrorCode == 1223) throw new HelperError("permission", "The person said no to the Windows prompt.");
                if (e.NativeErrorCode == 2 || e.NativeErrorCode == 3 || e.NativeErrorCode == 1155) throw new HelperError("not_found", e.Message);
                throw;
            }
        }

        // Lower case words, without punctuation, so "Notepad++" stays apart from "Notepad".
        static string Plain(string s)
        {
            StringBuilder sb = new StringBuilder();
            foreach (char c in s.ToLowerInvariant())
            {
                bool drop = c != '+' && c != '#' && (char.IsPunctuation(c) || char.IsSymbol(c) || char.IsWhiteSpace(c) || char.IsControl(c));
                if (!drop) sb.Append(c);
                else if (sb.Length > 0 && sb[sb.Length - 1] != ' ') sb.Append(' ');
            }
            return sb.ToString().Trim();
        }

        static int Score(string query, string candidate)
        {
            string c = Plain(candidate);
            if (c.Length == 0) return 0;
            if (c == query) return 100;
            if (c.Replace(" ", "") == query.Replace(" ", "")) return 95;
            string[] words = c.Split(' ');
            string[] unwanted = { "uninstall", "help", "readme", "documentation", "manual", "website", "release" };
            foreach (string u in unwanted)
                if (Array.IndexOf(words, u) >= 0 && query.IndexOf(u, StringComparison.Ordinal) < 0) return 0;
            foreach (string q in query.Split(' '))
                if (Array.IndexOf(words, q) < 0) return 0;
            int extra = words.Length - query.Split(' ').Length;
            return Math.Max(50, (c.StartsWith(query, StringComparison.Ordinal) ? 85 : 80) - 5 * extra);
        }

        static Candidate Best(string query, List<Candidate> list, int least)
        {
            Candidate best = null;
            int top = least - 1;
            foreach (Candidate c in list)
            {
                int s = Score(query, c.Name);
                if (s > top || (s == top && best != null && c.Name.Length < best.Name.Length)) { best = c; top = s; }
            }
            return best;
        }

        static List<Candidate> StartMenu()
        {
            List<Candidate> list = new List<Candidate>();
            AddShortcuts(Environment.GetFolderPath(Environment.SpecialFolder.Programs), list, 0);
            AddShortcuts(Environment.GetFolderPath(Environment.SpecialFolder.CommonPrograms), list, 0);
            return list;
        }

        // Walks by hand because one folder we may not read would end a recursive GetFiles.
        static void AddShortcuts(string folder, List<Candidate> list, int depth)
        {
            if (string.IsNullOrEmpty(folder) || depth > 6) return;
            try
            {
                foreach (string f in Directory.GetFiles(folder, "*.lnk"))
                {
                    Candidate c = new Candidate();
                    c.Name = Path.GetFileNameWithoutExtension(f);
                    c.Lnk = f;
                    list.Add(c);
                }
                foreach (string d in Directory.GetDirectories(folder)) AddShortcuts(d, list, depth + 1);
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }

        static object Com(object target, string member, BindingFlags how, params object[] args)
        {
            return target.GetType().InvokeMember(member, how, null, target, args, CultureInfo.InvariantCulture);
        }

        static List<Candidate> StoreApps()
        {
            if (storeApps != null && DateTime.UtcNow - storeAppsAt < TimeSpan.FromMinutes(5)) return storeApps;
            List<Candidate> list = new List<Candidate>();
            bool done = false;
            try
            {
                // Shell objects want a single-threaded apartment.
                done = Timed.Run(delegate
                {
                    object shell = Activator.CreateInstance(Type.GetTypeFromProgID("Shell.Application"));
                    object folder = Com(shell, "NameSpace", BindingFlags.InvokeMethod, "shell:AppsFolder");
                    if (folder == null) return;
                    object items = Com(folder, "Items", BindingFlags.InvokeMethod);
                    int count = Convert.ToInt32(Com(items, "Count", BindingFlags.GetProperty), CultureInfo.InvariantCulture);
                    for (int i = 0; i < count; i++)
                    {
                        object item = Com(items, "Item", BindingFlags.InvokeMethod, i);
                        if (item == null) continue;
                        Candidate c = new Candidate();
                        c.Name = Com(item, "Name", BindingFlags.GetProperty) as string;
                        c.AppId = Com(item, "Path", BindingFlags.GetProperty) as string;
                        // Start menu web links are listed too; those are not apps.
                        if (string.IsNullOrEmpty(c.Name) || string.IsNullOrEmpty(c.AppId) || c.AppId.IndexOf("://", StringComparison.Ordinal) >= 0) continue;
                        list.Add(c);
                    }
                    // Kept from here, so that a slow first reading, right after Windows has started, is there for the next request.
                    storeAppsAt = DateTime.UtcNow;
                    storeApps = list;
                }, 6000, ApartmentState.STA);
            }
            catch (Exception e) { Wire.Log("apps folder: " + e.Message); }
            // A thread that ran out of time may still be adding to its list.
            return done ? list : new List<Candidate>();
        }

        // Read once at the start, so that the first "open" does not wait for it.
        public static void WarmUp()
        {
            Thread t = new Thread(delegate() { StoreApps(); });
            t.IsBackground = true;
            t.Start();
        }

        static Candidate OnPath(string name)
        {
            if (name.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 || name.StartsWith(".", StringComparison.Ordinal)) return null;
            string all = Environment.GetEnvironmentVariable("PATH");
            foreach (string part in (all == null ? "" : all).Split(';'))
            {
                string folder = part.Trim().Trim('"');
                if (folder.Length < 3 || folder[1] != ':' && !folder.StartsWith("\\\\", StringComparison.Ordinal)) continue;
                try
                {
                    string exe = Path.Combine(folder, name + ".exe");
                    if (!File.Exists(exe) || !IsWindowed(exe)) continue;
                    Candidate c = new Candidate();
                    c.Exe = exe;
                    string described = FileVersionInfo.GetVersionInfo(exe).FileDescription;
                    c.Name = string.IsNullOrEmpty(described) ? name : described.Trim();
                    return c;
                }
                catch (Exception) { }
            }
            return null;
        }

        // Command line tools (logoff, shutdown) are not apps, and starting one could do harm.
        static bool IsWindowed(string exe)
        {
            using (FileStream f = new FileStream(exe, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            using (BinaryReader r = new BinaryReader(f))
            {
                if (f.Length < 512 || r.ReadUInt16() != 0x5A4D) return false;
                f.Position = 0x3C;
                int header = r.ReadInt32();
                f.Position = header;
                if (r.ReadUInt32() != 0x4550) return false;
                f.Position = header + 92;
                return r.ReadUInt16() == 2;
            }
        }

        static IntPtr RunningWindow(Candidate pick)
        {
            string exe = pick.Exe;
            if (pick.Lnk != null)
            {
                string target = null, arguments = null;
                try
                {
                    Timed.Run(delegate
                    {
                        object shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
                        object link = Com(shell, "CreateShortcut", BindingFlags.InvokeMethod, pick.Lnk);
                        arguments = Com(link, "Arguments", BindingFlags.GetProperty) as string;
                        target = Com(link, "TargetPath", BindingFlags.GetProperty) as string;
                    }, 2000, ApartmentState.STA);
                }
                catch (Exception e) { Wire.Log("shortcut: " + e.Message); }
                // With arguments the same program can be a different app (web apps, consoles).
                if (string.IsNullOrEmpty(arguments)) exe = target;
            }
            if (string.IsNullOrEmpty(exe)) return IntPtr.Zero;
            foreach (IntPtr h in AppWindows())
                if (string.Equals(PathOf(RealPid(h)), exe, StringComparison.OrdinalIgnoreCase)) return h;
            return IntPtr.Zero;
        }

        public static void OpenUrl(string url)
        {
            Uri uri;
            if (!Uri.TryCreate(url.Trim(), UriKind.Absolute, out uri) ||
                (uri.Scheme != "http" && uri.Scheme != "https" && uri.Scheme != "mailto"))
                throw new HelperError("bad_request", "Only http, https and mailto links can be opened.");
            ProcessStartInfo info = new ProcessStartInfo(uri.AbsoluteUri);
            info.UseShellExecute = true;
            Hands.Nudge();
            Start(info);
        }
    }

    // ------------------------------------------------------------------ Looking

    class Found
    {
        public AutomationElement El;
        public IntPtr Root;
        public int TypeId;
        public string Role;
        public string Name;
        public string Value;
        public Native.RECT Rect;
        public bool Focused;
        public bool Enabled;
    }

    /// Moves the window in front: away, bigger, or onto one half.
    static class Arrange
    {
        static readonly Dictionary<IntPtr, Native.RECT> before = new Dictionary<IntPtr, Native.RECT>();
        static IntPtr last = IntPtr.Zero;

        public static void Window(Params p)
        {
            string how = p.StrOr("how", "");
            HashSet<uint> excluded = p.Pids("excludePids");
            if (how == "restore" && last != IntPtr.Zero && Native.IsWindow(last) && Native.IsIconic(last)) { Apps.BringToFront(last); last = IntPtr.Zero; return; }
            IntPtr w = Apps.FrontWindow(excluded);
            // With the desktop or the taskbar in front there is nothing to move. Moving those would spoil the whole screen.
            if (w == IntPtr.Zero || Apps.IsShell(w)) throw new HelperError("not_found", "There is no window in front.");
            Apps.RequireAccess(w);
            Forget();
            if (how == "minimize") { last = w; Native.ShowWindowAsync(w, 6); return; }
            if (how == "maximize" || how == "full") { Native.ShowWindowAsync(w, 3); return; }
            if (how == "leave" || (how == "restore" && Native.IsZoomed(w))) { Native.ShowWindowAsync(w, 9); return; }
            if (Native.IsZoomed(w)) { Native.ShowWindowAsync(w, 9); for (int i = 0; i < 30 && Native.IsZoomed(w); i++) Thread.Sleep(20); Thread.Sleep(120); }
            Native.RECT now, seen; Native.MONITORINFO info = new Native.MONITORINFO();
            info.cbSize = Marshal.SizeOf(typeof(Native.MONITORINFO));
            if (!Native.GetWindowRect(w, out now) || !Native.GetMonitorInfo(Native.MonitorFromWindow(w, 2u), ref info)) throw new HelperError("failed", "The window could not be read.");
            // A window has an invisible edge around it. What is seen should touch the edge of the screen.
            if (Native.DwmGetWindowAttribute(w, 9, out seen, Marshal.SizeOf(typeof(Native.RECT))) != 0 || seen.Empty) seen = now;
            Native.RECT a = info.rcWork, to; int x = a.Left, y = a.Top, wide = a.Width, high = a.Height;
            if (how == "left" || how == "right") { wide /= 2; if (how == "right") x += a.Width - wide; }
            else if (how == "top" || how == "bottom") { high /= 2; if (how == "bottom") y += a.Height - high; }
            else if (how == "center") { x += (a.Width - seen.Width) / 2; y += (a.Height - seen.Height) / 2; wide = seen.Width; high = seen.Height; }
            else if (how == "smaller") { wide = Math.Max(420, seen.Width * 3 / 4); high = Math.Max(300, seen.Height * 3 / 4); x = seen.Left + (seen.Width - wide) / 2; y = seen.Top + (seen.Height - high) / 2; }
            else if (how == "restore")
            {
                // Nothing is known of an earlier size: a good size in the middle, as on a Mac.
                if (!before.TryGetValue(w, out to)) { Put(w, a.Left + a.Width * 14 / 100, a.Top + a.Height / 10, a.Width * 72 / 100, a.Height * 80 / 100); return; }
                before.Remove(w); Put(w, to.Left, to.Top, to.Width, to.Height); return;
            }
            else throw new HelperError("bad_request", "Unknown place for a window.");
            if (!before.ContainsKey(w)) before[w] = now;
            Put(w, x - (seen.Left - now.Left), y - (seen.Top - now.Top), wide + (now.Width - seen.Width), high + (now.Height - seen.Height));
        }
        // Windows hands the number of a closed window to a new one, which must not get the old one's place.
        static void Forget()
        {
            List<IntPtr> gone = new List<IntPtr>();
            foreach (IntPtr h in before.Keys) if (!Native.IsWindow(h)) gone.Add(h);
            foreach (IntPtr h in gone) before.Remove(h);
        }

        static void Put(IntPtr w, int x, int y, int wide, int high)
        {
            // 0x14: keeps its place among the other windows and does not take the keyboard.
            // This waits for the app, which may be frozen.
            bool moved = false;
            if (!Timed.Run(delegate { moved = Native.SetWindowPos(w, IntPtr.Zero, x, y, wide, high, 0x0014); }, 3000)) throw new HelperError("failed", "The app is not responding.");
            if (!moved) throw new HelperError("failed", "This window cannot be moved.");
        }
    }

    static class Eyes
    {
        const int ScanLimitMs = 640;
        const int WalkAfterMs = 250;
        // An app that has never been asked before needs a moment to start answering. An empty list costs far more time than waiting.
        const int FirstLookMs = 2500;

        // Loads Windows' accessibility system before the first task needs it.
        // How many of these lie on the page itself. A browser's own buttons and tabs alone are already a dozen.
        static int InPage(IntPtr window, List<Found> list)
        {
            Native.RECT page = new Native.RECT();
            Native.EnumChildWindows(window, delegate(IntPtr c, IntPtr l)
            {
                Native.RECT r;
                if (Native.IsWindowVisible(c) && Native.ClassOf(c) == "Chrome_RenderWidgetHostHWND" && Native.GetWindowRect(c, out r) &&
                    (long)r.Width * r.Height > (long)page.Width * page.Height) page = r;
                return true;
            }, IntPtr.Zero);
            if (page.Empty) return list.Count;
            int count = 0;
            foreach (Found f in list)
            {
                int x = f.Rect.Left + f.Rect.Width / 2, y = f.Rect.Top + f.Rect.Height / 2;
                if (x >= page.Left && x < page.Right && y >= page.Top && y < page.Bottom) count++;
            }
            return count;
        }

        public static void WarmUp()
        {
            Thread t = new Thread(delegate()
            {
                try { using (NewCache().Activate()) AutomationElement.RootElement.FindAll(TreeScope.Children, Automation.ControlViewCondition); }
                catch (Exception e) { Wire.Log("warm up: " + e.Message); }
            });
            t.IsBackground = true;
            t.SetApartmentState(ApartmentState.MTA);
            t.Start();
        }

        // An id is forgotten once this many newer ones have been given out.
        const int Remembered = 800;

        // Only the request thread touches these two.
        static readonly Dictionary<int, Found> known = new Dictionary<int, Found>();
        static int lastId, oldestId = 1;

        static readonly ControlType[] wanted =
        {
            ControlType.Button, ControlType.SplitButton, ControlType.Hyperlink, ControlType.Edit, ControlType.Document,
            ControlType.CheckBox, ControlType.RadioButton, ControlType.ComboBox, ControlType.Slider, ControlType.Spinner,
            ControlType.MenuItem, ControlType.Menu, ControlType.TabItem, ControlType.ListItem, ControlType.TreeItem,
            ControlType.DataItem, ControlType.HeaderItem, ControlType.Text, ControlType.Image, ControlType.Custom
        };

        public static Found Lookup(int id)
        {
            Found f;
            if (!known.TryGetValue(id, out f) || !Native.IsWindow(f.Root) || !Native.IsWindowVisible(f.Root))
                throw new HelperError("stale", "Element " + id + " is too old or its window is gone.");
            return f;
        }

        // ---- Snapshot

        static readonly HashSet<IntPtr> awake = new HashSet<IntPtr>();

        public static object Snapshot(Params p)
        {
            List<string> hidden = p.Words("hideApps");
            int maxEdge = p.IntOr("maxEdge", 1280);
            double quality = p.NumOr("quality", 0.7);
            int limit = Math.Min(Remembered, p.IntOr("limit", 200));
            bool wantImage = p.BoolOr("image", true), wantElements = p.BoolOr("elements", true);
            HashSet<uint> excluded = p.Pids("excludePids");
            if (quality < 0 || quality > 1) throw new HelperError("bad_request", "\"quality\" must be from 0 to 1.");
            if (limit < 1 || maxEdge < 16) throw new HelperError("bad_request", "\"limit\" or \"maxEdge\" is too small.");

            IntPtr window = Apps.FrontWindow(excluded);
            uint pid = window == IntPtr.Zero ? 0 : Apps.RealPid(window);
            Native.RECT display = DisplayOf(window);

            Dictionary<string, object> image = null;
            long imageMs = 0;
            Exception imageError = null;
            Thread camera = null;
            if (wantImage)
            {
                // Taken beside the element scan, so the two describe the same moment.
                camera = new Thread(delegate()
                {
                    Stopwatch sw = Stopwatch.StartNew();
                    try { image = Capture(display, maxEdge, quality, hidden); }
                    catch (Exception e) { imageError = e; }
                    imageMs = sw.ElapsedMilliseconds;
                });
                camera.IsBackground = true;
                camera.Start();
            }

            List<object> elements = new List<object>();
            Stopwatch scan = Stopwatch.StartNew();
            if (wantElements && window != IntPtr.Zero)
            {
                IEnumerable<Found> found = new Scan(Apps.WithPopups(window), display).Collect(limit);
                // Chrome and apps built on it only start listing a page when first asked, and need a moment for it.
                if (awake.Count > 64) awake.RemoveWhere(delegate(IntPtr h) { return h != window && !Native.IsWindow(h); });
                if (awake.Add(window) && Native.ClassOf(window).StartsWith("Chrome_WidgetWin", StringComparison.Ordinal))
                {
                    List<Found> list = new List<Found>(found);
                    while ((list.Count < 12 || InPage(window, list) < 4) && scan.ElapsedMilliseconds < 2500)
                    {
                        Thread.Sleep(250);
                        List<Found> more = new List<Found>(new Scan(Apps.WithPopups(window), display).Collect(limit));
                        bool settled = more.Count > 6 && more.Count == list.Count && InPage(window, more) > 0;
                        list = more;
                        if (settled) break;
                    }
                    found = list;
                }
                foreach (Found f in found)
                {
                    int id = ++lastId;
                    known[id] = f;
                    elements.Add(Wire.Obj("id", id, "role", f.Role, "name", f.Name, "value", f.Value,
                        "rect", Box(f.Rect), "focused", f.Focused, "enabled", f.Enabled));
                }
            }
            long elementsMs = scan.ElapsedMilliseconds;
            while (oldestId <= lastId - Remembered) known.Remove(oldestId++);

            if (camera != null && !camera.Join(5000)) throw new HelperError("failed", "The screen picture took too long.");
            if (imageError != null) throw new HelperError("failed", "The screen cannot be captured right now: " + imageError.Message);

            return Wire.Obj("app", pid == 0 ? "" : Apps.NameOf(pid, window), "pid", (int)pid,
                "window", window == IntPtr.Zero ? "" : Native.TitleOf(window), "display", Box(display),
                "image", image, "elements", elements, "ms", Wire.Obj("image", imageMs, "elements", elementsMs));
        }

        // A dialog of this one app that waits for an answer: the usual dialog class, or a window that has switched off its owner.
        public static object Prompt(string name)
        {
            Dictionary<string, object> none = new Dictionary<string, object>();
            if (name.Length == 0) return none;
            foreach (IntPtr h in Apps.TopLevel())
            {
                if (!Native.IsWindowVisible(h) || Native.IsCloaked(h) || !Native.IsWindowEnabled(h)) continue;
                IntPtr owner = Native.GetWindow(h, 4);
                if (Native.ClassOf(h) != "#32770" && (owner == IntPtr.Zero || !Native.IsWindowVisible(owner) || Native.IsWindowEnabled(owner))) continue;
                uint pid = Apps.RealPid(h);
                string app = Apps.NameOf(pid, h);
                if (app.IndexOf(name, StringComparison.OrdinalIgnoreCase) < 0) continue;
                List<IntPtr> roots = new List<IntPtr>();
                roots.Add(h);
                List<object> elements = new List<object>();
                foreach (Found f in new Scan(roots, DisplayOf(h)).Collect(60))
                {
                    int id = ++lastId;
                    known[id] = f;
                    elements.Add(Wire.Obj("id", id, "role", f.Role, "name", f.Name, "value", f.Value,
                        "rect", Box(f.Rect), "focused", f.Focused, "enabled", f.Enabled));
                }
                while (oldestId <= lastId - Remembered) known.Remove(oldestId++);
                return Wire.Obj("app", app, "pid", (int)pid, "window", Native.TitleOf(h), "elements", elements);
            }
            return none;
        }

        static int[] Box(Native.RECT r) { return new int[] { r.Left, r.Top, r.Width, r.Height }; }

        static Native.RECT DisplayOf(IntPtr window)
        {
            Native.MONITORINFO info = new Native.MONITORINFO();
            info.cbSize = Marshal.SizeOf(typeof(Native.MONITORINFO));
            // 2 = nearest display, 1 = main display.
            IntPtr monitor = Native.MonitorFromWindow(window, window == IntPtr.Zero ? 1u : 2u);
            if (!Native.GetMonitorInfo(monitor, ref info)) throw new HelperError("failed", "No display was found.");
            return info.rcMonitor;
        }

        /// Paints over the windows of apps that must never be in a picture, such as password managers.
        public static void Cover(Bitmap shot, Native.RECT r, List<string> hidden)
        {
            if (hidden.Count == 0) return;
            using (Graphics g = Graphics.FromImage(shot))
                foreach (IntPtr h in Apps.TopLevel())
                {
                    if (!Native.IsWindowVisible(h) || Native.IsIconic(h) || Native.IsCloaked(h)) continue;
                    string name = Apps.NameOf(Apps.RealPid(h), h).ToLowerInvariant();
                    Native.RECT w;
                    if (!hidden.Exists(delegate(string n) { return name.Contains(n); }) || !Native.GetWindowRect(h, out w)) continue;
                    g.FillRectangle(Brushes.Black, w.Left - r.Left, w.Top - r.Top, w.Width, w.Height);
                }
        }

        static Dictionary<string, object> Capture(Native.RECT r, int maxEdge, double quality, List<string> hidden)
        {
            using (Bitmap shot = new Bitmap(r.Width, r.Height, PixelFormat.Format32bppRgb))
            {
                using (Graphics g = Graphics.FromImage(shot))
                    g.CopyFromScreen(r.Left, r.Top, 0, 0, new Size(r.Width, r.Height), CopyPixelOperation.SourceCopy);
                Cover(shot, r, hidden);
                double scale = Math.Min(1.0, (double)maxEdge / Math.Max(r.Width, r.Height));
                if (scale >= 1.0) return Jpeg(shot, quality);
                int w = Math.Max(1, (int)Math.Round(r.Width * scale)), h = Math.Max(1, (int)Math.Round(r.Height * scale));
                using (Bitmap small = new Bitmap(w, h, PixelFormat.Format24bppRgb))
                {
                    using (Graphics g = Graphics.FromImage(small))
                    {
                        g.CompositingMode = CompositingMode.SourceCopy;
                        g.InterpolationMode = InterpolationMode.HighQualityBilinear;
                        g.PixelOffsetMode = PixelOffsetMode.Half;
                        g.DrawImage(shot, new Rectangle(0, 0, w, h), 0, 0, r.Width, r.Height, GraphicsUnit.Pixel);
                    }
                    return Jpeg(small, quality);
                }
            }
        }

        public static Dictionary<string, object> Jpeg(Bitmap picture, double quality)
        {
            ImageCodecInfo codec = null;
            foreach (ImageCodecInfo c in ImageCodecInfo.GetImageEncoders())
                if (c.FormatID == ImageFormat.Jpeg.Guid) codec = c;
            if (codec == null) throw new InvalidOperationException("No JPEG encoder.");
            using (EncoderParameters options = new EncoderParameters(1))
            using (MemoryStream stream = new MemoryStream())
            {
                options.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, (long)Math.Round(quality * 100));
                picture.Save(stream, codec, options);
                return Wire.Obj("jpeg", Convert.ToBase64String(stream.ToArray()), "w", picture.Width, "h", picture.Height);
            }
        }

        // ---- Reading one element

        // Everything one element needs, fetched in the same trip as the search itself.
        static CacheRequest NewCache()
        {
            CacheRequest c = new CacheRequest();
            c.TreeScope = TreeScope.Element;
            c.Add(AutomationElement.ControlTypeProperty);
            c.Add(AutomationElement.NameProperty);
            c.Add(AutomationElement.HelpTextProperty);
            c.Add(AutomationElement.ClassNameProperty);
            c.Add(AutomationElement.BoundingRectangleProperty);
            c.Add(AutomationElement.IsPasswordProperty);
            c.Add(AutomationElement.IsOffscreenProperty);
            c.Add(AutomationElement.IsEnabledProperty);
            c.Add(AutomationElement.HasKeyboardFocusProperty);
            c.Add(AutomationElement.NativeWindowHandleProperty);
            c.Add(AutomationElement.IsInvokePatternAvailableProperty);
            c.Add(AutomationElement.IsGridItemPatternAvailableProperty);
            c.Add(AutomationElement.IsTextPatternAvailableProperty);
            c.Add(ValuePattern.ValueProperty);
            c.Add(ValuePattern.IsReadOnlyProperty);
            c.Add(RangeValuePattern.ValueProperty);
            c.Add(TogglePattern.ToggleStateProperty);
            c.Add(SelectionItemPattern.IsSelectedProperty);
            return c;
        }

        // Null when the provider does not support the property.
        static object Cached(AutomationElement el, AutomationProperty property)
        {
            object v = el.GetCachedPropertyValue(property, true);
            return v == AutomationElement.NotSupported ? null : v;
        }

        static bool Yes(AutomationElement el, AutomationProperty property)
        {
            object v = Cached(el, property);
            return v is bool && (bool)v;
        }

        static bool IsSecure(AutomationElement el)
        {
            return el.Cached.IsPassword || Native.IsPasswordEdit(new IntPtr(el.Cached.NativeWindowHandle));
        }

        // Null for containers and other things nobody would name or press.
        static string RoleOf(AutomationElement el)
        {
            ControlType t = el.Cached.ControlType;
            if (IsSecure(el)) return "password";
            if (t == ControlType.Button || t == ControlType.SplitButton) return "button";
            if (t == ControlType.Hyperlink) return "link";
            if (t == ControlType.Edit) return IsMultiline(el) ? "textarea" : "textfield";
            if (t == ControlType.Document)
            {
                // A web page is a document too, but one nobody types into.
                string c = el.Cached.ClassName;
                object readOnly = Cached(el, ValuePattern.IsReadOnlyProperty);
                bool editable = readOnly is bool && !(bool)readOnly;
                if (editable || (c != null && (c.IndexOf("edit", StringComparison.OrdinalIgnoreCase) >= 0 || c == "_WwG"))) return "textarea";
                return null;
            }
            if (t == ControlType.CheckBox) return "checkbox";
            if (t == ControlType.RadioButton) return "radio";
            if (t == ControlType.ComboBox) return "popup";
            if (t == ControlType.Slider || t == ControlType.Spinner) return "slider";
            if (t == ControlType.MenuItem) return "menuitem";
            if (t == ControlType.Menu) return "menu";
            if (t == ControlType.TabItem) return "tab";
            if (t == ControlType.ListItem || t == ControlType.TreeItem) return "row";
            if (t == ControlType.DataItem) return Yes(el, AutomationElement.IsGridItemPatternAvailableProperty) ? "cell" : "row";
            if (t == ControlType.HeaderItem) return "cell";
            if (t == ControlType.Text) return "text";
            if (t == ControlType.Image) return "image";
            if (t == ControlType.Custom && Yes(el, AutomationElement.IsGridItemPatternAvailableProperty)) return "cell";
            if (Yes(el, AutomationElement.IsInvokePatternAvailableProperty)) return t == ControlType.Group || t == ControlType.Pane ? "button" : "other";
            if (t == ControlType.Custom || t == ControlType.Spinner) return "other";
            return null;
        }

        static bool IsMultiline(AutomationElement el)
        {
            IntPtr h = new IntPtr(el.Cached.NativeWindowHandle);
            return h != IntPtr.Zero && Native.ClassOf(h).IndexOf("edit", StringComparison.OrdinalIgnoreCase) >= 0 && (Native.Style(h) & 4) != 0;
        }

        static string ValueOf(AutomationElement el, string role)
        {
            if (role == "password") return "";
            if (role == "slider")
            {
                object n = Cached(el, RangeValuePattern.ValueProperty);
                if (n is double) return ((double)n).ToString("0.##", CultureInfo.InvariantCulture);
            }
            if (role == "checkbox" || role == "button" || role == "menuitem")
            {
                object s = Cached(el, TogglePattern.ToggleStateProperty);
                if (s is ToggleState)
                {
                    ToggleState state = (ToggleState)s;
                    return state == ToggleState.On ? "on" : state == ToggleState.Off ? "off" : "mixed";
                }
                return "";
            }
            if (role == "radio" || role == "tab") return Yes(el, SelectionItemPattern.IsSelectedProperty) ? "on" : "off";
            if (role == "text" || role == "image" || role == "menu" || role == "link") return "";
            string text = Cached(el, ValuePattern.ValueProperty) as string;
            if (string.IsNullOrEmpty(text) && (role == "textarea" || role == "textfield") && Yes(el, AutomationElement.IsTextPatternAvailableProperty))
            {
                // Rich editors have no value, only a text range. One extra trip, only for fields.
                try
                {
                    object o;
                    if (el.TryGetCurrentPattern(TextPattern.Pattern, out o)) text = ((TextPattern)o).DocumentRange.GetText(201);
                }
                catch (Exception) { }
            }
            // Browsers put this mark where a field holds an object, even when the field is empty.
            return text == null ? "" : Cut(text.Replace("\uFFFC", ""), 200);
        }

        static string Cut(string s, int max)
        {
            if (s == null) return "";
            if (s.Length <= max) return s;
            // Never leave half of an emoji at the end.
            return s.Substring(0, char.IsHighSurrogate(s[max - 1]) ? max - 1 : max);
        }

        static string NameOf(AutomationElement el)
        {
            string n = el.Cached.Name;
            if (string.IsNullOrWhiteSpace(n)) n = el.Cached.HelpText;
            return n == null ? "" : Cut(n.Trim(), 500);
        }

        // The part of the element that is on screen inside its window, empty when none is.
        public static Native.RECT Visible(WRect r, Native.RECT clip)
        {
            Native.RECT v = new Native.RECT();
            if (r.IsEmpty || double.IsNaN(r.X) || double.IsInfinity(r.X) || double.IsInfinity(r.Width) || double.IsInfinity(r.Height)) return v;
            v.Left = (int)Math.Max(r.Left, clip.Left);
            v.Top = (int)Math.Max(r.Top, clip.Top);
            v.Right = (int)Math.Min(r.Right, clip.Right);
            v.Bottom = (int)Math.Min(r.Bottom, clip.Bottom);
            return v.Empty ? new Native.RECT() : v;
        }

        static Found Read(AutomationElement el, IntPtr root, Native.RECT clip)
        {
            if (el.Cached.IsOffscreen) return null;
            string role = RoleOf(el);
            if (role == null) return null;
            Native.RECT rect = Visible(el.Cached.BoundingRectangle, clip);
            if (rect.Width < 3 || rect.Height < 3) return null;
            Found f = new Found();
            f.El = el;
            f.Root = root;
            f.TypeId = el.Cached.ControlType.Id;
            f.Role = role;
            f.Rect = rect;
            f.Name = NameOf(el);
            // Nameless scenery helps nobody. Nameless buttons and fields can still be used.
            if (f.Name.Length == 0 && (role == "text" || role == "image" || role == "other" || role == "menu")) return null;
            f.Value = ValueOf(el, role);
            if (f.Name.Length == 0 && f.Value.Length == 0 && (role == "row" || role == "cell")) return null;
            f.Focused = el.Cached.HasKeyboardFocus;
            f.Enabled = el.Cached.IsEnabled;
            return f;
        }

        // ---- Reading a window

        // One big search per window is fastest, but it returns nothing until it is complete.
        // When it is slow, a second thread walks the tree step by step so there is always a partial answer.
        class Scan
        {
            static readonly HashSet<IntPtr> searching = new HashSet<IntPtr>();

            readonly List<IntPtr> roots;
            readonly Native.RECT[] clips;
            readonly List<Found>[] whole;
            readonly List<Found>[] walked;
            // Not disposed: a thread that outlives the time limit still sets them.
            readonly ManualResetEvent wholeDone = new ManualResetEvent(false);
            readonly ManualResetEvent walkDone = new ManualResetEvent(false);
            volatile bool stop;

            public Scan(List<IntPtr> windows, Native.RECT display)
            {
                roots = windows;
                clips = new Native.RECT[roots.Count];
                whole = new List<Found>[roots.Count];
                walked = new List<Found>[roots.Count];
                for (int i = 0; i < roots.Count; i++)
                {
                    Native.RECT r;
                    if (!Native.GetWindowRect(roots[i], out r)) r = display;
                    clips[i] = Visible(new WRect(r.Left, r.Top, Math.Max(0, r.Width), Math.Max(0, r.Height)), display);
                    walked[i] = new List<Found>();
                }
            }

            static void Launch(ThreadStart work)
            {
                Thread t = new Thread(work);
                t.IsBackground = true;
                t.SetApartmentState(ApartmentState.MTA);
                t.Start();
            }

            public List<Found> Collect(int limit)
            {
                Stopwatch sw = Stopwatch.StartNew();
                bool busy;
                // A search left over from the last snapshot means this window is a slow one.
                lock (searching) busy = roots.Exists(searching.Contains);
                Launch(SearchAll);
                if (busy || !wholeDone.WaitOne(WalkAfterMs))
                {
                    Launch(WalkAll);
                    int left = ScanLimitMs - (int)sw.ElapsedMilliseconds;
                    if (left > 0) WaitHandle.WaitAny(new WaitHandle[] { wholeDone, walkDone }, left);
                    while (Empty() && !wholeDone.WaitOne(0) && !walkDone.WaitOne(0) && sw.ElapsedMilliseconds < FirstLookMs) Thread.Sleep(20);
                }
                stop = true;
                List<Found> all = new List<Found>();
                for (int i = 0; i < roots.Count; i++)
                {
                    List<Found> part;
                    lock (walked) part = whole[i] != null ? whole[i] : new List<Found>(walked[i]);
                    all.AddRange(InReadingOrder(WithoutRepeats(part)));
                }
                return Trim(all, limit);
            }

            bool Empty()
            {
                lock (walked)
                {
                    for (int i = 0; i < roots.Count; i++) if (whole[i] != null || walked[i].Count > 0) return false;
                    return true;
                }
            }

            void SearchAll()
            {
                bool complete = true;
                try
                {
                    List<Condition> any = new List<Condition>();
                    foreach (ControlType t in wanted) any.Add(new PropertyCondition(AutomationElement.ControlTypeProperty, t));
                    any.Add(new PropertyCondition(AutomationElement.IsInvokePatternAvailableProperty, true));
                    Condition what = new AndCondition(Automation.ControlViewCondition,
                        new PropertyCondition(AutomationElement.IsOffscreenProperty, false), new OrCondition(any.ToArray()));
                    for (int i = 0; i < roots.Count && !stop; i++)
                    {
                        lock (searching) if (!searching.Add(roots[i])) { complete = false; continue; }
                        try
                        {
                            List<Found> list = new List<Found>();
                            using (NewCache().Activate())
                            {
                                AutomationElement root = AutomationElement.FromHandle(roots[i]);
                                foreach (AutomationElement el in root.FindAll(TreeScope.Descendants, what))
                                {
                                    if (stop) return;
                                    Add(list, el, i);
                                }
                            }
                            lock (walked) whole[i] = list;
                        }
                        catch (Exception e) { complete = false; Wire.Log("search: " + e.Message); }
                        finally { lock (searching) searching.Remove(roots[i]); }
                    }
                }
                catch (Exception e) { complete = false; Wire.Log("search: " + e.Message); }
                if (complete) wholeDone.Set();
            }

            void Add(List<Found> list, AutomationElement el, int i)
            {
                try
                {
                    Found f = Read(el, roots[i], clips[i]);
                    if (f != null) list.Add(f);
                }
                catch (ElementNotAvailableException) { }
                catch (InvalidOperationException) { }
            }

            void WalkAll()
            {
                try
                {
                    using (NewCache().Activate())
                    {
                        for (int i = 0; i < roots.Count && !stop; i++)
                        {
                            lock (walked) if (whole[i] != null) continue;
                            try { Walk(i); }
                            catch (ElementNotAvailableException) { }
                        }
                    }
                }
                catch (Exception e) { Wire.Log("walk: " + e.Message); }
                walkDone.Set();
            }

            void Walk(int i)
            {
                Queue<AutomationElement> todo = new Queue<AutomationElement>();
                todo.Enqueue(AutomationElement.FromHandle(roots[i]));
                while (todo.Count > 0 && !stop)
                {
                    AutomationElementCollection children;
                    try { children = todo.Dequeue().FindAll(TreeScope.Children, Automation.ControlViewCondition); }
                    catch (ElementNotAvailableException) { continue; }
                    catch (COMException) { continue; }
                    List<Found> here = new List<Found>();
                    foreach (AutomationElement el in children)
                    {
                        if (stop) return;
                        Add(here, el, i);
                        if (WorthEntering(el, clips[i])) todo.Enqueue(el);
                    }
                    lock (walked) walked[i].AddRange(here);
                }
            }

            static bool WorthEntering(AutomationElement el, Native.RECT clip)
            {
                ControlType t = el.Cached.ControlType;
                if (t == ControlType.Button || t == ControlType.Text || t == ControlType.Image || t == ControlType.CheckBox ||
                    t == ControlType.RadioButton || t == ControlType.Edit || t == ControlType.Slider || t == ControlType.ScrollBar ||
                    t == ControlType.Separator) return false;
                // Some containers report no size although their children have one.
                WRect r = el.Cached.BoundingRectangle;
                return r.IsEmpty || r.Width < 1 || r.Height < 1 || !Visible(r, clip).Empty;
            }

            // A list row and the label inside it say the same thing. Keep the one that can be used.
            static List<Found> WithoutRepeats(List<Found> all)
            {
                Dictionary<string, List<Found>> usable = new Dictionary<string, List<Found>>();
                foreach (Found f in all)
                {
                    if (f.Role == "text" || f.Name.Length == 0) continue;
                    List<Found> same;
                    if (!usable.TryGetValue(f.Name, out same)) usable[f.Name] = same = new List<Found>();
                    same.Add(f);
                }
                return all.FindAll(delegate(Found f)
                {
                    List<Found> same;
                    if (f.Role != "text" || !usable.TryGetValue(f.Name, out same)) return true;
                    return !same.Exists(delegate(Found o)
                    {
                        return f.Rect.Left >= o.Rect.Left - 2 && f.Rect.Top >= o.Rect.Top - 2 &&
                            f.Rect.Right <= o.Rect.Right + 2 && f.Rect.Bottom <= o.Rect.Bottom + 2;
                    });
                });
            }

            // Lines from top to bottom, each from left to right.
            static List<Found> InReadingOrder(List<Found> all)
            {
                all.Sort(delegate(Found a, Found b)
                {
                    int c = a.Rect.Top.CompareTo(b.Rect.Top);
                    return c != 0 ? c : a.Rect.Left.CompareTo(b.Rect.Left);
                });
                List<Found> ordered = new List<Found>(all.Count);
                int i = 0;
                while (i < all.Count)
                {
                    int lineEnd = all[i].Rect.Top + Math.Min(24, Math.Max(6, all[i].Rect.Height / 2));
                    List<Found> line = new List<Found>();
                    while (i < all.Count && all[i].Rect.Top < lineEnd) line.Add(all[i++]);
                    line.Sort(delegate(Found a, Found b)
                    {
                        int c = a.Rect.Left.CompareTo(b.Rect.Left);
                        return c != 0 ? c : a.Rect.Top.CompareTo(b.Rect.Top);
                    });
                    ordered.AddRange(line);
                }
                return ordered;
            }

            // Past the limit, plain text goes before anything that can be used.
            static List<Found> Trim(List<Found> all, int limit)
            {
                if (all.Count <= limit) return all;
                int spare = limit - all.FindAll(delegate(Found f) { return f.Role != "text"; }).Count;
                List<Found> kept = new List<Found>();
                foreach (Found f in all)
                {
                    if (kept.Count >= limit) break;
                    if (f.Role != "text") kept.Add(f);
                    else if (spare > 0) { spare--; kept.Add(f); }
                }
                return kept;
            }
        }

        // ---- What is under a point

        public static object ElementAt(int x, int y)
        {
            Native.POINT p; p.X = x; p.Y = y;
            bool secure = Native.IsPasswordEdit(Native.WindowFromPoint(p));
            string[] seen = null;
            try
            {
                Timed.Run(delegate
                {
                    Stopwatch sw = Stopwatch.StartNew();
                    using (NewCache().Activate())
                    {
                        AutomationElement el = AutomationElement.FromPoint(new WPoint(x, y));
                        if (el == null) return;
                        // Some apps answer with a container, so look for a smaller child under the point.
                        for (int depth = 0; depth < 12 && sw.ElapsedMilliseconds < 300 && RoleOf(el) == null; depth++)
                        {
                            AutomationElement inner = null;
                            double area = double.MaxValue;
                            foreach (AutomationElement child in el.FindAll(TreeScope.Children, Automation.ControlViewCondition))
                            {
                                WRect r = child.Cached.BoundingRectangle;
                                if (child.Cached.IsOffscreen || r.IsEmpty || !r.Contains(x, y) || r.Width * r.Height >= area) continue;
                                inner = child;
                                area = r.Width * r.Height;
                            }
                            if (inner == null) break;
                            el = inner;
                        }
                        string role = RoleOf(el);
                        seen = new string[] { role == null ? "other" : role, NameOf(el) };
                    }
                }, 1200);
            }
            catch (Exception e) { Wire.Log("element_at: " + e.Message); }
            string[] answer = seen;
            if (answer == null) return Wire.Obj("role", secure ? "password" : "", "name", "", "secure", secure);
            if (secure) answer[0] = "password";
            return Wire.Obj("role", answer[0], "name", answer[1], "secure", answer[0] == "password");
        }

        // ---- The box the keyboard is in, for "watch me once"

        public class BoxSeen { public AutomationElement El; public string Role, Name, Value; public bool Secure; }

        // What a box for words holds, up to 2000 letters. A terminal's whole page and the like are not words somebody typed.
        static string Words(AutomationElement el)
        {
            string text = null;
            try { text = el.GetCurrentPropertyValue(ValuePattern.ValueProperty, true) as string; }
            catch (Exception) { }
            if (string.IsNullOrEmpty(text))
            {
                try
                {
                    object o;
                    if (el.TryGetCurrentPattern(TextPattern.Pattern, out o)) text = ((TextPattern)o).DocumentRange.GetText(2001);
                }
                catch (Exception) { }
            }
            if (text == null) return "";
            text = text.Replace("\uFFFC", "");
            return text.Length > 2000 ? "" : text;
        }

        // Role, name and what it holds. A password box is never read. Null when nothing can be told in time.
        public static BoxSeen FocusedBox()
        {
            BoxSeen seen = null;
            try
            {
                Timed.Run(delegate
                {
                    using (NewCache().Activate())
                    {
                        AutomationElement el = AutomationElement.FocusedElement;
                        if (el == null) return;
                        el = el.GetUpdatedCache(CacheRequest.Current);
                        string role = RoleOf(el);
                        BoxSeen b = new BoxSeen();
                        b.El = el;
                        b.Role = role == null ? "other" : role;
                        b.Secure = role == "password";
                        b.Name = Cut(NameOf(el), 120);
                        b.Value = !b.Secure && (role == "textfield" || role == "textarea") ? Words(el) : "";
                        seen = b;
                    }
                }, 800);
            }
            catch (Exception e) { Wire.Log("focused: " + e.Message); }
            return seen;
        }

        // The same box once more. Empty when it is gone, takes too long, or is not a box for words.
        public static string HeldBy(BoxSeen b)
        {
            string now = "";
            if (b == null || b.Secure || (b.Role != "textfield" && b.Role != "textarea")) return now;
            try { Timed.Run(delegate { now = Words(b.El); }, 500); }
            catch (Exception) { }
            return now;
        }

        // The address a browser shows: the box in its toolbar whose name says so. The page itself is not searched.
        public static string AddressOf(IntPtr root)
        {
            string found = "";
            try
            {
                Timed.Run(delegate
                {
                    Stopwatch sw = Stopwatch.StartNew();
                    TreeWalker walker = TreeWalker.ControlViewWalker;
                    Queue<AutomationElement> queue = new Queue<AutomationElement>();
                    queue.Enqueue(AutomationElement.FromHandle(root));
                    for (int n = 0; queue.Count > 0 && n < 400 && sw.ElapsedMilliseconds < 700; n++)
                    {
                        AutomationElement el = queue.Dequeue();
                        ControlType t = el.Current.ControlType;
                        if (t == ControlType.Document) continue;
                        if (t == ControlType.Edit && !el.Current.IsPassword && (el.Current.Name ?? "").IndexOf("address", StringComparison.OrdinalIgnoreCase) >= 0)
                        {
                            found = el.GetCurrentPropertyValue(ValuePattern.ValueProperty, true) as string ?? "";
                            return;
                        }
                        for (AutomationElement c = walker.GetFirstChild(el); c != null; c = walker.GetNextSibling(c)) queue.Enqueue(c);
                    }
                }, 900);
            }
            catch (Exception e) { Wire.Log("address: " + e.Message); }
            return found;
        }
    }

    // ------------------------------------------------------------------ Acting

    static class Hands
    {
        static volatile bool mouseHeld;

        // ---- Low level

        static void Send(List<Native.INPUT> list)
        {
            if (list.Count == 0) return;
            Native.INPUT[] a = list.ToArray();
            uint sent = Native.SendInput((uint)a.Length, a, Marshal.SizeOf(typeof(Native.INPUT)));
            if (sent == a.Length) return;
            if (Marshal.GetLastWin32Error() == 5) throw new HelperError("permission", "Windows does not allow input on this screen.");
            throw new HelperError("failed", "Windows did not accept the input.");
        }

        static Native.INPUT Mouse(uint flags, int dx, int dy, int data)
        {
            Hooks.OursAt = Environment.TickCount;
            Native.INPUT i = new Native.INPUT();
            i.type = 0;
            i.u.mi.dx = dx;
            i.u.mi.dy = dy;
            i.u.mi.dwFlags = flags;
            i.u.mi.mouseData = unchecked((uint)data);
            i.u.mi.dwExtraInfo = Native.OurMark;
            return i;
        }

        static Native.INPUT KeyInput(ushort vk, bool up)
        {
            Native.INPUT i = new Native.INPUT();
            i.type = 1;
            i.u.ki.wVk = vk;
            i.u.ki.wScan = (ushort)Native.MapVirtualKey(vk, 0);
            // Arrows, the block above them and the Windows key need the extended flag.
            bool extended = (vk >= 0x21 && vk <= 0x28) || vk == 0x2D || vk == 0x2E || vk == 0x5B;
            i.u.ki.dwFlags = (extended ? 1u : 0u) | (up ? 2u : 0u);
            i.u.ki.dwExtraInfo = Native.OurMark;
            return i;
        }

        static Native.INPUT CharInput(char c, bool up)
        {
            Native.INPUT i = new Native.INPUT();
            i.type = 1;
            i.u.ki.wScan = c;
            i.u.ki.dwFlags = 4u | (up ? 2u : 0u);
            i.u.ki.dwExtraInfo = Native.OurMark;
            return i;
        }

        // An empty mouse event: no movement, no button.
        public static void Nudge()
        {
            Native.INPUT[] a = { Mouse(0, 0, 0, 0) };
            Native.SendInput(1, a, Marshal.SizeOf(typeof(Native.INPUT)));
        }

        static Native.INPUT Move(int x, int y)
        {
            int left = Native.GetSystemMetrics(76), top = Native.GetSystemMetrics(77);
            int w = Math.Max(1, Native.GetSystemMetrics(78)), h = Math.Max(1, Native.GetSystemMetrics(79));
            // Aim at the middle of the pixel so that Windows' rounding lands on it exactly.
            int nx = (int)Math.Floor((x - left + 0.5) * 65536.0 / w), ny = (int)Math.Floor((y - top + 0.5) * 65536.0 / h);
            Hooks.OursX = x;
            Hooks.OursY = y;
            return Mouse(0x0001 | 0x8000 | 0x4000, nx, ny, 0);
        }

        static void MoveTo(int x, int y)
        {
            Send(new List<Native.INPUT> { Move(x, y) });
        }

        static Native.INPUT Button(bool left, bool up)
        {
            // For people who swapped their mouse buttons, sent buttons are swapped too.
            if (Native.GetSystemMetrics(23) != 0) left = !left;
            return Mouse(left ? (up ? 0x0004u : 0x0002u) : (up ? 0x0010u : 0x0008u), 0, 0, 0);
        }

        static void RequireOnScreen(int x, int y)
        {
            Native.POINT p; p.X = x; p.Y = y;
            if (Native.MonitorFromPoint(p, 0) == IntPtr.Zero)
                throw new HelperError("bad_request", "The point " + x + ", " + y + " is not on any display.");
        }

        public static void ReleaseMouse()
        {
            if (!mouseHeld) return;
            mouseHeld = false;
            Native.INPUT[] a = { Button(true, true) };
            Native.SendInput(1, a, Marshal.SizeOf(typeof(Native.INPUT)));
        }

        // ---- Click

        public static object Click(Params p)
        {
            string button = p.StrOr("button", "left");
            int count = p.IntOr("count", 1);
            bool restore = p.BoolOr("restorePointer", false);
            if (button != "left" && button != "right") throw new HelperError("bad_request", "\"button\" must be left or right.");
            if (count != 1 && count != 2) throw new HelperError("bad_request", "\"count\" must be 1 or 2.");

            int x, y;
            if (p.Has("element"))
            {
                Found f = Eyes.Lookup(p.Int("element"));
                Apps.RequireAccess(f.Root);
                Native.RECT rect = LiveRect(f);
                x = rect.Left + rect.Width / 2;
                y = rect.Top + rect.Height / 2;
                if (button == "left" && count == 1 && TryAction(f)) return Wire.Obj("method", "action", "x", x, "y", y);
                if (rect.Empty) throw new HelperError("failed", "That element is not visible right now.");
                Uncover(f, x, y);
            }
            else
            {
                x = p.Int("x");
                y = p.Int("y");
                Stay(p);   // a bare point belongs to the app it was seen in
                RequireOnScreen(x, y);
                Apps.RequireAccess(Native.RootAt(x, y));
            }
            PointerClick(x, y, button == "left", count, restore);
            return Wire.Obj("method", "pointer", "x", x, "y", y);
        }

        static void PointerClick(int x, int y, bool left, int count, bool restore)
        {
            Native.POINT before;
            bool known = Native.GetCursorPos(out before);
            MoveTo(x, y);
            // Lets the app under the pointer notice it before the press.
            Thread.Sleep(30);
            List<Native.INPUT> press = new List<Native.INPUT>();
            for (int i = 0; i < count; i++)
            {
                press.Add(Button(left, false));
                press.Add(Button(left, true));
            }
            Send(press);
            Thread.Sleep(60);
            if (!restore || !known) return;
            MoveTo(before.X, before.Y);
        }

        // A press at a point for the helper's own use. With restore the pointer goes back to where the person had it.
        public static void PressAt(int x, int y, bool restore)
        {
            RequireOnScreen(x, y);
            Apps.RequireAccess(Native.RootAt(x, y));
            PointerClick(x, y, true, 1, restore);
        }

        // Moves the pointer and nothing else.
        public static void PointTo(int x, int y)
        {
            RequireOnScreen(x, y);
            MoveTo(x, y);
        }

        // Where the element is now, cut to its window. Throws stale when it is gone.
        static Native.RECT LiveRect(Found f)
        {
            WRect now = WRect.Empty;
            Native.RECT window;
            if (!Timed.Run(delegate { now = f.El.Current.BoundingRectangle; }, 4000))
                throw new HelperError("failed", "The app is not responding.");
            if (!Native.GetWindowRect(f.Root, out window)) throw new HelperError("stale", "That window is gone.");
            return Eyes.Visible(now, window);
        }

        static bool TryAction(Found f)
        {
            bool enabled = true;
            Timed.Run(delegate { enabled = f.El.Current.IsEnabled; }, 1000);
            if (!enabled) throw new HelperError("failed", "That control is disabled.");

            // For rows, Invoke means open (File Explorer), while one click only selects.
            bool row = f.TypeId == ControlType.ListItem.Id || f.TypeId == ControlType.DataItem.Id || f.TypeId == ControlType.TreeItem.Id;
            object o;
            if (row && f.El.TryGetCurrentPattern(SelectionItemPattern.Pattern, out o))
            {
                SelectionItemPattern item = (SelectionItemPattern)o;
                if (Did(delegate { item.Select(); })) return true;
            }
            if (f.El.TryGetCurrentPattern(InvokePattern.Pattern, out o))
            {
                InvokePattern invoke = (InvokePattern)o;
                if (Did(delegate { invoke.Invoke(); })) return true;
            }
            if (f.El.TryGetCurrentPattern(TogglePattern.Pattern, out o))
            {
                TogglePattern toggle = (TogglePattern)o;
                if (Did(delegate { toggle.Toggle(); })) return true;
            }
            if (!row && f.El.TryGetCurrentPattern(SelectionItemPattern.Pattern, out o))
            {
                SelectionItemPattern item = (SelectionItemPattern)o;
                if (Did(delegate { item.Select(); })) return true;
            }
            if (f.El.TryGetCurrentPattern(ExpandCollapsePattern.Pattern, out o))
            {
                ExpandCollapsePattern expand = (ExpandCollapsePattern)o;
                ExpandCollapseState state = expand.Current.ExpandCollapseState;
                if (state == ExpandCollapseState.Expanded) return Did(delegate { expand.Collapse(); });
                if (state != ExpandCollapseState.LeafNode) return Did(delegate { expand.Expand(); });
            }
            return false;
        }

        // False only when the control refused, so that a press is never done twice.
        static bool Did(Action act)
        {
            // Windows may press an old control with the mouse itself. That is our doing, not the person's.
            bool late = false;
            Hooks.Acting(2500);
            try
            {
                // Some buttons answer only after the dialog they opened is closed. Running late means it worked.
                late = !Timed.Run(act, 1500);
                return true;
            }
            catch (ElementNotEnabledException) { throw new HelperError("failed", "That control is disabled."); }
            // It was there a moment ago: the press closed its own window.
            catch (ElementNotAvailableException) { return true; }
            catch (InvalidOperationException) { return false; }
            catch (NotSupportedException) { return false; }
            catch (NotImplementedException) { return false; }
            finally { if (!late) Hooks.Acting(200); }
        }

        // Makes sure a pointer click lands in the element's window and not in one above it.
        static void Uncover(Found f, int x, int y)
        {
            if (SameApp(Native.RootAt(x, y), f.Root)) return;
            Apps.BringToFront(f.Root);
            Thread.Sleep(80);
            if (!SameApp(Native.RootAt(x, y), f.Root)) throw new HelperError("failed", "Another window covers that element.");
        }

        static bool SameApp(IntPtr a, IntPtr b)
        {
            if (a == b) return true;
            // Another window of the same app counts only when it hangs together with this one (a drop-down).
            return a != IntPtr.Zero && Native.GetAncestor(a, 3) == Native.GetAncestor(b, 3);
        }

        // ---- Drag and scroll

        public static void Drag(int fromX, int fromY, int toX, int toY)
        {
            RequireOnScreen(fromX, fromY);
            RequireOnScreen(toX, toY);
            Apps.RequireAccess(Native.RootAt(fromX, fromY));
            MoveTo(fromX, fromY);
            Thread.Sleep(60);
            mouseHeld = true;
            try
            {
                Send(new List<Native.INPUT> { Button(true, false) });
                Thread.Sleep(80);
                double distance = Math.Sqrt(Math.Pow(toX - fromX, 2) + Math.Pow(toY - fromY, 2));
                int steps = (int)Math.Min(60, Math.Max(8, distance / 20));
                for (int i = 1; i <= steps && !Program.Exiting; i++)
                {
                    MoveTo(fromX + (int)Math.Round((toX - fromX) * (double)i / steps), fromY + (int)Math.Round((toY - fromY) * (double)i / steps));
                    Thread.Sleep(10);
                }
                // Drop targets need a moment to light up.
                Thread.Sleep(100);
            }
            finally { ReleaseMouse(); }
        }

        // Moves the pointer and leaves it there, for pages that show something under it. Says where it was, so it can go back.
        public static object Hover(int x, int y)
        {
            RequireOnScreen(x, y);
            Apps.RequireAccess(Native.RootAt(x, y));
            Native.POINT before;
            if (!Native.GetCursorPos(out before)) { before.X = x; before.Y = y; }
            MoveTo(x, y);
            return Wire.Obj("x", before.X, "y", before.Y);
        }

        public static void Scroll(int x, int y, double dx, double dy)
        {
            RequireOnScreen(x, y);
            Apps.RequireAccess(Native.RootAt(x, y));
            Native.POINT before;
            bool known = Native.GetCursorPos(out before);
            MoveTo(x, y);
            Thread.Sleep(20);
            // A wheel turned away from the person is positive and moves up.
            Wheel(0x0800, -dy, 0x0068);
            Wheel(0x1000, dx, 0x006C);
            // Back to where they had it, once the window under it has taken the last turn. The Mac does the same.
            Thread.Sleep(40);
            if (known) MoveTo(before.X, before.Y);
        }

        static void Wheel(uint flag, double lines, uint setting)
        {
            uint perNotch;
            // The person's own "lines per notch". Page-at-a-time is a huge number there.
            if (!Native.SystemParametersInfo(setting, 0, out perNotch, 0) || perNotch == 0 || perNotch > 100) perNotch = 3;
            int left = (int)Math.Round(Math.Max(-12000, Math.Min(12000, lines * 120.0 / perNotch)));
            while (left != 0)
            {
                int part = Math.Max(-120, Math.Min(120, left));
                Send(new List<Native.INPUT> { Mouse(flag, 0, 0, part) });
                left -= part;
                if (left != 0) Thread.Sleep(8);
            }
        }

        // ---- Typing

        // Text and keys belong to the app they were meant for. When another one is in front by now, nothing is pressed.
        public static void Stay(Params p)
        {
            if (p.Has("pid")) Stay((uint)p.Int("pid"), p.Has("own") ? (uint)p.Int("own") : 0);
        }
        // The keyboard must be in the app itself. Asku's own bar may be in front, and would take the text without anyone noticing.
        public static void Reach(Params p)
        {
            if (!p.Has("pid")) return;
            uint pid = (uint)p.Int("pid"), own = p.Has("own") ? (uint)p.Int("own") : 0;
            for (int i = 0; i < 15 && Native.GetForegroundWindow() == IntPtr.Zero; i++) Thread.Sleep(20);
            IntPtr front = Native.GetForegroundWindow();
            if (own != 0 && own != pid && front != IntPtr.Zero && Apps.RealPid(front) == own) Apps.Focus((int)pid);
            Stay(pid, 0);
        }
        public static void Stay(uint pid, uint own)
        {
            IntPtr front = Native.GetForegroundWindow();
            uint now = front == IntPtr.Zero ? 0 : Apps.RealPid(front);
            // A Store app that has just opened still counts as its frame, and as itself a moment later.
            if (now != 0 && now != own && now != pid && Native.PidOf(front) != pid) throw new HelperError("moved", "Another window came to the front, so nothing more was typed.");
        }

        public static void Type(Params p)
        {
            string text = p.Str("text").Replace("\r\n", "\n").Replace('\r', '\n');
            if (p.Has("element")) FocusField(Eyes.Lookup(p.Int("element")));
            Apps.RequireAccess(Native.GetForegroundWindow());

            IntPtr first = Native.GetForegroundWindow();
            uint place = first == IntPtr.Zero ? 0 : Apps.RealPid(first);
            List<Native.INPUT> batch = new List<Native.INPUT>();
            int inBatch = 0;
            foreach (char c in text)
            {
                if (Program.Exiting) return;
                bool moves = c == '\n' || c == '\t';
                if (moves)
                {
                    ushort vk = c == '\n' ? (ushort)0x0D : (ushort)0x09;
                    batch.Add(KeyInput(vk, false));
                    batch.Add(KeyInput(vk, true));
                }
                else if (char.IsControl(c)) continue;
                else
                {
                    AddLetter(batch, c);
                }
                inBatch++;
                // Tab and Enter can move the keyboard into a password field, so each ends its batch
                // and the field is looked at again before the next one.
                if (!moves && (inBatch < 12 || char.IsHighSurrogate(c))) continue;
                // Whoever goes to another window takes the keyboard with them.
                if (place != 0) Stay(place, 0);
                SendText(batch);
                inBatch = 0;
                Thread.Sleep(moves ? 60 : 3);
            }
            if (place != 0) Stay(place, 0);
            SendText(batch);
            Thread.Sleep(SettleMs);
        }

        // Sent keys wait in a queue that a following UI Automation call can overtake.
        const int SettleMs = 40;

        // This program is translated on an ARM computer, and apps there need a little longer for each letter.
        static readonly int LetterMs = OnArm() ? 6 : 1;

        // Notepad on ARM can write the newest letter in place of the one before when letters are sent as text.
        // Real key presses arrive one by one, so plain letters go that way there.
        static void AddLetter(List<Native.INPUT> batch, char c)
        {
            short key = -1;
            // An accent key, such as ' on some keyboards, would wait for the next letter instead.
            if (LetterMs > 1 && c >= ' ' && c < 127 && "'\"`^~".IndexOf(c) < 0)
            {
                uint ignored;
                IntPtr window = Native.GetForegroundWindow();
                key = Native.VkKeyScanEx(c, Native.GetKeyboardLayout(window == IntPtr.Zero ? 0 : Native.GetWindowThreadProcessId(window, out ignored)));
            }
            int shift = (key >> 8) & 0xFF;
            if (key == -1 || shift > 1)
            {
                batch.Add(CharInput(c, false));
                batch.Add(CharInput(c, true));
                return;
            }
            ushort vk = (ushort)(key & 0xFF);
            bool caps = (Native.GetKeyState(0x14) & 1) != 0 && char.IsLetter(c), held = (shift == 1) != caps;
            if (held) batch.Add(KeyInput(0x10, false));
            batch.Add(KeyInput(vk, false));
            batch.Add(KeyInput(vk, true));
            if (held) batch.Add(KeyInput(0x10, true));
        }

        static bool OnArm()
        {
            try { return "ARM64".Equals(Microsoft.Win32.Registry.GetValue(@"HKEY_LOCAL_MACHINE\SYSTEM\CurrentControlSet\Control\Session Manager\Environment", "PROCESSOR_ARCHITECTURE", "") as string, StringComparison.OrdinalIgnoreCase); }
            catch { return false; }
        }

        static void SendText(List<Native.INPUT> batch)
        {
            if (batch.Count == 0) return;
            RefuseIfPassword();
            // One letter at a time: some apps on a busy computer repeat the newest letter for all that are still waiting.
            Native.timeBeginPeriod(1);
            try
            {
                List<Native.INPUT> one = new List<Native.INPUT>();
                for (int i = 0; i < batch.Count; i += 2)
                {
                    one.Clear();
                    one.Add(batch[i]);
                    if (i + 1 < batch.Count) one.Add(batch[i + 1]);
                    Send(one);
                    Thread.Sleep(LetterMs);
                }
            }
            finally { Native.timeEndPeriod(1); }
            batch.Clear();
        }

        static void FocusField(Found f)
        {
            if (f.Role == "password") throw Blocked();
            Apps.RequireAccess(f.Root);
            Native.RECT rect = LiveRect(f);
            bool secure = false;
            Timed.Run(delegate { secure = f.El.Current.IsPassword; }, 1000);
            if (secure) throw Blocked();

            if (!SameApp(Native.GetForegroundWindow(), f.Root) && !Apps.BringToFront(f.Root))
                throw new HelperError("failed", "The window could not be brought to the front.");
            try { Timed.Run(delegate { f.El.SetFocus(); }, 1000); }
            catch (InvalidOperationException) { }
            if (HasFocus(f)) return;
            // Not every app listens to SetFocus. A click always works.
            if (rect.Empty) throw new HelperError("failed", "That field could not be focused.");
            int x = rect.Left + rect.Width / 2, y = rect.Top + rect.Height / 2;
            Uncover(f, x, y);
            PointerClick(x, y, true, 1, true);
            HasFocus(f);
            if (!SameApp(Native.GetForegroundWindow(), f.Root)) throw new HelperError("failed", "That field could not be focused.");
        }

        static bool HasFocus(Found f)
        {
            bool focused = false;
            for (int i = 0; i < 10; i++)
            {
                if (!Timed.Run(delegate { focused = f.El.Current.HasKeyboardFocus; }, 1000)) return false;
                if (focused) return true;
                Thread.Sleep(30);
            }
            return false;
        }

        static HelperError Blocked()
        {
            return new HelperError("blocked", "That is a password field. Only the person may type there.");
        }

        // When the focused field cannot be read, nothing is typed: a guess could be a password box.
        static void RefuseIfPassword()
        {
            Native.GUITHREADINFO info = new Native.GUITHREADINFO();
            info.cbSize = Marshal.SizeOf(typeof(Native.GUITHREADINFO));
            if (Native.GetGUIThreadInfo(0, ref info) && Native.IsPasswordEdit(info.hwndFocus)) throw Blocked();
            for (int attempt = 0; attempt < 3; attempt++)
            {
                bool secure = false;
                try
                {
                    bool answered = Timed.Run(delegate
                    {
                        AutomationElement el = AutomationElement.FocusedElement;
                        secure = el != null && el.Current.IsPassword;
                    }, 1000);
                    if (answered)
                    {
                        if (secure) throw Blocked();
                        return;
                    }
                }
                catch (HelperError) { throw; }
                catch (Exception e) { Wire.Log("focus check: " + e.Message); }
                Thread.Sleep(50);
            }
            throw new HelperError("failed", "Could not tell which field has the keyboard, so typing stopped.");
        }

        // ---- Keys

        [DllImport("user32.dll")] static extern bool LockWorkStation();
        public static void Key(string keys)
        {
            string whole = keys.Trim();
            if (whole == "lock") { LockWorkStation(); return; }
            List<ushort> held = new List<ushort>();
            string main = null;
            // "ctrl++" means Ctrl and the plus key.
            if (whole == "+" || whole.EndsWith("++", StringComparison.Ordinal))
            {
                main = "+";
                whole = whole.Substring(0, Math.Max(0, whole.Length - 2));
            }
            foreach (string part in whole.Split('+'))
            {
                string name = part.Trim();
                if (name.Length == 0 && main == "+" && whole.Length == 0) break;
                ushort modifier = Modifier(name.ToLowerInvariant());
                if (modifier != 0)
                {
                    if (!held.Contains(modifier)) held.Add(modifier);
                }
                else if (main == null && name.Length > 0) main = name;
                else throw new HelperError("bad_request", "\"" + keys + "\" is not a key or shortcut.");
            }
            if (main == null && held.Count == 0) throw new HelperError("bad_request", "\"keys\" is empty.");

            ushort vk = 0;
            char typed = '\0';
            if (main != null)
            {
                vk = Named(main.ToLowerInvariant());
                if (vk == 0)
                {
                    if (main.Length != 1) throw new HelperError("bad_request", "Unknown key \"" + main + "\".");
                    // "cmd+S" means the S key. A lone "S" means a capital letter.
                    typed = held.Count > 0 ? char.ToLowerInvariant(main[0]) : main[0];
                }
            }

            IntPtr window = Native.GetForegroundWindow();
            Apps.RequireAccess(window);
            if (vk == 0x2E && held.Contains(0x11) && held.Contains(0x12))
                throw new HelperError("failed", "Windows keeps Ctrl+Alt+Delete for the person.");

            List<Native.INPUT> list = new List<Native.INPUT>();
            if (typed != '\0')
            {
                // One letter at a time would otherwise be a way around the password rule.
                if (!held.Contains(0x11) && !held.Contains(0x12) && !held.Contains(0x5B)) RefuseIfPassword();
                uint ignored;
                IntPtr layout = Native.GetKeyboardLayout(window == IntPtr.Zero ? 0 : Native.GetWindowThreadProcessId(window, out ignored));
                short scan = Native.VkKeyScanEx(typed, layout);
                int shift = (scan >> 8) & 0xFF;
                bool plain = scan != -1 && (scan & 0xFF) != 0xFF && (shift & 6) == 0;
                // In a shortcut these are the keys themselves: "1" needs Shift on a French keyboard, and Ctrl+1 does not.
                if (held.Count > 0 && ((typed >= 'a' && typed <= 'z') || (typed >= '0' && typed <= '9'))) vk = char.ToUpperInvariant(typed);
                else if (plain)
                {
                    vk = (ushort)(scan & 0xFF);
                    if ((shift & 1) != 0 && !held.Contains(0x10)) held.Add(0x10);
                }
                // Keyboards without Latin letters still have these keys in the usual places.
                else if (held.Count > 0 && typed < 128 && char.IsLetterOrDigit(typed)) vk = char.ToUpperInvariant(typed);
                else if (held.Count > 0) throw new HelperError("bad_request", "This keyboard has no \"" + typed + "\" key.");
                else
                {
                    list.Add(CharInput(typed, false));
                    list.Add(CharInput(typed, true));
                }
            }
            // One call, so the person's own keys cannot land in the middle of a shortcut.
            foreach (ushort m in held) list.Add(KeyInput(m, false));
            if (vk != 0)
            {
                list.Add(KeyInput(vk, false));
                list.Add(KeyInput(vk, true));
            }
            for (int i = held.Count - 1; i >= 0; i--) list.Add(KeyInput(held[i], true));
            Send(list);
            Thread.Sleep(SettleMs);
        }

        static ushort Modifier(string name)
        {
            switch (name)
            {
                // The same names as on a Mac. A model that learned "control+c" or "option+tab" means these keys.
                case "cmd":
                case "command":
                case "ctrl":
                case "control": return 0x11;
                case "alt":
                case "option": return 0x12;
                case "shift": return 0x10;
                case "win": return 0x5B;
            }
            return 0;
        }

        static ushort Named(string name)
        {
            switch (name)
            {
                case "enter":
                case "return": return 0x0D;
                case "tab": return 0x09;
                case "esc":
                case "escape": return 0x1B;
                case "volumeup": return 0xAF; case "volumedown": return 0xAE; case "mute": return 0xAD;
                case "playpause": return 0xB3; case "nexttrack": return 0xB0; case "prevtrack": return 0xB1; case "printscreen": return 0x2C;
                case "space": return 0x20;
                case "backspace": return 0x08;
                case "delete": return 0x2E;
                case "up": return 0x26;
                case "down": return 0x28;
                case "left": return 0x25;
                case "right": return 0x27;
                case "home": return 0x24;
                case "end": return 0x23;
                case "pageup": return 0x21;
                case "pagedown": return 0x22;
            }
            int n;
            if (name.Length > 1 && name[0] == 'f' && int.TryParse(name.Substring(1), NumberStyles.None, CultureInfo.InvariantCulture, out n) && n >= 1 && n <= 12)
                return (ushort)(0x6F + n);
            return 0;
        }
    }

    // ------------------------------------------------------------------ Notifications

    // "Clear my notifications": the notification centre is opened with its own shortcut (Win+N on Windows 11, Win+A on
    // Windows 10), its "Clear all" button is pressed through UI Automation, and the centre is closed again if it was
    // opened here. The button is pressed once only, and the pointer stays where the person has it.
    static class Notices
    {
        static int build = -1;

        // Windows 11 begins at build 22000. Environment.OSVersion says Windows 8 for a program without a manifest.
        static bool IsEleven()
        {
            if (build < 0)
            {
                int n = 0;
                try
                {
                    string text = Microsoft.Win32.Registry.GetValue(@"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Windows NT\CurrentVersion", "CurrentBuildNumber", "") as string;
                    if (text == null || !int.TryParse(text, NumberStyles.None, CultureInfo.InvariantCulture, out n)) n = 0;
                }
                catch (Exception) { n = 0; }
                build = n;
            }
            return build >= 22000;
        }

        static string Shortcut() { return IsEleven() ? "win+n" : "win+a"; }

        static string ExeOf(IntPtr h)
        {
            try { return Path.GetFileNameWithoutExtension(Apps.PathOf(Native.PidOf(h))).ToLowerInvariant(); }
            catch (Exception) { return ""; }
        }

        // Part of Windows' own shell, or unknown. An app's window that only has such a title is not.
        static bool OfTheShell(IntPtr h)
        {
            string exe = ExeOf(h);
            return exe.Length == 0 || exe == "shellexperiencehost" || exe == "explorer" || exe == "startmenuexperiencehost";
        }

        // The centre's window while it is open, else zero. Closed, it is hidden or cloaked.
        // "Notification Center" on Windows 11, "Action center" on Windows 10.
        static IntPtr Centre()
        {
            foreach (IntPtr h in Apps.TopLevel())
            {
                if (!Native.IsWindowVisible(h) || Native.IsCloaked(h) || Native.IsIconic(h)) continue;
                string title = Native.TitleOf(h).ToLowerInvariant();
                if (title.IndexOf("notification cent", StringComparison.Ordinal) < 0 && title.IndexOf("action cent", StringComparison.Ordinal) < 0) continue;
                Native.RECT r;
                if (!Native.GetWindowRect(h, out r) || r.Width < 40 || r.Height < 40) continue;
                // 0 = no display when the window is on none.
                if (Native.MonitorFromWindow(h, 0u) == IntPtr.Zero) continue;
                if (!OfTheShell(h)) continue;
                return h;
            }
            return IntPtr.Zero;
        }

        class Seen { public AutomationElement Button; public bool Read; }

        // The button that clears everything, when there is one and it can be pressed. Never the one of a single app.
        static Seen Look(IntPtr centre)
        {
            Seen seen = new Seen();
            try
            {
                bool done = Timed.Run(delegate
                {
                    AutomationElement root = AutomationElement.FromHandle(centre);
                    Condition kinds = new OrCondition(
                        new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Button),
                        new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Hyperlink));
                    AutomationElement best = null;
                    foreach (AutomationElement el in root.FindAll(TreeScope.Descendants, kinds))
                    {
                        try
                        {
                            string name = el.Current.Name;
                            name = name == null ? "" : name.Trim().ToLowerInvariant();
                            // "Clear all" on Windows 11, "Clear all notifications" on Windows 10.
                            if (!name.StartsWith("clear all", StringComparison.Ordinal) || name.Length > 30 || name.IndexOf(" for ", StringComparison.Ordinal) >= 0) continue;
                            if (el.Current.IsOffscreen || !el.Current.IsEnabled) continue;
                            best = el;
                            break;
                        }
                        catch (ElementNotAvailableException) { }
                        catch (InvalidOperationException) { }
                        catch (COMException) { }
                    }
                    seen.Button = best;
                    seen.Read = true;
                }, 2500);
                if (!done) Wire.Log("notices: the centre did not answer in time");
            }
            catch (Exception e) { Wire.Log("notices: " + e.Message); }
            return seen;
        }

        // True when the button took the press.
        static bool Press(AutomationElement button)
        {
            bool pressed = false, can = false;
            try
            {
                bool done = Timed.Run(delegate
                {
                    object o;
                    if (!button.TryGetCurrentPattern(InvokePattern.Pattern, out o)) return;
                    can = true;
                    ((InvokePattern)o).Invoke();
                    pressed = true;
                }, 1500);
                // A button that answers late was still pressed.
                if (!done && can) pressed = true;
            }
            catch (Exception e) { Wire.Log("notices: " + e.Message); }
            if (pressed || can) return pressed;

            // No way to press it but the pointer, which then goes back to where it was.
            try
            {
                WRect r = WRect.Empty;
                if (!Timed.Run(delegate { r = button.Current.BoundingRectangle; }, 1000) || r.IsEmpty || r.Width < 3 || r.Height < 3) return false;
                Hands.PressAt((int)(r.Left + r.Width / 2), (int)(r.Top + r.Height / 2), true);
                return true;
            }
            catch (Exception e) { Wire.Log("notices: " + e.Message); }
            return false;
        }

        static void Close(IntPtr centre)
        {
            try
            {
                if (Centre() == IntPtr.Zero) return;
                // Escape only when the centre itself has the keyboard: anywhere else it would land in the person's own app.
                if (Native.GetForegroundWindow() == centre) Hands.Key("esc");
                else Hands.Key(Shortcut());
                Stopwatch sw = Stopwatch.StartNew();
                while (Centre() != IntPtr.Zero && sw.ElapsedMilliseconds < 1500 && !Program.Exiting) Thread.Sleep(100);
            }
            catch (Exception e) { Wire.Log("notices: " + e.Message); }
        }

        // {cleared, found, opened}: "found" only when the centre really was there to look at, "opened" when it was
        // opened here (and closed again), "cleared" 1 when Clear all was pressed and is gone afterwards. "left" is added
        // when it was pressed and something is still there, or the centre can no longer be read.
        public static object Clear(bool look)
        {
            IntPtr centre = Centre();
            bool opened = false;
            if (centre == IntPtr.Zero)
            {
                IntPtr before = Native.GetForegroundWindow();
                Hands.Key(Shortcut());
                Stopwatch sw = Stopwatch.StartNew();
                while (centre == IntPtr.Zero && sw.ElapsedMilliseconds < 3000 && !Program.Exiting)
                {
                    Thread.Sleep(100);
                    centre = Centre();
                }
                if (centre == IntPtr.Zero)
                {
                    // It never showed under a name known here. If the keys opened some other panel of Windows, that is closed again.
                    try
                    {
                        IntPtr now = Native.GetForegroundWindow();
                        if (now != IntPtr.Zero && now != before && ExeOf(now) == "shellexperiencehost") Hands.Key("esc");
                    }
                    catch (Exception e) { Wire.Log("notices: " + e.Message); }
                    return Wire.Obj("cleared", 0, "found", false, "opened", false);
                }
                opened = true;
            }

            Seen seen = Look(centre);
            // The list fills in a moment after the centre opens.
            Stopwatch filling = Stopwatch.StartNew();
            while (opened && seen.Button == null && filling.ElapsedMilliseconds < 1200 && !Program.Exiting)
            {
                Thread.Sleep(150);
                seen = Look(centre);
            }

            int cleared = 0;
            bool left = false;
            if (!look && seen.Button != null)
            {
                if (Press(seen.Button))
                {
                    // Gone or greyed out means it worked. Windows 10 may close the whole centre, which says the same.
                    bool still = true;
                    Stopwatch going = Stopwatch.StartNew();
                    while (still && going.ElapsedMilliseconds < 2500 && !Program.Exiting)
                    {
                        Thread.Sleep(200);
                        if (Centre() == IntPtr.Zero) { still = false; break; }
                        Seen now = Look(centre);
                        if (now.Read) still = now.Button != null;
                    }
                    if (still) left = true;
                    else cleared = 1;
                }
                else left = true;
            }

            if (opened) Close(centre);
            Dictionary<string, object> result = Wire.Obj("cleared", cleared, "found", true, "opened", opened);
            if (look) result["would"] = seen.Button != null ? "Clear all" : "";
            if (left) result["left"] = true;
            return result;
        }
    }

    // ------------------------------------------------------------------ Looking through a video

    // Many places of a video, one after the other: keys or a press on its seek bar, then the picture as soon as it has
    // come and stays. All of it happens here, so nothing is packed, sent and opened again between two looks. Each
    // picture is told as a "film" event before the answer itself.
    static class Film
    {
        // Stopped ends a run. Taken says it was the person's own hand: then the pointer is theirs and stays where they have it.
        static volatile bool stopped, taken, running;

        public static void Begin() { stopped = false; taken = false; }
        public static void Stop() { stopped = true; }
        public static void Took() { if (running) { taken = true; stopped = true; } }

        static HelperError Over() { return new HelperError("stopped", "Stopped."); }
        static HelperError Blind() { return new HelperError("blind", "The screen can't be seen."); }

        public static object Run(Params p)
        {
            List<Dictionary<string, object>> stops = p.Objects("stops");
            if (stops.Count == 0) return Wire.Obj("count", 0);   // only asked whether this is known here
            int y = p.Int("y"), n = p.IntOr("n", 0);
            double[] r = p.Numbers("rect", 4), d = p.Numbers("display", 4), rest = p.Numbers("rest", 2);
            List<string> hidden = p.Words("hideApps");
            uint pid = p.Has("pid") ? (uint)p.Int("pid") : 0, own = p.Has("own") ? (uint)p.Int("own") : 0;

            // The part of the film that is on its display.
            Native.RECT rect = new Native.RECT();
            rect.Left = (int)Math.Round(Math.Max(r[0], d[0]));
            rect.Top = (int)Math.Round(Math.Max(r[1], d[1]));
            rect.Right = (int)Math.Round(Math.Min(r[0] + r[2], d[0] + d[2]));
            rect.Bottom = (int)Math.Round(Math.Min(r[1] + r[3], d[1] + d[3]));
            if (rect.Width < 16 || rect.Height < 9) throw new HelperError("bad_request", "\"rect\" must lie on its display.");

            Native.POINT before;
            bool known = Native.GetCursorPos(out before), pointed = false;
            running = true;
            try
            {
                if (stopped) throw Over();
                int[] last = Sign(rect, hidden);
                bool awake = false;
                for (int i = 0; i < stops.Count; i++)
                {
                    if (stopped) throw Over();
                    if (pid != 0) Hands.Stay(pid, own);
                    Dictionary<string, object> stop = stops[i];
                    object keys, x;
                    stop.TryGetValue("keys", out keys);
                    stop.TryGetValue("x", out x);
                    if (keys is IEnumerable && !(keys is string))
                    {
                        foreach (object k in (IEnumerable)keys)
                            if (k is string && ((string)k).Length > 0) Hands.Key((string)k);
                    }
                    else if (x != null)
                    {
                        int at = (int)Math.Round(Params.ToNumber(x, "x"));
                        pointed = true;
                        // The bar shows itself only once the pointer is there, and a press before that would play the video.
                        if (!awake) { Hands.PointTo(at - 3, y); Thread.Sleep(320); awake = true; }
                        if (stopped) throw Over();
                        Hands.PressAt(at, y, false);
                        Hands.PointTo((int)Math.Round(rest[0]), (int)Math.Round(rest[1]));
                    }

                    // The new picture has to be another one than before, and the same twice. A still scene gets a little less time.
                    int[] now = last;
                    int calm = 0;
                    Dictionary<string, object> shown = null;
                    Stopwatch from = Stopwatch.StartNew();
                    while (shown == null)
                    {
                        Thread.Sleep(16);
                        using (Bitmap part = Grab(rect, hidden))
                        {
                            int[] sign = Signature(part);
                            bool moved = Far(sign, last) > 3;
                            calm = Far(sign, now) < 1.2 ? calm + 1 : 0;
                            now = sign;
                            // Black all over is most likely a place that is still loading.
                            bool black = Dark(sign);
                            double spent = from.ElapsedMilliseconds / 1000.0;
                            bool enough = (moved && calm >= 2 && !black) || spent > (black ? 1.0 : moved ? 0.6 : 0.42) || stopped;
                            if (enough) shown = Small(part, 420);
                        }
                    }
                    last = now;
                    // Straight out, so the picture is there before the answer that ends the run.
                    Wire.EventNow(Wire.Obj("event", "film", "n", n, "i", i, "jpeg", shown["jpeg"], "w", shown["w"], "h", shown["h"], "sign", now));
                }
            }
            finally
            {
                running = false;
                if (pointed && known && !taken)
                {
                    try { Hands.PointTo(before.X, before.Y); }
                    catch (Exception) { }
                }
            }
            return Wire.Obj("count", stops.Count);
        }

        static Bitmap Grab(Native.RECT r, List<string> hidden)
        {
            Bitmap shot = new Bitmap(r.Width, r.Height, PixelFormat.Format32bppRgb);
            try
            {
                using (Graphics g = Graphics.FromImage(shot))
                    g.CopyFromScreen(r.Left, r.Top, 0, 0, new Size(r.Width, r.Height), CopyPixelOperation.SourceCopy);
                Eyes.Cover(shot, r, hidden);
                return shot;
            }
            catch (Exception e)
            {
                shot.Dispose();
                Wire.Log("film: " + e.Message);
                throw Blind();
            }
        }

        static int[] Sign(Native.RECT r, List<string> hidden)
        {
            using (Bitmap part = Grab(r, hidden)) return Signature(part);
        }

        // 16 by 9 gray points, row by row from the top: enough to tell two pictures apart.
        static int[] Signature(Bitmap part)
        {
            int[] sign = new int[16 * 9];
            using (Bitmap small = new Bitmap(16, 9, PixelFormat.Format24bppRgb))
            {
                using (Graphics g = Graphics.FromImage(small))
                {
                    g.CompositingMode = CompositingMode.SourceCopy;
                    g.InterpolationMode = InterpolationMode.HighQualityBilinear;
                    g.PixelOffsetMode = PixelOffsetMode.Half;
                    g.DrawImage(part, new Rectangle(0, 0, 16, 9), 0, 0, part.Width, part.Height, GraphicsUnit.Pixel);
                }
                BitmapData data = small.LockBits(new Rectangle(0, 0, 16, 9), ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
                try
                {
                    byte[] row = new byte[16 * 3];
                    for (int y = 0; y < 9; y++)
                    {
                        Marshal.Copy(new IntPtr(data.Scan0.ToInt64() + (long)y * data.Stride), row, 0, row.Length);
                        // Stored as blue, green, red.
                        for (int x = 0; x < 16; x++) sign[y * 16 + x] = (row[x * 3 + 2] * 30 + row[x * 3 + 1] * 59 + row[x * 3] * 11) / 100;
                    }
                }
                finally { small.UnlockBits(data); }
            }
            return sign;
        }

        // How far two pictures are apart, from 0 to 255.
        static double Far(int[] a, int[] b)
        {
            if (a == null || b == null || a.Length != b.Length || a.Length == 0) return 255;
            long sum = 0;
            for (int i = 0; i < a.Length; i++) sum += Math.Abs(a[i] - b[i]);
            return (double)sum / a.Length;
        }

        static bool Dark(int[] sign)
        {
            if (sign.Length == 0) return false;
            int[] sorted = (int[])sign.Clone();
            Array.Sort(sorted);
            return sorted[sorted.Length * 9 / 10] < 14;
        }

        // The picture itself, at most this wide.
        static Dictionary<string, object> Small(Bitmap part, int width)
        {
            double scale = Math.Min(1.0, (double)width / part.Width);
            if (scale >= 1.0) return Eyes.Jpeg(part, 0.8);
            int w = Math.Max(1, (int)Math.Round(part.Width * scale)), h = Math.Max(1, (int)Math.Round(part.Height * scale));
            using (Bitmap small = new Bitmap(w, h, PixelFormat.Format24bppRgb))
            {
                using (Graphics g = Graphics.FromImage(small))
                {
                    g.CompositingMode = CompositingMode.SourceCopy;
                    g.InterpolationMode = InterpolationMode.HighQualityBilinear;
                    g.PixelOffsetMode = PixelOffsetMode.Half;
                    g.DrawImage(part, new Rectangle(0, 0, w, h), 0, 0, part.Width, part.Height, GraphicsUnit.Pixel);
                }
                return Eyes.Jpeg(small, 0.8);
            }
        }
    }

    // ------------------------------------------------------------------ Dictation

    static class Speech
    {
        // One thread owns the recogniser, so start and stop always happen in order.
        static readonly BlockingCollection<Action> jobs = new BlockingCollection<Action>();
        static SpeechRecognitionEngine engine;
        static Timer levels;
        static ManualResetEvent finished;
        static volatile bool stopping;
        static volatile int level;

        public static void StartThread()
        {
            Thread t = new Thread(delegate()
            {
                foreach (Action job in jobs.GetConsumingEnumerable())
                {
                    try { job(); }
                    catch (Exception e) { Wire.Log("speech: " + e.Message); }
                }
            });
            t.IsBackground = true;
            t.Name = "speech";
            t.SetApartmentState(ApartmentState.MTA);
            t.Start();
        }

        public static void Begin(string locale)
        {
            CultureInfo culture;
            try { culture = locale.Length == 0 ? CultureInfo.CurrentUICulture : new CultureInfo(locale.Replace('_', '-')); }
            catch (CultureNotFoundException) { throw new HelperError("bad_request", "\"" + locale + "\" is not a language."); }
            jobs.Add(delegate { Open(culture); });
        }

        public static void End() { jobs.Add(Close); }

        // On exit the process is about to end, which frees the microphone.
        public static void Abandon()
        {
            Timer t = levels;
            if (t != null) t.Dispose();
        }

        static void Problem(string code, string message) { Wire.Event("speech_error", "code", code, "message", message); }

        static RecognizerInfo Pick(CultureInfo culture)
        {
            RecognizerInfo near = null;
            foreach (RecognizerInfo r in SpeechRecognitionEngine.InstalledRecognizers())
            {
                if (string.Equals(r.Culture.Name, culture.Name, StringComparison.OrdinalIgnoreCase)) return r;
                if (near == null && r.Culture.TwoLetterISOLanguageName == culture.TwoLetterISOLanguageName) near = r;
            }
            return near;
        }

        static void Open(CultureInfo culture)
        {
            Close();
            SpeechRecognitionEngine e = null;
            try
            {
                RecognizerInfo info = Pick(culture);
                if (info == null)
                {
                    Problem("not_found", "Windows has no speech recognition installed for " + culture.DisplayName + ".");
                    return;
                }
                e = new SpeechRecognitionEngine(info);
                e.LoadGrammar(new DictationGrammar());
                // People pause to think. The usual tenth of a second would cut their sentence in two.
                e.EndSilenceTimeout = TimeSpan.FromSeconds(1.2);
                e.EndSilenceTimeoutAmbiguous = TimeSpan.FromSeconds(1.8);
                try { e.SetInputToDefaultAudioDevice(); }
                catch (InvalidOperationException)
                {
                    Problem("permission", "No microphone is available. Check that one is connected and allowed in Windows privacy settings.");
                    e.Dispose();
                    return;
                }
                e.SpeechHypothesized += delegate(object s, SpeechHypothesizedEventArgs a) { Heard(s, a.Result, false); };
                e.SpeechRecognized += delegate(object s, SpeechRecognizedEventArgs a) { Heard(s, a.Result, true); };
                e.AudioLevelUpdated += delegate(object s, AudioLevelUpdatedEventArgs a) { level = a.AudioLevel; };
                e.RecognizeCompleted += Completed;
                finished = new ManualResetEvent(false);
                stopping = false;
                level = 0;
                engine = e;
                e.RecognizeAsync(RecognizeMode.Multiple);
                levels = new Timer(delegate { Wire.Event("speech_level", "level", Math.Round(Math.Min(100, Math.Max(0, level)) / 100.0, 2)); }, null, 100, 100);
            }
            catch (Exception error)
            {
                engine = null;
                if (e != null) e.Dispose();
                Problem("failed", error.Message);
            }
        }

        static void Heard(object sender, RecognitionResult result, bool final)
        {
            if (!ReferenceEquals(sender, engine) || result == null || string.IsNullOrEmpty(result.Text)) return;
            Wire.Event("speech", "text", result.Text, "final", final);
        }

        static void Completed(object sender, RecognizeCompletedEventArgs a)
        {
            if (!ReferenceEquals(sender, engine)) return;
            finished.Set();
            if (stopping) return;
            // Nobody asked it to end: the microphone went away or the recogniser broke.
            Problem("failed", a.Error != null ? a.Error.Message : "Listening ended because the microphone stopped.");
            jobs.Add(Close);
        }

        static void Close()
        {
            if (levels != null) { levels.Dispose(); levels = null; }
            SpeechRecognitionEngine e = engine;
            if (e == null) return;
            stopping = true;
            try
            {
                // Stop instead of cancel, so the words already spoken still arrive as a final phrase.
                e.RecognizeAsyncStop();
                if (!finished.WaitOne(1500)) e.RecognizeAsyncCancel();
            }
            catch (InvalidOperationException) { }
            engine = null;
            e.Dispose();
        }
    }
}
