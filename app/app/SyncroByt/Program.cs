using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Windows;
using System.Windows.Threading;
using SyncroByt.Core;
using SyncroByt.UI.Glass;
using Forms = System.Windows.Forms;

namespace SyncroByt;

public static class Program
{
    [STAThread]
    public static void Main(string[] args)
    {
        // carry settings and the licence over from the app's previous name, before anything reads them
        Core.Migrate.RunOnce();

        // the trial build runs as its own instance, so it can sit alongside a full SyncroByt without either
        // one swallowing the other through a shared single-instance mutex (same value as before for the real build)
#if TRIAL
        const string InstanceId = "SyncroByt_Trial";
        const string AppTitle = "SyncroByt";
#else
        const string InstanceId = "SyncroByt";
        const string AppTitle = "SyncroByt";
#endif
#if ENFORCE_INTEGRITY
        if (!Core.SecurityGuard.VerifyAll(includeBinary: true)) return;
#endif
#if !ENFORCE_INTEGRITY
        if (args.Length >= 1 && args[0] == "--monitors")
        {
            // developer tool: writes the screens and their monitor names to the log
            var names = Core.MonitorNames.Get();
            foreach (var s in System.Windows.Forms.Screen.AllScreens)
                Core.Log.Write($"Monitor {s.DeviceName}{(s.Primary ? " (main)" : "")} {s.Bounds.Width}x{s.Bounds.Height}: {(names.TryGetValue(s.DeviceName, out var n) ? n : "(no name)")}");
            return;
        }
#if TRIAL_TEST
        // test-only trial helpers (write the result to the file given as the last argument); never built into a release
        if (args.Length >= 2 && args[0] == "--trial-status")
        {
            var st = Core.TrialGate.Check();
            System.IO.File.WriteAllText(args[1], $"firstRunUtc={st.FirstRunUtc:o}\nexpired={st.Expired}\ndaysLeft={st.DaysLeft}\n");
            return;
        }
        if (args.Length >= 1 && args[0] == "--trial-reset")
        {
            Core.TrialGate.TestReset();
            if (args.Length >= 2) System.IO.File.WriteAllText(args[1], "reset\n");
            return;
        }
        if (args.Length >= 3 && args[0] == "--trial-seed")
        {
            Core.TrialGate.TestSeed(double.Parse(args[1], System.Globalization.CultureInfo.InvariantCulture));
            var st = Core.TrialGate.Check();
            System.IO.File.WriteAllText(args[2], $"seeded\nfirstRunUtc={st.FirstRunUtc:o}\nexpired={st.Expired}\ndaysLeft={st.DaysLeft}\n");
            return;
        }
#endif
        if (args.Length >= 3 && args[0] == "--update-check")
        {
            // developer tool: read a portal manifest and write what the app made of it, without any UI
            Core.Settings.ReadOnly = true;
            var probe = new Core.Settings { UpdateUrl = args[1] };
            var found = Core.Updates.CheckAsync(probe).GetAwaiter().GetResult();
            System.IO.File.WriteAllText(args[2], found == null
                ? "{\"result\":\"null\"}"
                : System.Text.Json.JsonSerializer.Serialize(new
                {
                    result = "ok",
                    current = Core.Updates.Current.ToString(),
                    found.Version,
                    found.Url,
                    found.Size,
                    newer = Core.Updates.IsNewer(found),
                    required = Core.Updates.IsRequired(found),
                }, new System.Text.Json.JsonSerializerOptions { WriteIndented = true }));
            return;
        }
        if (args.Length >= 3 && args[0] == "--update-download")
        {
            // developer tool: full check + download + hash verification, result written to a file
            Core.Settings.ReadOnly = true;
            var probe = new Core.Settings { UpdateUrl = args[1] };
            string report;
            try
            {
                var info = Core.Updates.CheckAsync(probe).GetAwaiter().GetResult();
                if (info == null) report = "{\"result\":\"manifest-null\"}";
                else
                {
                    string file = Core.Updates.DownloadAsync(info, null, default).GetAwaiter().GetResult();
                    report = System.Text.Json.JsonSerializer.Serialize(new
                    {
                        result = "ok",
                        file,
                        info.Version,
                        size = new System.IO.FileInfo(file).Length,
                    }, new System.Text.Json.JsonSerializerOptions { WriteIndented = true });
                }
            }
            catch (Exception ex)
            {
                report = System.Text.Json.JsonSerializer.Serialize(new { result = "error", message = ex.Message });
            }
            System.IO.File.WriteAllText(args[2], report);
            return;
        }
        if (args.Length >= 2 && args[0] == "--preview-styles")
        {
            var papp = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
            papp.Startup += async (_, _) => { try { await Overlay.Preview.RunAsync(args[1]); } finally { papp.Shutdown(); } };
            papp.Run();
            return;
        }
        if (args.Length >= 2 && args[0] == "--preview-splash")
        {
            // renders the launch card at a few moments into PNGs (for checking the animation)
            var sapp = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
            sapp.Startup += (_, _) =>
            {
                double t = 0; UI.Splash.Clock = () => t;
                var s = new UI.Splash();
                var root = (System.Windows.FrameworkElement)s.Content; s.Content = null;
                int sw = (int)s.Width, sh = (int)s.Height;
                foreach (var at in new[] { 0.15, 0.4, 0.7, 0.95, 1.2, 1.5, 1.9, 2.5, 2.7 })
                {
                    for (; t < at; t += 1 / 60.0) s.Tick(null, EventArgs.Empty);
                    var host = new System.Windows.Controls.Grid { Width = sw, Height = sh, Background = new System.Windows.Media.SolidColorBrush(System.Windows.Media.Color.FromRgb(0x30, 0x34, 0x3A)) };
                    host.Children.Add(root);
                    host.Measure(new Size(sw, sh)); host.Arrange(new Rect(0, 0, sw, sh)); host.UpdateLayout();
                    var bmp = new System.Windows.Media.Imaging.RenderTargetBitmap(sw, sh, 96, 96, System.Windows.Media.PixelFormats.Pbgra32);
                    bmp.Render(host); host.Children.Clear();
                    var enc = new System.Windows.Media.Imaging.PngBitmapEncoder(); enc.Frames.Add(System.Windows.Media.Imaging.BitmapFrame.Create(bmp));
                    using var fs = System.IO.File.Create(System.IO.Path.Combine(args[1], $"splash_{at:0.00}.png")); enc.Save(fs);
                }
                sapp.Shutdown();
            };
            sapp.Run();
            return;
        }
        if (args.Length >= 4 && args[0] == "--preview-page")
        {
            // renders a page of the app's window for a style into a PNG, off-screen: --preview-page <folder> <page> <style> [scrolled down by] [size, such as 1920x1080]
            Core.Settings.ReadOnly = true;
            Environment.SetEnvironmentVariable("SYNCROBYT_START_PAGE", args[2]);
            var wapp = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
            wapp.Startup += async (_, _) =>
            {
                var engine = new Engine(new Core.Settings { Style = args[3] });
                EngineConfig.Engine = engine;
                var win = new ControlCenter(new Host(engine)) { WindowStartupLocation = WindowStartupLocation.Manual, Left = -6000, Top = 0, ShowInTaskbar = false, ShowActivated = false };
                if (args.Length >= 6 && args[5].Split('x') is { Length: 2 } size) { win.Width = double.Parse(size[0]); win.Height = double.Parse(size[1]); }
                win.Show();
                await System.Threading.Tasks.Task.Delay(4200);
                var root = (System.Windows.FrameworkElement)win.Content;
                if (args.Length >= 5 && double.TryParse(args[4], out double down))
                {
                    static System.Windows.Controls.ScrollViewer? Tallest(DependencyObject o)
                    {
                        var best = o as System.Windows.Controls.ScrollViewer;
                        for (int i = 0; i < System.Windows.Media.VisualTreeHelper.GetChildrenCount(o); i++)
                            if (Tallest(System.Windows.Media.VisualTreeHelper.GetChild(o, i)) is { } s && (best == null || s.ExtentHeight > best.ExtentHeight)) best = s;
                        return best;
                    }
                    Tallest(root)?.ScrollToVerticalOffset(down);
                    await System.Threading.Tasks.Task.Delay(400);
                }
                var bmp = new System.Windows.Media.Imaging.RenderTargetBitmap((int)root.ActualWidth, (int)root.ActualHeight, 96, 96, System.Windows.Media.PixelFormats.Pbgra32);
                bmp.Render(root);
                var enc = new System.Windows.Media.Imaging.PngBitmapEncoder(); enc.Frames.Add(System.Windows.Media.Imaging.BitmapFrame.Create(bmp));
                using (var fs = System.IO.File.Create(System.IO.Path.Combine(args[1], $"page_{args[2]}_{args[3].Replace(' ', '_')}{(args.Length >= 5 ? "_" + args[4] : "")}.png"))) enc.Save(fs);
                wapp.Shutdown();
            };
            wapp.Run();
            return;
        }
        if (args.Length >= 3 && args[0] == "--bench")
        {
            // for measuring the cost of a style: really runs it on every screen (all but invisible, behind every window) with
            // a made-up song and your own look, for so many seconds: --bench <style> <seconds> [lyrics | window | both | close] [page]
            // (window = the app's window, off-screen; close = both, but the window is closed after 8 seconds). Nothing is saved.
            Core.Settings.ReadOnly = true;
            Overlay.OverlayWindow.WindowAlpha = 1;
            string mode = args.Length >= 4 ? args[3] : "lyrics";
            if (args.Length >= 5) Environment.SetEnvironmentVariable("SYNCROBYT_START_PAGE", args[4]);
            var bapp = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
            bapp.Startup += async (_, _) =>
            {
                var bs = Settings.Load();
                bs.Style = args[1]; bs.BehindApps = true; bs.OnTopOfEverything = false; bs.KeepScreenAwake = false; bs.ShowLyrics = mode != "window"; bs.DisabledDisplays.Clear();
                var engine = new Engine(bs) { Demo = Overlay.Preview.BenchSong() };
                EngineConfig.Engine = engine;
                await engine.StartAsync();
                if (mode != "lyrics")
                {
                    var win = new ControlCenter(new Host(engine)) { WindowStartupLocation = WindowStartupLocation.Manual, Left = -6000, Top = 0, ShowInTaskbar = false, ShowActivated = false };
                    win.Show();
                    if (mode == "close") _ = win.Dispatcher.BeginInvoke(async () => { await System.Threading.Tasks.Task.Delay(8000); win.Close(); });
                }
                await System.Threading.Tasks.Task.Delay(TimeSpan.FromSeconds(double.Parse(args[2], System.Globalization.CultureInfo.InvariantCulture)));
                engine.Shutdown(); bapp.Shutdown();
            };
            bapp.Run();
            return;
        }
        if (args.Length >= 2 && args[0] == "--ui-speed")
        {
            // measures how quickly the app's window answers, into a text file: --ui-speed <file> [style] (see SpeedTest)
            Core.Settings.ReadOnly = true;
            var uapp = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
            uapp.Startup += async (_, _) =>
            {
                var us = Settings.Load();
                if (args.Length >= 3) us.Style = args[2];
                us.ShowLyrics = false;
                var engine = new Engine(us);
                EngineConfig.Engine = engine;
                try { await UI.SpeedTest.Run(new ControlCenter(new Host(engine)), args[1]); }
                catch (Exception e) { System.IO.File.WriteAllText(args[1], e.ToString()); }
                uapp.Shutdown();
            };
            uapp.Run();
            return;
        }
        if (args.Length >= 2 && args[0] == "--preview-menu")
        {
            // renders the tray menu (no hover, a hovered switch row, the hovered quit row) into PNGs
            _ = new Application();   // registers pack:// so the logo loads
            var items = new List<GlassItem>
            {
                new() { Text = "Open SyncroByt", Glyph = '' },
                new() { Separator = true },
                new() { Text = "Show lyrics", Glyph = '', IsOn = () => true },
                new() { Text = "Lyrics behind apps", Glyph = '', IsOn = () => false },
                new() { Text = "Start with Windows", Glyph = '', IsOn = () => true },
                new() { Separator = true },
                new() { Text = "Glow", Glyph = '', IsOn = () => true },
                new() { Separator = true },
                new() { Text = "Quit SyncroByt", Glyph = '', Danger = true },
            };
            var area = new System.Drawing.Rectangle(1500, 420, 360, 600);
            foreach (var (hover, name) in new[] { (-1, "menu_idle"), (0, "menu_open"), (3, "menu_switch"), (8, "menu_quit") })
                GlassMenu.RenderPreview(items, "Brooklyn Baby", area, System.IO.Path.Combine(args[1], name + ".png"), hover);
            return;
        }
#endif
        if (args.Contains("--quit"))
        {
            // the uninstaller asks a running SyncroByt to close itself
            try { if (EventWaitHandle.TryOpenExisting(InstanceId + "_Quit", out var q)) using (q) q.Set(); } catch { }
            return;
        }
        bool fromStartup = args.Contains("--startup");
        bool relaunchAfterExit = false;
        {
            using var mutex = new Mutex(true, InstanceId + "_SingleInstance", out bool first);
            using var showSignal = new EventWaitHandle(false, EventResetMode.AutoReset, InstanceId + "_Show");
            using var quitSignal = new EventWaitHandle(false, EventResetMode.AutoReset, InstanceId + "_Quit");
            if (!first) { showSignal.Set(); return; }   // already running: just open its window

        var app = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
        AppDomain.CurrentDomain.UnhandledException += (_, e) =>
            Core.Log.Write("Unhandled: " + (e.ExceptionObject is Exception ex ? ex.Message : e.ExceptionObject));
        System.Threading.Tasks.TaskScheduler.UnobservedTaskException += (_, e) =>
        {
            Core.Log.Write("TaskError: " + e.Exception.GetBaseException().Message);
            e.SetObserved();
        };
        app.DispatcherUnhandledException += (_, e) =>
        {
            Core.Log.Write("UiError: " + e.Exception.Message);
            e.Handled = true;
        };
        app.Startup += async (_, _) =>
        {
#if ENFORCE_INTEGRITY
            if (!Core.SecurityGuard.VerifyAll(includeBinary: true)) { app.Shutdown(); return; }
#endif
            // Every edition requires a signed-in licensed account before any app UI or service starts.
            bool signedInNow = false;
            if (!await SignInWindow.TryRestoreSessionAsync())
            {
                if (new SignInWindow().ShowDialog() != true) { app.Shutdown(); return; }
                if (!SignInWindow.IsAccountLicensed) { app.Shutdown(); return; }
                signedInNow = true;
            }
#if TRIAL
            var trial = Core.TrialGate.Check();
            if (trial.Expired)
            {
                string msg = trial.Tampered
                    ? $"Your {AppTitle} trial could not be verified on this device (system clock or trial data mismatch).\n\nPlease get the full version to continue using {AppTitle}."
                    : $"Your {Core.TrialGate.Days}-day {AppTitle} trial has ended on this device.\n\nEach device is eligible for one 14-day trial. To keep using {AppTitle}, please get the full version.";
                MessageBox.Show(msg, $"{AppTitle} trial", MessageBoxButton.OK, MessageBoxImage.Information);
                app.Shutdown();
                return;
            }
            string trayText = $"{AppTitle} — Trial · {trial.DaysLeft} day{(trial.DaysLeft == 1 ? "" : "s")} left";
#else
            string trayText = AppTitle;
#endif

            var settings = Settings.Load();
            if (args.Contains("--install")) Core.Startup.TakeOverOldEntry();   // only once SyncroByt is installed, never from a test build
            else Core.Startup.RenameOwnEntry();                                 // its own "start with Windows" entry, by its new name
            var engine = new Engine(settings);
            EngineConfig.Engine = engine;
            var host = new Host(engine);

            var tray = new Forms.NotifyIcon
            {
                Icon = new System.Drawing.Icon(Application.GetResourceStream(new Uri("pack://application:,,,/Assets/syncrobyt.ico")).Stream),
                Text = trayText, Visible = true,
            };
            tray.MouseClick += (_, e) => { if (e.Button == Forms.MouseButtons.Left) host.ShowWindow(); };
            tray.MouseUp += (_, e) => { if (e.Button == Forms.MouseButtons.Right) host.ShowMenu(); };
            bool exiting = false;
            DispatcherTimer? sessionTimer = null;
            host.Quit = () =>
            {
                if (exiting) return;
                exiting = true;
                sessionTimer?.Stop();
                tray.Visible = false;
                tray.Dispose();
                engine.Shutdown();
                app.Shutdown();
            };
            host.OnSignOut = () =>
            {
                if (exiting) return;
                exiting = true;
                sessionTimer?.Stop();
                SignInWindow.SignOut();
                relaunchAfterExit = true;
                tray.Visible = false;
                tray.Dispose();
                engine.Shutdown();
                app.Shutdown();
            };
            host.OnKickedOut = () =>
            {
                if (exiting) return;
                exiting = true;
                sessionTimer?.Stop();
                relaunchAfterExit = true;
                tray.Visible = false;
                tray.Dispose();
                engine.Shutdown();
                app.Shutdown();
            };

#if TRIAL
            // non-blocking online UTC cross-check + periodic local re-verification every 5 minutes
            Core.TrialGate.StartNetworkTimeCheck(() =>
            {
                Dispatcher.CurrentDispatcher.BeginInvoke(() =>
                {
                    MessageBox.Show(
                        $"Your {Core.TrialGate.Days}-day {AppTitle} trial has ended or clock tampering was detected.\n\nTo keep using {AppTitle}, please get the full version.",
                        $"{AppTitle} trial", MessageBoxButton.OK, MessageBoxImage.Information);
                    host.Quit();
                });
            });
            var trialTimer = new DispatcherTimer { Interval = TimeSpan.FromMinutes(5) };
            trialTimer.Tick += (_, _) =>
            {
                var st = Core.TrialGate.Check();
                if (!st.Expired)
                {
                    tray.Text = $"{AppTitle} — Trial · {st.DaysLeft} day{(st.DaysLeft == 1 ? "" : "s")} left";
                    return;
                }
                trialTimer.Stop();
                MessageBox.Show(
                    $"Your {Core.TrialGate.Days}-day {AppTitle} trial has ended.\n\n" +
                    $"Thanks for trying {AppTitle}! To keep using it, please get the full version.",
                    $"{AppTitle} trial", MessageBoxButton.OK, MessageBoxImage.Information);
                host.Quit();
            };
            trialTimer.Start();
#endif
            Core.SecurityGuard.StartWatchdog(() => SignInWindow.IsAccountLicensed);

            bool checkingSession = false;
            sessionTimer = new DispatcherTimer { Interval = TimeSpan.FromSeconds(20) };
            sessionTimer.Tick += async (_, _) =>
            {
                if (checkingSession || exiting) return;
                checkingSession = true;
                try
                {
                    if (!await SignInWindow.IsSessionStillValidAsync())
                    {
                        sessionTimer.Stop();
                        host.TerminateForKickOut();
                    }
                }
                finally
                {
                    checkingSession = false;
                }
            };
            sessionTimer.Start();

            var hotkey = new Hotkey(() => { bool behind = !(settings.BehindApps && !settings.OnTopOfEverything); settings.BehindApps = behind; if (behind) settings.OnTopOfEverything = false; settings.Save(); });
            app.Exit += (_, _) => { hotkey.Dispose(); KeepAwake.Set(false); };
            var dispatcher = Dispatcher.CurrentDispatcher;
            new Thread(() => { while (showSignal.WaitOne()) dispatcher.BeginInvoke(host.ShowWindow); }) { IsBackground = true }.Start();
            new Thread(() => { if (quitSignal.WaitOne()) dispatcher.BeginInvoke(() => host.Quit()); }) { IsBackground = true }.Start();

            // opened by hand: the "by AICE" card first (when enabled in settings), then the app's window
            System.Threading.Tasks.TaskCompletionSource? splashDone = null;
            if (!fromStartup && settings.ShowSplash)
            {
                splashDone = new();
                var splash = new UI.Splash();
                splash.Finished += () => splashDone.TrySetResult();
                splash.Show();
            }
            await engine.StartAsync();
            // build the tray menu once in the background, so the first right-click opens it straight away
            _ = dispatcher.BeginInvoke(UI.Glass.GlassMenu.WarmUp, DispatcherPriority.ApplicationIdle);
            if (splashDone != null) { await splashDone.Task; host.ShowWindow(); }
            else if (!fromStartup || signedInNow) { host.ShowWindow(); }

            // update portal: one quiet check a day, after the window is up; never blocks start-up
            _ = dispatcher.BeginInvoke(new Action(async () => await UI.UpdateWindow.AutoCheckAsync(settings)), DispatcherPriority.ApplicationIdle);
        };
            app.Run();
        }
        if (relaunchAfterExit && Environment.ProcessPath is { Length: > 0 } exePath)
        {
            try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(exePath) { UseShellExecute = true }); } catch { }
        }
    }
}

/// <summary>Connects the window and tray menu to the engine.</summary>
sealed class Host : IHost
{
    readonly Engine _engine;
    ControlCenter? _window;
    GlassMenu? _menu;
    public Action Quit = () => { };
    public Action OnSignOut = () => { };
    public Action OnKickedOut = () => { };

    public Host(Engine engine) { _engine = engine; }

    public bool BehindApps { get => _engine.Settings.BehindApps; set { var s = _engine.Settings; s.BehindApps = value; if (value) s.OnTopOfEverything = false; s.Save(); } }
    public bool OnTopOfEverything { get => _engine.Settings.OnTopOfEverything; set { var s = _engine.Settings; s.OnTopOfEverything = value; if (value) s.BehindApps = false; s.Save(); } }
    public bool StartWithWindows { get => Core.Startup.IsEnabled; set => Core.Startup.Set(value); }
    public bool LyricsHidden { get => !_engine.Settings.ShowLyrics; set { _engine.Settings.ShowLyrics = !value; _engine.Settings.Save(); } }
    public void ApplyEngineConfig(EngineConfig cfg) => _engine.Settings.Save();   // live: the engine reacts to the change immediately

    public IReadOnlyList<(string id, string name, string detail)> Displays()
    {
        // each screen by its monitor's own name (two of the same model get a number), with which display it is underneath
        var names = Core.MonitorNames.Get();
        var screens = Forms.Screen.AllScreens;
        var list = screens.Select((s, i) => (s, i, name: names.TryGetValue(s.DeviceName, out var n) ? n : $"Display {i + 1}")).ToList();
        return list.Select(x =>
        {
            string name = list.Count(y => y.name == x.name) > 1 ? $"{x.name} ({list.Where(y => y.name == x.name).ToList().IndexOf(x) + 1})" : x.name;
            string detail = $"Display {x.i + 1}{(x.s.Primary ? " · main" : "")} · {x.s.Bounds.Width}×{x.s.Bounds.Height}";
            return (x.s.DeviceName, name, detail);
        }).ToList();
    }

    public void ShowWindow()
    {
        if (_window == null)
        {
            _window = new ControlCenter(this);
            _window.Closed += (_, _) => _window = null;
            _window.Show();
        }
        if (_window.WindowState == WindowState.Minimized) _window.WindowState = WindowState.Normal;
        _window.Topmost = true;
        _window.Activate();
        _window.Topmost = false;
    }

    public void SignOut()
    {
        _menu?.Close();
        _window?.Close();
        OnSignOut();
    }

    public void TerminateForKickOut()
    {
        _menu?.Close();
        _window?.Close();
        OnKickedOut();
    }

    public void OpenActivationSettings()
    {
        SignInWindow.ShowActivationSettingsDialog(SignOut);
    }

    public void ShowMenu()
    {
        _menu?.Close();
        var s = _engine.Settings;
        string lang = s.Language;
        var items = new List<GlassItem>
        {
            new() { Text = Strings.T("tray_open", lang), Glyph = '', Click = ShowWindow },
            new() { Separator = true },
            new() { Text = Strings.T("show_lyrics", lang), Glyph = '', IsOn = () => s.ShowLyrics, Click = () => { s.ShowLyrics = !s.ShowLyrics; s.Save(); } },
            new() { Text = Strings.T("behind_apps", lang), Glyph = '', IsOn = () => s.BehindApps && !s.OnTopOfEverything, Click = () => BehindApps = !(s.BehindApps && !s.OnTopOfEverything) },
            new() { Text = Strings.T("on_top", lang), Glyph = '', IsOn = () => s.OnTopOfEverything, Click = () => OnTopOfEverything = !s.OnTopOfEverything },
            new() { Text = Strings.T("start_win", lang), Glyph = '', IsOn = () => Core.Startup.IsEnabled, Click = () => Core.Startup.Set(!Core.Startup.IsEnabled) },
        };
        // pinned styles: switch with one click
        if (s.PinnedStyles.Count > 0)
        {
            items.Add(new GlassItem { Separator = true });
            foreach (var name in s.PinnedStyles)
                items.Add(new GlassItem { Text = name, Glyph = '', IsOn = () => s.Style == name, Click = () => { s.Style = name; s.Save(); } });
        }
        items.Add(new GlassItem { Separator = true });
        items.Add(new GlassItem { Text = "Check for updates", Glyph = '\uE895', Click = () => _ = UI.UpdateWindow.CheckNowAsync(s) });
        items.Add(new GlassItem { Text = "Activation & Account", Glyph = '\uE8D7', Click = OpenActivationSettings });
        items.Add(new GlassItem { Text = "Sign out", Glyph = '\uF3B1', Click = SignOut });
        items.Add(new GlassItem { Separator = true });
        items.Add(new GlassItem { Text = Strings.T("tray_quit", lang), Glyph = '', Danger = true, Click = Quit });
        var sub = !s.ShowLyrics ? "Lyrics hidden" : _engine.Player.Current is { } t ? $"{t.Title}" : "Waiting for music";
        _menu = new GlassMenu(items, sub);
        _menu.FormClosed += (_, _) => _menu = null;
        _menu.ShowAt(Forms.Cursor.Position);
    }
}

/// <summary>Global Ctrl+Alt+L: lyrics on top / behind apps.</summary>
sealed class Hotkey : Forms.NativeWindow, IDisposable
{
    readonly Action _onPress;
    public Hotkey(Action onPress) { _onPress = onPress; CreateHandle(new Forms.CreateParams()); RegisterHotKey(Handle, 1, 0x2 | 0x1 | 0x4000, (uint)Forms.Keys.L); }
    protected override void WndProc(ref Forms.Message m) { if (m.Msg == 0x0312) _onPress(); base.WndProc(ref m); }
    public void Dispose() { UnregisterHotKey(Handle, 1); DestroyHandle(); }
    [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr h, int id, uint mods, uint vk);
    [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr h, int id);
}
