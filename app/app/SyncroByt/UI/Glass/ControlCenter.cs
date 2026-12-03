using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using SyncroByt.Overlay.Styles;
using W = System.Windows;
using WC = System.Windows.Controls;
using WM = System.Windows.Media;
using WI = System.Windows.Input;
using WMI = System.Windows.Media.Imaging;
using WA = System.Windows.Media.Animation;
using WS = System.Windows.Shapes;
using static SyncroByt.UI.Glass.GlassKit;

namespace SyncroByt.UI.Glass;

/// <summary>What the Control Center needs from the rest of SyncroByt.</summary>
internal interface IHost
{
    bool BehindApps { get; set; }
    /// <summary>Lyrics above everything, games and always-on-top apps included.</summary>
    bool OnTopOfEverything { get; set; }
    bool StartWithWindows { get; set; }
    bool LyricsHidden { get; set; }
    /// <summary>Apply edited engine settings: the engine is restarted with the new file.</summary>
    void ApplyEngineConfig(EngineConfig cfg);
    /// <summary>The connected screens: their id, the monitor's own name, and which display it is (number, main, size).</summary>
    IReadOnlyList<(string id, string name, string detail)> Displays();
    /// <summary>Sign out the current account on this device and relaunch into SignInWindow.</summary>
    void SignOut();
}

/// <summary>SyncroByt's own window, in liquid glass, with the navigation on the left.</summary>
internal sealed class ControlCenter : W.Window
{
    readonly IHost _host;
    EngineConfig _cfg = EngineConfig.Load();
    readonly WC.Grid _content = new();
    readonly WC.TextBlock _title = Text("", 30, Ink, W.FontWeights.SemiBold), _subtitle = Text("", 13.5, Muted);
    readonly List<(string key, WC.Grid item)> _nav = new();
    string _page = "styles";
    WC.ScrollViewer? _scroll;
    // overlay changes from a drag are coalesced: the window preview follows live, the overlay re-lays-out ~150 ms
    // after you pause (or on release), so dragging never rebuilds the lyrics every frame
    readonly System.Windows.Threading.DispatcherTimer _commit = new() { Interval = TimeSpan.FromMilliseconds(150) };
    Action? _pending;
    void CommitLater(Action apply) { _pending = apply; _commit.Stop(); _commit.Start(); }
    void CommitNow() { _commit.Stop(); var p = _pending; _pending = null; p?.Invoke(); }

    const int Wd = 1180, Hd = 760;
    // Windows 11 (build 22000+) supports native hardware DWM rounded corners (8px) with zero frame bleed;
    // Windows 10 uses crisp flush dark edges (0px) so no translucent/bright DWM corner artifacts ever appear.
    static readonly bool IsWin11 = Environment.OSVersion.Version.Build >= 22000;
    static readonly double Radius = IsWin11 ? 8 : 0;
    const string AppBrand = "SyncroByt";
    readonly WC.Grid _root = new() { ClipToBounds = true };
    readonly WC.Border _bgLayer = new();
    readonly WC.Border _outline = new() { BorderThickness = new W.Thickness(1), BorderBrush = B(28, 255, 255, 255), IsHitTestVisible = false, CornerRadius = new W.CornerRadius(Radius) };
    bool _full, _closing;
    WC.TextBlock? _fullGlyph;

    public ControlCenter(IHost host)
    {
        _host = host;
        _commit.Tick += (_, _) => CommitNow();
        Title = AppBrand;
        Width = Wd; Height = Hd; MinWidth = 960; MinHeight = 640;
        // Native GPU-accelerated Windows app window:
        // - GlassFrameThickness=(0,0,0,1) enables native DWM drop shadow + native silky minimize/restore/maximize zoom
        //   animations WITHOUT Windows 10 full-glass light bleed or ugly corner artifacts.
        // - CaptionHeight=54 makes the top bar a true OS titlebar (native zero-lag dragging, Aero Snap, drag-to-unmaximize).
        WindowStyle = W.WindowStyle.SingleBorderWindow;
        AllowsTransparency = false;
        Background = B(WM.Color.FromRgb(0x09, 0x09, 0x0B));
        ResizeMode = W.ResizeMode.CanResize;
        WindowStartupLocation = W.WindowStartupLocation.CenterScreen;
        FontFamily = UiFont;
        System.Windows.Shell.WindowChrome.SetWindowChrome(this, _chrome);
        try { Icon = WMI.BitmapFrame.Create(new Uri("pack://application:,,,/Assets/syncrobyt.ico")); } catch { }
        var wa = W.SystemParameters.WorkArea;
        if (Width > wa.Width - 40) Width = Math.Max(MinWidth, wa.Width - 40);
        if (Height > wa.Height - 40) Height = Math.Max(MinHeight, wa.Height - 40);
        Content = Build();
        Show(Environment.GetEnvironmentVariable("SYNCROBYT_START_PAGE") ?? "styles");
        EngineConfig.Engine.Settings.Changed += FollowStyle;
        SyncroByt.Core.MemoryTrim.Hold = true;

        SourceInitialized += (_, _) =>
        {
            var hwnd = new W.Interop.WindowInteropHelper(this).Handle;
            if (W.Interop.HwndSource.FromHwnd(hwnd) is W.Interop.HwndSource src)
                src.AddHook(WndProc);
            try
            {
                int dark = 1;
                DwmSetWindowAttribute(hwnd, 20 /*DWMWA_USE_IMMERSIVE_DARK_MODE*/, ref dark, sizeof(int));
                if (IsWin11)
                {
                    int round = 2; // DWMWCP_ROUND
                    DwmSetWindowAttribute(hwnd, 33 /*DWMWA_WINDOW_CORNER_PREFERENCE*/, ref round, sizeof(int));
                    int borderCol = 0x00242028;
                    DwmSetWindowAttribute(hwnd, 34 /*DWMWA_BORDER_COLOR*/, ref borderCol, sizeof(int));
                }
            }
            catch { }
        };

        Loaded += (_, _) =>
        {
            if (Environment.GetEnvironmentVariable("SYNCROBYT_FULLSCREEN") == "1") ToggleFull();
            if (Environment.GetEnvironmentVariable("SYNCROBYT_STYLE_MENU") == "1" && _styleChip != null) Dispatcher.BeginInvoke(() => OpenStyleMenu(_styleChip), System.Windows.Threading.DispatcherPriority.ContextIdle);
        };
        // Pause ambient glow loops when the window is in the background so it uses ~0% GPU when unfocused
        Deactivated += (_, _) => { foreach (var c in _loops) c.Controller?.Pause(); };
        Activated += (_, _) => { if (WindowState != W.WindowState.Minimized) foreach (var c in _loops) c.Controller?.Resume(); };
        Closed += (_, _) =>
        {
            EngineConfig.Engine.Settings.Changed -= FollowStyle;
            foreach (var (target, prop) in _forever) target.BeginAnimation(prop, null);
            _forever.Clear();
            StylePreview.Paused = false;
            foreach (var c in _loops) c.Controller?.Stop();
            _loops.Clear(); _eqClock.Clear();
            _npTimer?.Stop(); _commit.Stop();
            StyleArt.Release();
            SyncroByt.Core.MemoryTrim.Hold = false;
            SyncroByt.Core.MemoryTrim.Soon(40);
        };
        KeyDown += (_, e) =>
        {
            if (e.Key == WI.Key.F11) ToggleFull();
            else if (e.Key == WI.Key.Escape) { if (_full) ToggleFull(); else AnimatedClose(); }
        };
        StateChanged += (_, _) =>
        {
            bool isMin = WindowState == W.WindowState.Minimized;
            bool isMax = WindowState == W.WindowState.Maximized;
            _full = isMax;
            _chrome.ResizeBorderThickness = isMax ? new W.Thickness(0) : new W.Thickness(6);
            // Compensate for Windows' off-screen resize frame when maximized so edges & caption buttons never clip
            _root.Margin = isMax ? new W.Thickness(8) : new W.Thickness(0);
            if (_fullGlyph != null) _fullGlyph.Text = (_full ? '\uE73F' : '\uE740').ToString();
            UpdateCorners();

            SyncroByt.Core.MemoryTrim.Hold = !isMin;
            if (isMin)
            {
                PauseAnimations(true);
                _npTimer?.Stop();
                SyncroByt.Core.MemoryTrim.Soon(40);
            }
            else
            {
                PauseAnimations(false);
                _npTimer?.Start();
            }
        };
    }

    readonly System.Windows.Shell.WindowChrome _chrome = new()
    {
        CaptionHeight = 54, ResizeBorderThickness = new W.Thickness(6), GlassFrameThickness = new W.Thickness(0, 0, 0, 1),
        CornerRadius = new W.CornerRadius(0), UseAeroCaptionButtons = false,
    };

    void PauseAnimations(bool pause)
    {
        StylePreview.Paused = pause;
        foreach (var c in _loops)
        {
            if (pause) c.Controller?.Pause();
            else c.Controller?.Resume();
        }
    }

    IntPtr WndProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
    {
        const int WM_ERASEBKGND = 0x0014;
        const int WM_GETMINMAXINFO = 0x0024;
        const int WM_ENTERSIZEMOVE = 0x0231;
        const int WM_EXITSIZEMOVE = 0x0232;

        switch (msg)
        {
            case WM_ERASEBKGND:
                handled = true;
                return (IntPtr)1;

            case WM_GETMINMAXINFO:
                WmGetMinMaxInfo(hwnd, lParam);
                handled = true;
                return IntPtr.Zero;

            case WM_ENTERSIZEMOVE:
                PauseAnimations(true);
                break;

            case WM_EXITSIZEMOVE:
                PauseAnimations(false);
                break;
        }
        return IntPtr.Zero;
    }

    void WmGetMinMaxInfo(IntPtr hwnd, IntPtr lParam)
    {
        var mmi = Marshal.PtrToStructure<MINMAXINFO>(lParam);
        var monitor = MonitorFromWindow(hwnd, 2 /*MONITOR_DEFAULTTONEAREST*/);
        if (monitor != IntPtr.Zero)
        {
            var mi = new MONITORINFO { cbSize = Marshal.SizeOf<MONITORINFO>() };
            if (GetMonitorInfo(monitor, ref mi))
            {
                var work = mi.rcWork;
                var mon = mi.rcMonitor;
                mmi.ptMaxPosition.X = Math.Abs(work.Left - mon.Left);
                mmi.ptMaxPosition.Y = Math.Abs(work.Top - mon.Top);
                mmi.ptMaxSize.X = Math.Abs(work.Right - work.Left);
                mmi.ptMaxSize.Y = Math.Abs(work.Bottom - work.Top);
            }
        }
        var dpi = WM.VisualTreeHelper.GetDpi(this);
        mmi.ptMinTrackSize.X = (int)Math.Ceiling(MinWidth * dpi.DpiScaleX);
        mmi.ptMinTrackSize.Y = (int)Math.Ceiling(MinHeight * dpi.DpiScaleY);
        Marshal.StructureToPtr(mmi, lParam, true);
    }

    /// <summary>Native GPU-accelerated Windows DWM minimize animation.</summary>
    void AnimatedMinimize()
    {
        if (_closing) return;
        W.SystemCommands.MinimizeWindow(this);
    }

    /// <summary>Engine settings changed here: save them (the engine already follows the values live).</summary>
    void Changed() { _host.ApplyEngineConfig(_cfg); RefreshBadges(); }

    void AnimatedClose()
    {
        if (_closing) return;
        _closing = true;
        Close();
    }

    /// <summary>Native GPU-accelerated maximize / restore (F11, maximize button, double-click top bar, or Aero Snap).</summary>
    void ToggleFull()
    {
        if (_closing || WindowState == W.WindowState.Minimized) return;
        if (WindowState == W.WindowState.Maximized)
            W.SystemCommands.RestoreWindow(this);
        else
            W.SystemCommands.MaximizeWindow(this);
    }

    void UpdateCorners()
    {
        double r = _full ? 0 : Radius;
        _bgLayer.CornerRadius = new W.CornerRadius(r);
        _outline.CornerRadius = new W.CornerRadius(r);
        _outline.Visibility = _full ? W.Visibility.Collapsed : W.Visibility.Visible;
        _root.Clip = null;
    }

    W.UIElement Build()
    {
        // the window: near-black, with subtle contained purple glow and crisp edge
        _root.SizeChanged += (_, _) => UpdateCorners();
        var bgGrad = new WM.LinearGradientBrush(WM.Color.FromRgb(0x0D, 0x0D, 0x10), WM.Color.FromRgb(0x06, 0x06, 0x08), 90);
        bgGrad.Freeze();
        _bgLayer.Background = bgGrad;
        _bgLayer.CornerRadius = new W.CornerRadius(Radius);
        _root.Children.Add(_bgLayer);
        _root.Children.Add(Lights());

        var layout = new WC.Grid { Margin = new W.Thickness(14) };
        layout.ColumnDefinitions.Add(new WC.ColumnDefinition { Width = W.GridLength.Auto });
        layout.ColumnDefinitions.Add(new WC.ColumnDefinition());
        layout.Children.Add(Sidebar());
        var main = MainArea();
        WC.Grid.SetColumn(main, 1);
        layout.Children.Add(main);
        _root.Children.Add(layout);
        // crisp inner border drawn on top of background/glows so edges always stay sharp
        _root.Children.Add(_outline);
        return _root;
    }

    /// <summary>Soft ambient purple light kept softly inside the window (never bleeding harshly on the border).</summary>
    W.UIElement Lights()
    {
        var g = new WC.Grid { IsHitTestVisible = false, ClipToBounds = true };
        WS.Ellipse Blob(double w, double h, byte a, WM.Color c)
        {
            var br = new WM.RadialGradientBrush(WM.Color.FromArgb(a, c.R, c.G, c.B), WM.Color.FromArgb(0, c.R, c.G, c.B));
            br.Freeze();
            return new()
            {
                Width = w, Height = h, Fill = br,
                CacheMode = new WM.BitmapCache { EnableClearType = false, RenderAtScale = 0.5 },
            };
        }
        var big = Blob(720, 560, 42, AccentDeep);
        big.HorizontalAlignment = W.HorizontalAlignment.Right; big.VerticalAlignment = W.VerticalAlignment.Top; big.Margin = new W.Thickness(0, -180, -120, 0);
        var low = Blob(500, 420, 22, Accent);
        low.HorizontalAlignment = W.HorizontalAlignment.Left; low.VerticalAlignment = W.VerticalAlignment.Bottom; low.Margin = new W.Thickness(120, 0, 0, -180);
        g.Children.Add(big); g.Children.Add(low);
        return g;
    }

    void Drift(W.UIElement e, double dx, double dy, double seconds)
    {
        var t = new WM.TranslateTransform(); e.RenderTransform = t;
        var ease = new WA.SineEase { EasingMode = WA.EasingMode.EaseInOut };
        WA.DoubleAnimation A(double to)
        {
            var a = new WA.DoubleAnimation(0, to, TimeSpan.FromSeconds(seconds)) { AutoReverse = true, RepeatBehavior = WA.RepeatBehavior.Forever, EasingFunction = ease };
            WA.Timeline.SetDesiredFrameRate(a, 15);
            return a;
        }
        var cx = A(dx).CreateClock(); var cy = A(dy).CreateClock();
        t.ApplyAnimationClock(WM.TranslateTransform.XProperty, cx); t.ApplyAnimationClock(WM.TranslateTransform.YProperty, cy);
        _loops.Add(cx); _loops.Add(cy);
        _forever.Add((t, WM.TranslateTransform.XProperty)); _forever.Add((t, WM.TranslateTransform.YProperty));
    }

    readonly List<(WA.IAnimatable target, W.DependencyProperty prop)> _forever = new();
    readonly List<WA.AnimationClock> _loops = new();
    readonly Dictionary<int, WA.AnimationClock> _eqClock = new();

    /// <summary>While the window is being dragged, looping animations pause so dragging glides at full refresh rate.</summary>
    void Drag()
    {
        PauseAnimations(true);
        try { DragMove(); } catch { }
        PauseAnimations(false);
    }

    [StructLayout(LayoutKind.Sequential)] struct DwmMargins { public int Left, Right, Top, Bottom; }
    [StructLayout(LayoutKind.Sequential)] struct POINTAPI { public int X, Y; }
    [StructLayout(LayoutKind.Sequential)] struct MINMAXINFO { public POINTAPI ptReserved, ptMaxSize, ptMaxPosition, ptMinTrackSize, ptMaxTrackSize; }
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential)] struct MONITORINFO { public int cbSize; public RECT rcMonitor, rcWork; public uint dwFlags; }
    [DllImport("dwmapi.dll")] static extern int DwmExtendFrameIntoClientArea(IntPtr hwnd, ref DwmMargins margins);
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint flags);
    [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr hMonitor, ref MONITORINFO lpmi);

    // ---------------------------------------------------------------- sidebar
    // A floating dark panel: logo tile, what's playing, then the pages with what each one is set to right now. It folds
    // into a slim icon rail (the button at the top) and remembers that.
    const double SideWide = 258, SideNarrow = 78, Col0 = 54;
    WC.Grid _side = null!;
    readonly List<W.FrameworkElement> _wideOnly = new();
    readonly List<(WC.Grid item, string label)> _tips = new();
    WC.TextBlock? _customizeLabel, _foldGlyph, _taglineLabel, _lyricsSecLabel, _appSecLabel, _showLyricsLabel;
    string Tr(string key) => SyncroByt.Core.Strings.T(key, _cfg.Language);
    void RefreshLanguage()
    {
        if (_taglineLabel != null) _taglineLabel.Text = Tr("tagline");
        if (_lyricsSecLabel != null) _lyricsSecLabel.Text = Tr("sec_lyrics");
        if (_customizeLabel != null) _customizeLabel.Text = Tr("sec_customize") + "  ·  " + _shownStyle;
        if (_appSecLabel != null) _appSecLabel.Text = Tr("sec_app");
        if (_showLyricsLabel != null) _showLyricsLabel.Text = Tr("show_lyrics");
        foreach (var (key, item) in _nav)
            if (item.Tag is NavParts np) np.Label.Text = Tr("nav_" + key);
    }
    readonly WC.Grid _navGrid = new();
    readonly WC.Grid _indicator = new() { Height = 44, Width = SideWide - 24, VerticalAlignment = W.VerticalAlignment.Top, HorizontalAlignment = W.HorizontalAlignment.Left, IsHitTestVisible = false, Opacity = 0 };
    readonly WM.TranslateTransform _indicatorMove = new();
    WC.Border? _indicatorBar;
    bool _folded;
    readonly Dictionary<string, WC.Border> _badges = new();
    // now playing
    WC.Border? _art; WC.TextBlock? _npTitle, _npSub; readonly List<WM.ScaleTransform> _eq = new(); string _npKey = "?"; bool? _npPlaying;
    System.Windows.Threading.DispatcherTimer? _npTimer;

    W.UIElement Sidebar()
    {
        _folded = _cfg.SidebarFolded;
        var dock = new WC.DockPanel { Margin = new W.Thickness(12, 14, 12, 12) };

        // header: the logo tile, the name, and the fold button
        var head = new WC.Grid { Height = 48, Margin = new W.Thickness(0, 0, 0, 12) };
        var tile = LogoTile();
        tile.HorizontalAlignment = W.HorizontalAlignment.Left; tile.Margin = new W.Thickness((Col0 - 44) / 2, 0, 0, 0);
        tile.Cursor = WI.Cursors.Hand;
        System.Windows.Shell.WindowChrome.SetIsHitTestVisibleInChrome(tile, true);
        tile.MouseLeftButtonUp += (_, _) => { if (_folded) Fold(false, true); };
        head.Children.Add(tile);
        var names = new WC.StackPanel { Margin = new W.Thickness(Col0 + 6, 0, 0, 0), VerticalAlignment = W.VerticalAlignment.Center };
        var nameRow = new WC.StackPanel { Orientation = WC.Orientation.Horizontal };
        nameRow.Children.Add(new WC.TextBlock { Text = AppBrand, FontSize = 17, FontWeight = W.FontWeights.SemiBold, Foreground = B(Ink), FontFamily = UiFont, VerticalAlignment = W.VerticalAlignment.Center });
        names.Children.Add(nameRow);
        var tag = _taglineLabel = Text(Tr("tagline"), 12, Muted); tag.TextWrapping = W.TextWrapping.NoWrap; tag.Margin = new W.Thickness(0, 1, 0, 0);
        names.Children.Add(tag);
        head.Children.Add(names); _wideOnly.Add(names);
        var fold = SmallButton('', () => Fold(!_folded, true), out _foldGlyph);
        System.Windows.Shell.WindowChrome.SetIsHitTestVisibleInChrome(fold, true);
        fold.HorizontalAlignment = W.HorizontalAlignment.Right; fold.ToolTip = "Fold the sidebar";
        head.Children.Add(fold); _wideOnly.Add(fold);
        WC.DockPanel.SetDock(head, WC.Dock.Top);
        dock.Children.Add(head);

        // what's playing
        var np = NowPlayingCard();
        WC.DockPanel.SetDock(np, WC.Dock.Top);
        dock.Children.Add(np);

        // bottom: the lyrics on/off row
        var bottom = BottomRow();
        WC.DockPanel.SetDock(bottom, WC.Dock.Bottom);
        dock.Children.Add(bottom);

        // the pages
        var nav = new WC.StackPanel();
        WC.TextBlock Label(string text)
        {
            var l = Text(text, 12.5, Faint); l.TextWrapping = W.TextWrapping.NoWrap; l.TextTrimming = W.TextTrimming.CharacterEllipsis;
            l.Margin = new W.Thickness(14, nav.Children.Count == 0 ? 2 : 14, 8, 6);
            nav.Children.Add(l); _wideOnly.Add(l); return l;
        }
        _lyricsSecLabel = Label(Tr("sec_lyrics"));
        nav.Children.Add(NavItem("styles", '', Tr("nav_styles")));
        _customizeLabel = Label(Tr("sec_customize"));
        nav.Children.Add(NavItem("size", '', Tr("nav_size")));
        nav.Children.Add(NavItem("animation", '\uE945', Tr("nav_animation")));
        nav.Children.Add(NavItem("font", '', Tr("nav_font")));
        nav.Children.Add(NavItem("colors", '', Tr("nav_colors")));
        nav.Children.Add(NavItem("position", '', Tr("nav_position")));
        _appSecLabel = Label(Tr("sec_app"));
        nav.Children.Add(NavItem("screen", '', Tr("nav_screen")));
        nav.Children.Add(NavItem("behavior", '', Tr("nav_behavior")));

        // the selection: one glassy pill that glides to the page you pick, lit purple from the left, with a small bar
        _indicator.Children.Add(new WC.Border { CornerRadius = new W.CornerRadius(13), Background = new WM.LinearGradientBrush(WM.Color.FromRgb(0x1D, 0x1C, 0x23), WM.Color.FromRgb(0x14, 0x14, 0x18), 90) });
        _indicator.Children.Add(new WC.Border
        {
            CornerRadius = new W.CornerRadius(13),
            Background = new WM.LinearGradientBrush
            {
                StartPoint = new W.Point(0, 0.5), EndPoint = new W.Point(1, 0.5),
                GradientStops = { new(WM.Color.FromArgb(105, AccentDeep.R, AccentDeep.G, AccentDeep.B), 0), new(WM.Color.FromArgb(22, AccentDeep.R, AccentDeep.G, AccentDeep.B), 0.5), new(WM.Color.FromArgb(0, 0, 0, 0), 1) },
            },
        });
        _indicator.Children.Add(new WC.Border
        {
            CornerRadius = new W.CornerRadius(13), BorderThickness = new W.Thickness(1),
            BorderBrush = new WM.LinearGradientBrush { StartPoint = new W.Point(0, 0), EndPoint = new W.Point(1, 1), GradientStops = { new(WM.Color.FromArgb(120, 255, 255, 255), 0), new(WM.Color.FromArgb(26, 255, 255, 255), 0.45), new(WM.Color.FromArgb(60, Accent.R, Accent.G, Accent.B), 1) } },
        });
        _indicatorBar = new WC.Border
        {
            Width = 3, Height = 18, CornerRadius = new W.CornerRadius(1.5), Background = B(Accent), HorizontalAlignment = W.HorizontalAlignment.Right, Margin = new W.Thickness(0, 0, 12, 0),
            Effect = new WM.Effects.DropShadowEffect { Color = Accent, BlurRadius = 12, ShadowDepth = 0, Opacity = 0.9 },
        };
        _indicator.Children.Add(_indicatorBar);
        _indicator.RenderTransform = _indicatorMove;
        _navGrid.Children.Add(_indicator);
        _navGrid.Children.Add(nav);
        _navGrid.Loaded += (_, _) => MoveIndicator(false);
        var navScroll = new WC.ScrollViewer { Content = _navGrid, VerticalScrollBarVisibility = WC.ScrollBarVisibility.Hidden, HorizontalScrollBarVisibility = WC.ScrollBarVisibility.Disabled, Margin = new W.Thickness(0, 10, 0, 6) };
        dock.Children.Add(navScroll);

        // the panel: near-black, a soft light falling on its top, a fine edge
        _side = Surface(22, 0.03, null);
        _side.Children.Insert(1, new WC.Border
        {
            CornerRadius = new W.CornerRadius(22), IsHitTestVisible = false,
            Background = new WM.RadialGradientBrush(WM.Color.FromArgb(30, 255, 255, 255), WM.Color.FromArgb(0, 255, 255, 255)) { Center = new W.Point(0.1, 0), GradientOrigin = new W.Point(0.1, 0), RadiusX = 1.0, RadiusY = 0.32 },
        });
        _side.Children.Add(dock);
        _side.ClipToBounds = true;
        _side.Clip = null;
        _side.SizeChanged += (_, _) => { var g = new WM.RectangleGeometry(new W.Rect(0, 0, _side.ActualWidth, _side.ActualHeight), 22, 22); g.Freeze(); _side.Clip = g; };
        _side.Width = _folded ? SideNarrow : SideWide;
        _side.Unloaded += (_, _) => _npTimer?.Stop();
        RefreshBadges();
        Fold(_folded, false);
        return _side;
    }

    static WC.Border LogoTile()
    {
        var img = new WC.Image { Source = LoadPng("mark-white.png"), Height = 22, HorizontalAlignment = W.HorizontalAlignment.Center, VerticalAlignment = W.VerticalAlignment.Center };
        WM.RenderOptions.SetBitmapScalingMode(img, WM.BitmapScalingMode.HighQuality);
        return new WC.Border
        {
            Width = 44, Height = 44, CornerRadius = new W.CornerRadius(14), Child = img, BorderThickness = new W.Thickness(1),
            Background = new WM.LinearGradientBrush(WM.Color.FromRgb(0x9D, 0x6B, 0xFF), WM.Color.FromRgb(0x4C, 0x1D, 0x95), 55),
            BorderBrush = new WM.LinearGradientBrush(WM.Color.FromArgb(150, 255, 255, 255), WM.Color.FromArgb(20, 255, 255, 255), 90),
            Effect = new WM.Effects.DropShadowEffect { Color = AccentDeep, BlurRadius = 18, ShadowDepth = 0, Opacity = 0.55 },
        };
    }

    static W.FrameworkElement SmallButton(char glyph, Action click, out WC.TextBlock icon)
    {
        var g = Icon(glyph, 11, Muted); g.HorizontalAlignment = W.HorizontalAlignment.Center;
        icon = g;
        var hover = new WC.Border { CornerRadius = new W.CornerRadius(10), Background = B(22, 255, 255, 255), Opacity = 0 };
        var s = Surface(10, 0.05, null);
        s.Children.Add(hover); s.Children.Add(g);
        s.Width = 30; s.Height = 30; s.Cursor = WI.Cursors.Hand; s.VerticalAlignment = W.VerticalAlignment.Center;
        var gi = g;
        s.MouseEnter += (_, _) => { FadeTo(hover, 1, 120); gi.Foreground = B(Ink); };
        s.MouseLeave += (_, _) => { FadeTo(hover, 0, 180); gi.Foreground = B(Muted); };
        s.MouseLeftButtonDown += (_, e) => e.Handled = true;
        s.MouseLeftButtonUp += (_, e) => { e.Handled = true; click(); };
        return s;
    }

    /// <summary>The song that's playing: cover, title, and a little equaliser while it plays.</summary>
    W.FrameworkElement NowPlayingCard()
    {
        var card = new WC.Grid { Height = 62 };
        var bg = new WC.Border { CornerRadius = new W.CornerRadius(16), Background = B(9, 255, 255, 255), BorderBrush = B(20, 255, 255, 255), BorderThickness = new W.Thickness(1) };
        card.Children.Add(bg); _wideOnly.Add(bg);
        _art = new WC.Border { Width = 42, Height = 42, CornerRadius = new W.CornerRadius(11), HorizontalAlignment = W.HorizontalAlignment.Left, Margin = new W.Thickness((Col0 - 42) / 2, 0, 0, 0), ClipToBounds = true, Background = B(40, AccentDeep.R, AccentDeep.G, AccentDeep.B) };
        card.Children.Add(_art);
        var texts = new WC.StackPanel { Margin = new W.Thickness(Col0 + 4, 0, 12, 0), VerticalAlignment = W.VerticalAlignment.Center };
        _npTitle = Text("", 13.5, Ink, W.FontWeights.SemiBold); _npTitle.TextWrapping = W.TextWrapping.NoWrap; _npTitle.TextTrimming = W.TextTrimming.CharacterEllipsis;
        texts.Children.Add(_npTitle);
        var sub = new WC.StackPanel { Orientation = WC.Orientation.Horizontal, Margin = new W.Thickness(0, 3, 0, 0) };
        var eq = new WC.StackPanel { Orientation = WC.Orientation.Horizontal, VerticalAlignment = W.VerticalAlignment.Center, Margin = new W.Thickness(0, 0, 7, 0), Height = 11 };
        foreach (var _ in new[] { 0, 1, 2 })
        {
            var st = new WM.ScaleTransform(1, 0.35);
            eq.Children.Add(new WC.Border { Width = 2.5, Height = 11, CornerRadius = new W.CornerRadius(1), Background = B(Accent), Margin = new W.Thickness(0, 0, 2, 0), RenderTransform = st, RenderTransformOrigin = new W.Point(0.5, 1), VerticalAlignment = W.VerticalAlignment.Bottom });
            _eq.Add(st);
        }
        sub.Children.Add(eq);
        _npSub = Text("", 11.5, Muted); _npSub.TextWrapping = W.TextWrapping.NoWrap; _npSub.TextTrimming = W.TextTrimming.CharacterEllipsis;
        sub.Children.Add(_npSub);
        texts.Children.Add(sub);
        card.Children.Add(texts); _wideOnly.Add(texts);
        RefreshNowPlaying();
        _npTimer = new System.Windows.Threading.DispatcherTimer { Interval = TimeSpan.FromSeconds(1) };
        _npTimer.Tick += (_, _) => RefreshNowPlaying();
        _npTimer.Start();
        return card;
    }

    void RefreshNowPlaying()
    {
        var player = EngineConfig.Engine?.Player;
        var tr = player?.Current;
        bool playing = player?.IsPlaying == true;
        string key = tr == null ? "" : tr.Title + "|" + tr.Artist + "|" + (tr.Art?.Length ?? 0);
        if (key != _npKey)
        {
            _npKey = key;
            if (_npTitle != null) _npTitle.Text = tr?.Title ?? "Nothing playing";
            if (_art != null)
            {
                W.UIElement content;
                var bmp = tr?.Art is { Length: > 0 } bytes ? Covers.Load(bytes) : null;
                if (bmp != null)
                {
                    var image = new WC.Image { Source = bmp, Stretch = WM.Stretch.UniformToFill, HorizontalAlignment = W.HorizontalAlignment.Center, VerticalAlignment = W.VerticalAlignment.Center };
                    WM.RenderOptions.SetBitmapScalingMode(image, WM.BitmapScalingMode.HighQuality);
                    content = image;
                }
                else { var g = Icon('', 17, Ink); g.HorizontalAlignment = W.HorizontalAlignment.Center; content = g; }
                _art.Child = content;
                _art.Clip = new WM.RectangleGeometry(new W.Rect(0, 0, 42, 42), 11, 11);
            }
        }
        if (_npSub != null) _npSub.Text = tr == null ? "Play a song to see lyrics" : $"{tr.Artist}";
        if (_npPlaying != playing)
        {
            _npPlaying = playing;
            // the equaliser dances while the song plays (cheap: three bars at a low frame rate) and rests when paused
            double[] periods = { 0.42, 0.55, 0.36 };
            for (int i = 0; i < _eq.Count; i++)
            {
                if (playing)
                {
                    var a = new WA.DoubleAnimation(0.3, 1, TimeSpan.FromSeconds(periods[i])) { AutoReverse = true, RepeatBehavior = WA.RepeatBehavior.Forever, EasingFunction = new WA.SineEase { EasingMode = WA.EasingMode.EaseInOut } };
                    WA.Timeline.SetDesiredFrameRate(a, 10);
                    var clk = a.CreateClock(); _eq[i].ApplyAnimationClock(WM.ScaleTransform.ScaleYProperty, clk);
                    if (_eqClock.TryGetValue(i, out var old)) _loops.Remove(old);
                    _eqClock[i] = clk; _loops.Add(clk);
                    _forever.Add((_eq[i], WM.ScaleTransform.ScaleYProperty));
                }
                else _eq[i].BeginAnimation(WM.ScaleTransform.ScaleYProperty, new WA.DoubleAnimation(0.35, TimeSpan.FromMilliseconds(200)));
            }
        }
    }


    /// <summary>Show lyrics on/off; when the sidebar is folded the eye icon itself is the switch.</summary>
    W.FrameworkElement BottomRow()
    {
        var row = new WC.Grid { Height = 46, Background = WM.Brushes.Transparent, Cursor = WI.Cursors.Hand, Margin = new W.Thickness(0, 6, 0, 0) };
        var line = new WC.Border { Height = 1, VerticalAlignment = W.VerticalAlignment.Top, Margin = new W.Thickness(6, -6, 6, 0), Background = B(20, 255, 255, 255) };
        row.Children.Add(line);
        var hover = new WC.Border { CornerRadius = new W.CornerRadius(13), Background = B(11, 255, 255, 255), Opacity = 0 };
        row.Children.Add(hover);
        var eye = Icon(_host.LyricsHidden ? '' : '', 16, _host.LyricsHidden ? Muted : Ink);
        eye.HorizontalAlignment = W.HorizontalAlignment.Left; eye.Margin = new W.Thickness((Col0 - 16) / 2, 0, 0, 0);
        row.Children.Add(eye);
        var label = _showLyricsLabel = Text(Tr("show_lyrics"), 14, Ink); label.VerticalAlignment = W.VerticalAlignment.Center; label.Margin = new W.Thickness(Col0, 0, 0, 0); label.TextWrapping = W.TextWrapping.NoWrap;
        row.Children.Add(label); _wideOnly.Add(label);
        var sw = new GlassSwitch(!_host.LyricsHidden) { HorizontalAlignment = W.HorizontalAlignment.Right, Margin = new W.Thickness(0, 0, 8, 0) };
        row.Children.Add(sw); _wideOnly.Add(sw);
        void Apply(bool on) { _host.LyricsHidden = !on; eye.Text = (on ? '' : '').ToString(); eye.Foreground = B(on ? Ink : Muted); }
        sw.Toggled += Apply;
        row.MouseEnter += (_, _) => FadeTo(hover, 1, 120); row.MouseLeave += (_, _) => FadeTo(hover, 0, 180);
        row.MouseLeftButtonUp += (_, _) => { sw.IsOn = !sw.IsOn; Apply(sw.IsOn); };
        _tips.Add((row, "Show lyrics"));
        System.Windows.Automation.AutomationProperties.SetName(row, "Show lyrics row");
        return row;
    }

    /// <summary>Folds the sidebar into a slim icon rail, or opens it again (animated).</summary>
    void Fold(bool folded, bool animate)
    {
        bool changed = _folded != folded;
        _folded = folded;
        if (changed) { _cfg.SidebarFolded = folded; Changed(); }
        double w = folded ? SideNarrow : SideWide;
        var ease = new WA.CubicEase { EasingMode = WA.EasingMode.EaseInOut };
        int ms = animate ? 300 : 0;
        if (animate) _side.BeginAnimation(WidthProperty, new WA.DoubleAnimation(w, TimeSpan.FromMilliseconds(ms)) { EasingFunction = ease });
        else { _side.BeginAnimation(WidthProperty, null); _side.Width = w; }
        foreach (var e in _wideOnly)
        {
            e.IsHitTestVisible = !folded;
            if (animate) FadeTo(e, folded ? 0 : 1, folded ? 120 : 320); else { e.BeginAnimation(OpacityProperty, null); e.Opacity = folded ? 0 : 1; }
        }
        double iw = folded ? Col0 - 4 : SideWide - 24;
        if (animate) _indicator.BeginAnimation(WidthProperty, new WA.DoubleAnimation(iw, TimeSpan.FromMilliseconds(ms)) { EasingFunction = ease });
        else { _indicator.BeginAnimation(WidthProperty, null); _indicator.Width = iw; }
        _indicatorMove.X = folded ? 2 : 0;
        if (_indicatorBar != null) { if (animate) FadeTo(_indicatorBar, folded ? 0 : 1, 200); else _indicatorBar.Opacity = folded ? 0 : 1; }
        if (_foldGlyph != null) _foldGlyph.Text = (folded ? '' : '').ToString();
        foreach (var (item, label) in _tips) item.ToolTip = folded ? label : null;
    }

    /// <summary>Parts of a sidebar entry that change on hover and selection.</summary>
    sealed record NavParts(W.UIElement Hover, WC.TextBlock Glyph, WC.TextBlock Label);

    const double NavH = 44;

    WC.Grid NavItem(string key, char glyph, string label)
    {
        var g = new WC.Grid { Height = NavH, Margin = new W.Thickness(0, 1, 0, 1), Cursor = WI.Cursors.Hand, Background = WM.Brushes.Transparent, ClipToBounds = true };
        var hover = new WC.Border { CornerRadius = new W.CornerRadius(13), Background = B(11, 255, 255, 255), Opacity = 0, Width = double.NaN };
        g.Children.Add(hover);
        var icon = Icon(glyph, 17, Muted);
        icon.HorizontalAlignment = W.HorizontalAlignment.Left; icon.Margin = new W.Thickness((Col0 - 17) / 2, 0, 0, 0);
        g.Children.Add(icon);
        var text = new WC.TextBlock { Text = label, FontSize = 14.5, Foreground = B(Muted), Margin = new W.Thickness(Col0, 0, 0, 0), VerticalAlignment = W.VerticalAlignment.Center, FontFamily = UiFont, TextWrapping = W.TextWrapping.NoWrap };
        g.Children.Add(text); _wideOnly.Add(text);
        // on the right: what this page is set to right now (or a "New" tag)
        var badge = new WC.Border { HorizontalAlignment = W.HorizontalAlignment.Right, VerticalAlignment = W.VerticalAlignment.Center, Margin = new W.Thickness(0, 0, 24, 0) };
        g.Children.Add(badge); _wideOnly.Add(badge); _badges[key] = badge;
        g.Tag = new NavParts(hover, icon, text);
        g.MouseEnter += (_, _) => { if (_page != key) { FadeTo(hover, 1, 120); icon.Foreground = text.Foreground = B(Ink); } };
        g.MouseLeave += (_, _) => { if (_page != key) { FadeTo(hover, 0, 180); icon.Foreground = text.Foreground = B(Muted); } };
        System.Windows.Automation.AutomationProperties.SetName(g, "Nav " + key);
        g.MouseLeftButtonUp += (_, _) => Show(key);
        _nav.Add((key, g));
        _tips.Add((g, label));
        return g;
    }

    /// <summary>The little values beside the pages: how many styles, the size, the font, the colours, whether it was moved.</summary>
    void RefreshBadges()
    {
        WC.TextBlock Val(string s) { var t = Text(s, 12, Faint); t.TextWrapping = W.TextWrapping.NoWrap; return t; }
        WC.Border Tag(string s) => new() { CornerRadius = new W.CornerRadius(6), Background = B(60, AccentDeep.R, AccentDeep.G, AccentDeep.B), BorderBrush = B(150, Accent.R, Accent.G, Accent.B), BorderThickness = new W.Thickness(1), Padding = new W.Thickness(6, 0, 6, 1), Child = Text(s, 10.5, Accent, W.FontWeights.SemiBold) };
        if (_badges.TryGetValue("styles", out var b1))
            b1.Child = new WC.Border { CornerRadius = new W.CornerRadius(7), Background = B(16, 255, 255, 255), BorderBrush = B(26, 255, 255, 255), BorderThickness = new W.Thickness(1), Padding = new W.Thickness(7, 1, 7, 2), Child = Text(EngineConfig.Styles.Length.ToString(), 11.5, Muted) };
        if (_badges.TryGetValue("size", out var b2)) b2.Child = Val($"{Math.Round(_cfg.TextScale * 100)}%");
        if (_badges.TryGetValue("animation", out var ba)) ba.Child = _cfg.ChangedOptions is > 0 and var changed ? Val($"{changed} changed") : Tag("New");
        if (_badges.TryGetValue("font", out var b3)) { var f = _cfg.Font; b3.Child = Val(f.Length > 10 ? f[..9] + "…" : f); }
        if (_badges.TryGetValue("colors", out var b4))
        {
            if (_cfg.MatchAlbumColors) b4.Child = Val("Album");
            else
            {
                var dots = new WC.StackPanel { Orientation = WC.Orientation.Horizontal };
                foreach (var role in new[] { "text", "highlight", "secondary" })
                {
                    HsvPicker.TryHex(_cfg.GetColor(role) ?? "#FFFFFFFF", out var c);
                    dots.Children.Add(new WS.Ellipse { Width = 11, Height = 11, Fill = B(WM.Color.FromRgb(c.R, c.G, c.B)), Stroke = B(255, 0x14, 0x14, 0x18), StrokeThickness = 1.5, Margin = new W.Thickness(dots.Children.Count == 0 ? 0 : -4, 0, 0, 0) });
                }
                b4.Child = dots;
            }
        }
        if (_badges.TryGetValue("position", out var b5))
            b5.Child = _cfg.OffsetX != 0 || _cfg.OffsetY != 0 ? Val("Moved") : Val("");
    }

    string _shownStyle = "";
    bool? _hasAnimation;

    /// <summary>The style changed, here or in the tray menu: the window follows straight away.</summary>
    void FollowStyle()
    {
        if (!Dispatcher.CheckAccess()) { Dispatcher.BeginInvoke(FollowStyle); return; }
        if (_closing || _cfg.Style == _shownStyle) return;
        if (_page == "styles") { SyncStyle(); ShowPicked(); }
        else if (_page is "screen" or "behavior") SyncStyle();
        else Show(_page, force: true);
    }

    /// <summary>The sidebar and the top bar for the style in use: its name, its values, and whether it has an Animation page.</summary>
    void SyncStyle()
    {
        _shownStyle = _cfg.Style;
        if (_chipName != null) _chipName.Text = _shownStyle;
        if (_customizeLabel != null) _customizeLabel.Text = Tr("sec_customize") + "  ·  " + _shownStyle;
        RefreshBadges();
        ShowAnimationEntry(EngineConfig.Options(_shownStyle).Length > 0);
    }

    /// <summary>Only styles with animation settings of their own have the Animation page: its entry slides in or out.</summary>
    void ShowAnimationEntry(bool on)
    {
        if (_hasAnimation == on) return;
        bool slide = _hasAnimation != null && IsLoaded;
        _hasAnimation = on;
        var item = _nav.First(n => n.key == "animation").item;
        item.IsHitTestVisible = on;
        if (!slide)
        {
            item.Height = on ? NavH : 0; item.Opacity = on ? 1 : 0;
            item.Visibility = on ? W.Visibility.Visible : W.Visibility.Collapsed;
            return;
        }
        double from = item.Visibility == W.Visibility.Visible ? item.ActualHeight : 0;
        item.Visibility = W.Visibility.Visible;
        var grow = new WA.DoubleAnimation(from, on ? NavH : 0, TimeSpan.FromMilliseconds(280)) { EasingFunction = new WA.CubicEase { EasingMode = WA.EasingMode.EaseOut } };
        if (!on) grow.Completed += (_, _) => { if (_hasAnimation == false) item.Visibility = W.Visibility.Collapsed; };
        item.BeginAnimation(HeightProperty, grow);
        FadeTo(item, on ? 1 : 0, on ? 320 : 160);
        Dispatcher.BeginInvoke(() => MoveIndicator(true), System.Windows.Threading.DispatcherPriority.Loaded);
    }

    void MoveIndicator(bool animate)
    {
        try
        {
            var item = _nav.FirstOrDefault(n => n.key == _page).item;
            if (item == null || item.ActualHeight <= 0) return;
            double y = item.TranslatePoint(new W.Point(0, 0), _navGrid).Y + (item.ActualHeight - _indicator.Height) / 2;
            // while the Animation entry slides in or out, the pages below it are still moving: aim for where they end up
            int anim = _nav.FindIndex(n => n.key == "animation");
            if (_nav.FindIndex(n => n.key == _page) > anim && _nav[anim].item is { Visibility: W.Visibility.Visible } sliding)
                y += _hasAnimation == true ? NavH - sliding.ActualHeight : -(sliding.ActualHeight + 2);
            if (!animate || _indicator.Opacity < 0.5)
            {
                _indicatorMove.BeginAnimation(WM.TranslateTransform.YProperty, null);
                _indicatorMove.Y = y;
                FadeTo(_indicator, 1, 220);
            }
            else
                _indicatorMove.BeginAnimation(WM.TranslateTransform.YProperty, new WA.DoubleAnimation(y, TimeSpan.FromMilliseconds(340)) { EasingFunction = new WA.BackEase { Amplitude = 0.22, EasingMode = WA.EasingMode.EaseOut } });
        }
        catch { }
    }

    // ---------------------------------------------------------------- main area
    readonly WC.TextBlock _crumbPage = Text("", 13.5, Ink);
    WC.Grid? _styleChip; WC.TextBlock? _chipName;
    WC.Primitives.Popup? _styleMenu;

    readonly WC.Border _pinned = new() { Margin = new W.Thickness(0, 18, 14, 4), Visibility = W.Visibility.Collapsed };
    WC.StackPanel? _titles;

    W.UIElement MainArea()
    {
        var g = new WC.Grid { Margin = new W.Thickness(26, 0, 6, 0) };
        g.RowDefinitions.Add(new WC.RowDefinition { Height = W.GridLength.Auto });
        g.RowDefinitions.Add(new WC.RowDefinition { Height = W.GridLength.Auto });
        g.RowDefinitions.Add(new WC.RowDefinition { Height = W.GridLength.Auto });
        g.RowDefinitions.Add(new WC.RowDefinition());
        // a page can pin something above its settings (the live preview), which then stays put while they scroll
        WC.Grid.SetRow(_pinned, 2);
        g.Children.Add(_pinned);
        g.SizeChanged += (_, _) => _previewBox.Height = Math.Clamp((g.ActualHeight - 130) * 0.4, MinPreview, 480);

        // top bar: native OS HTCAPTION drag area via WindowChrome (CaptionHeight=54) — zero-lag dragging,
        // native double-click maximize, native Aero Snap, and smooth drag-from-maximized.
        var bar = new WC.DockPanel { Height = 54, Background = WM.Brushes.Transparent };
        var caps = new WC.StackPanel { Orientation = WC.Orientation.Horizontal, VerticalAlignment = W.VerticalAlignment.Center };
        System.Windows.Shell.WindowChrome.SetIsHitTestVisibleInChrome(caps, true);
        var full = CaptionButton(_full ? '' : '', ToggleFull, out _fullGlyph);
        ((W.FrameworkElement)full).ToolTip = "Full screen (F11)";
        caps.Children.Add(full);
        caps.Children.Add(CaptionButton('', AnimatedMinimize, out _));
        caps.Children.Add(CaptionButton('', AnimatedClose, out _, danger: true));
        WC.DockPanel.SetDock(caps, WC.Dock.Right);
        bar.Children.Add(caps);
        var chip = StyleChip();
        System.Windows.Shell.WindowChrome.SetIsHitTestVisibleInChrome(chip, true);
        WC.DockPanel.SetDock(chip, WC.Dock.Right);
        bar.Children.Add(chip);
        var crumb = new WC.StackPanel { Orientation = WC.Orientation.Horizontal, VerticalAlignment = W.VerticalAlignment.Center, Margin = new W.Thickness(2, 0, 0, 0) };
        crumb.Children.Add(Icon('', 13.5, Muted));
        var home = Text(AppBrand, 13.5, Muted); home.Margin = new W.Thickness(10, 0, 0, 0); crumb.Children.Add(home);
        crumb.Children.Add(Text("  /  ", 13.5, Faint));
        crumb.Children.Add(_crumbPage);
        bar.Children.Add(crumb);
        g.Children.Add(bar);
        var line = new WC.Border { Height = 1, VerticalAlignment = W.VerticalAlignment.Bottom, Margin = new W.Thickness(0, 0, 10, 0), Background = new WM.LinearGradientBrush(WM.Color.FromArgb(34, 255, 255, 255), WM.Color.FromArgb(0, 255, 255, 255), 0) };
        g.Children.Add(line);

        var titles = _titles = new WC.StackPanel { Margin = new W.Thickness(0, 24, 0, 20) };
        titles.Children.Add(_title);
        titles.Children.Add(_subtitle);
        _title.FontSize = 32;
        _subtitle.Margin = new W.Thickness(1, 5, 0, 0);
        WC.Grid.SetRow(titles, 1);
        g.Children.Add(titles);

        _content.Margin = new W.Thickness(10, 8, 18, 16);
        var scroll = _scroll = new WC.ScrollViewer { Content = _content, VerticalScrollBarVisibility = WC.ScrollBarVisibility.Hidden, Margin = new W.Thickness(-10, -8, -4, 0) };
        WC.Grid.SetRow(scroll, 3);
        g.Children.Add(scroll);
        GlideOnWheel(scroll);
        return g;
    }

    double _glideTo = double.NaN;   // where the page is gliding to (NaN: it's at rest)

    /// <summary>The wheel glides the page along instead of jumping it a few lines at a time. It always moves the page, even
    /// over a slider or a colour picker (with Ctrl held it goes to those instead).</summary>
    void GlideOnWheel(WC.ScrollViewer s)
    {
        s.PreviewMouseWheel += (_, e) =>
        {
            if (e.Handled || s.ScrollableHeight <= 0 || WI.Keyboard.Modifiers == WI.ModifierKeys.Control) return;
            e.Handled = true;
            bool gliding = !double.IsNaN(_glideTo);
            double at = s.VerticalOffset;
            _glideTo = Math.Clamp((gliding ? _glideTo : at) - e.Delta * 0.95, 0, s.ScrollableHeight);
            if (gliding) return;
            Paced.Smooth(passed =>
            {
                if (double.IsNaN(_glideTo)) return false;   // another page was opened
                double to = Math.Min(_glideTo, s.ScrollableHeight);
                at += (to - at) * (1 - Math.Exp(-Math.Clamp(passed, 0.001, 0.05) * 14));
                bool there = Math.Abs(to - at) < 0.3;
                s.ScrollToVerticalOffset(there ? to : at);
                if (there) _glideTo = double.NaN;
                return !there;
            });
        };
    }

    W.UIElement CaptionButton(char glyph, Action click, out WC.TextBlock icon, bool danger = false)
    {
        var inner = Icon(glyph, 10.5, Ink);
        inner.HorizontalAlignment = W.HorizontalAlignment.Center;
        icon = inner;
        var hover = new WC.Border { CornerRadius = new W.CornerRadius(17), Background = danger ? B(90, 232, 64, 82) : B(26, 255, 255, 255), Opacity = 0 };
        var s = Surface(17, 0.06, null);
        s.Children.Add(hover); s.Children.Add(inner);
        s.Width = 34; s.Height = 34; s.Margin = new W.Thickness(8, 0, 0, 0); s.Cursor = WI.Cursors.Hand;
        s.MouseEnter += (_, _) => FadeTo(hover, 1, 120); s.MouseLeave += (_, _) => FadeTo(hover, 0, 180);
        // stop the press from reaching the window's drag handler, which would swallow the click
        s.MouseLeftButtonDown += (_, e) => e.Handled = true;
        s.MouseLeftButtonUp += (_, e) => { e.Handled = true; click(); };
        return s;
    }

    /// <summary>"Editing Glow": which style the customize pages change. Opens a list to switch styles.</summary>
    W.UIElement StyleChip()
    {
        var dot = new WC.Border { Width = 8, Height = 8, CornerRadius = new W.CornerRadius(4), Background = B(Accent), VerticalAlignment = W.VerticalAlignment.Center, Margin = new W.Thickness(0, 0, 10, 0), Effect = new WM.Effects.DropShadowEffect { Color = Accent, BlurRadius = 10, ShadowDepth = 0, Opacity = 0.9 } };
        _chipName = Text(_cfg.Style, 13, Ink, W.FontWeights.SemiBold); _chipName.TextWrapping = W.TextWrapping.NoWrap;
        var row = new WC.StackPanel { Orientation = WC.Orientation.Horizontal, Margin = new W.Thickness(14, 8, 12, 9) };
        row.Children.Add(dot);
        var ed = Text("Editing  ", 13, Muted); ed.TextWrapping = W.TextWrapping.NoWrap; row.Children.Add(ed);
        row.Children.Add(_chipName);
        var chev = Icon('', 9, Muted); chev.Margin = new W.Thickness(10, 1, 0, 0); row.Children.Add(chev);
        var s = Surface(17, 0.06, row, raised: true);
        s.VerticalAlignment = W.VerticalAlignment.Center; s.Cursor = WI.Cursors.Hand;
        s.MouseEnter += (_, _) => s.Opacity = 0.85; s.MouseLeave += (_, _) => s.Opacity = 1;
        s.MouseLeftButtonDown += (_, e) => e.Handled = true;
        s.MouseLeftButtonUp += (_, e) => { e.Handled = true; OpenStyleMenu(s); };
        System.Windows.Automation.AutomationProperties.SetName(s, "Style chip");
        _styleChip = s;
        return s;
    }

    void OpenStyleMenu(W.FrameworkElement anchor)
    {
        const double Wm = 280;
        var list = new WC.StackPanel { Margin = new W.Thickness(8) };
        var head = SectionLabel("Customize a style"); head.Margin = new W.Thickness(12, 6, 0, 8); list.Children.Add(head);
        foreach (var st in EngineConfig.Styles)
        {
            bool cur = st.Name == _cfg.Style;
            var row = new WC.Grid { Height = 36, Background = WM.Brushes.Transparent, Cursor = WI.Cursors.Hand };
            var hover = new WC.Border { CornerRadius = new W.CornerRadius(10), Background = B(cur ? (byte)18 : (byte)0, 255, 255, 255) };
            var dp = new WC.DockPanel { Margin = new W.Thickness(12, 0, 12, 0) };
            if (cur) { var chk = Icon('', 12, Accent); WC.DockPanel.SetDock(chk, WC.Dock.Right); dp.Children.Add(chk); }
            if (_cfg.IsCustomized(st.Name))
            {
                var tag = Text("custom", 11.5, Accent); tag.VerticalAlignment = W.VerticalAlignment.Center; tag.Margin = new W.Thickness(0, 0, cur ? 10 : 0, 0);
                WC.DockPanel.SetDock(tag, WC.Dock.Right); dp.Children.Add(tag);
            }
            var name = Text(st.Name, 13.5, cur ? Ink : Muted); name.VerticalAlignment = W.VerticalAlignment.Center; name.TextWrapping = W.TextWrapping.NoWrap;
            dp.Children.Add(name);
            row.Children.Add(hover); row.Children.Add(dp);
            row.MouseEnter += (_, _) => { hover.Background = B(16, 255, 255, 255); name.Foreground = B(Ink); };
            row.MouseLeave += (_, _) => { hover.Background = B(cur ? (byte)18 : (byte)0, 255, 255, 255); name.Foreground = B(cur ? Ink : Muted); };
            row.MouseLeftButtonUp += (_, _) => { if (_styleMenu != null) _styleMenu.IsOpen = false; PickStyle(st.Name); };
            list.Children.Add(row);
        }
        list.Children.Add(new WC.Border { Height = 1, Background = B(22, 255, 255, 255), Margin = new W.Thickness(8, 6, 8, 6) });
        var reset = new WC.Grid { Height = 36, Background = WM.Brushes.Transparent, Cursor = WI.Cursors.Hand };
        var rh = new WC.Border { CornerRadius = new W.CornerRadius(10) };
        var rrow = new WC.StackPanel { Orientation = WC.Orientation.Horizontal, Margin = new W.Thickness(12, 0, 12, 0), VerticalAlignment = W.VerticalAlignment.Center };
        rrow.Children.Add(Icon('', 12, Muted));
        var rt = Text($"Reset {_cfg.Style} to default", 13, Muted); rt.Margin = new W.Thickness(10, 0, 0, 0); rt.TextWrapping = W.TextWrapping.NoWrap; rt.TextTrimming = W.TextTrimming.CharacterEllipsis;
        rrow.Children.Add(rt);
        reset.Children.Add(rh); reset.Children.Add(rrow);
        reset.MouseEnter += (_, _) => rh.Background = B(16, 255, 255, 255); reset.MouseLeave += (_, _) => rh.Background = null;
        reset.MouseLeftButtonUp += (_, _) => { if (_styleMenu != null) _styleMenu.IsOpen = false; _cfg.ResetStyle(); Changed(); Show(_page); };
        list.Children.Add(reset);

        var panel = new WC.Border
        {
            Width = Wm, CornerRadius = new W.CornerRadius(16), Background = B(250, 0x12, 0x12, 0x16), BorderBrush = B(34, 255, 255, 255), BorderThickness = new W.Thickness(1),
            Child = list, Margin = new W.Thickness(20), Effect = new WM.Effects.DropShadowEffect { Color = WM.Colors.Black, BlurRadius = 30, ShadowDepth = 6, Opacity = 0.6 },
        };
        var slide = new WM.TranslateTransform(0, -8); panel.RenderTransform = slide;
        _styleMenu = new WC.Primitives.Popup
        {
            Child = panel, PlacementTarget = anchor, Placement = WC.Primitives.PlacementMode.Bottom, AllowsTransparency = true, StaysOpen = false,
            HorizontalOffset = anchor.ActualWidth - Wm - 20, VerticalOffset = -14, PopupAnimation = WC.Primitives.PopupAnimation.Fade,
        };
        _styleMenu.IsOpen = true;
        slide.BeginAnimation(WM.TranslateTransform.YProperty, new WA.DoubleAnimation(-8, 0, TimeSpan.FromMilliseconds(220)) { EasingFunction = new WA.CubicEase { EasingMode = WA.EasingMode.EaseOut } });
    }

    void PickStyle(string name)
    {
        if (_cfg.Style == name) return;
        _cfg.Style = name; Changed();   // FollowStyle does the rest
    }

    void Show(string page, bool force = false)
    {
        SyncStyle();
        if (page == "animation" && _hasAnimation != true) page = "size";
        bool samePage = page == _page && _content.Children.Count > 0 && !force;
        double keepScroll = _scroll?.VerticalOffset ?? 0;
        _page = page;
        foreach (var (key, item) in _nav)
        {
            var n = (NavParts)item.Tag;
            bool on = key == page;
            n.Glyph.Foreground = n.Label.Foreground = B(on ? Ink : Muted);
            if (on) { n.Hover.BeginAnimation(OpacityProperty, null); n.Hover.Opacity = 0; }
        }
        Dispatcher.BeginInvoke(() => MoveIndicator(true), System.Windows.Threading.DispatcherPriority.Loaded);
        bool customize = page is "size" or "animation" or "font" or "colors" or "position";
        if (_styleChip != null) _styleChip.Visibility = customize ? W.Visibility.Visible : W.Visibility.Collapsed;
        _content.Children.Clear();
        _pinned.Child = null; _pinned.Visibility = W.Visibility.Collapsed;
        string st = _cfg.Style;
        (string title, string sub, W.UIElement body) = page switch
        {
            "size" => (Tr("nav_size"), string.Format(Tr("sub_size"), st), SizePage()),
            "animation" => (Tr("nav_animation"), string.Format(Tr("sub_animation"), st), AnimationPage()),
            "font" => (Tr("nav_font"), string.Format(Tr("sub_font"), st), FontPage()),
            "colors" => (Tr("nav_colors"), string.Format(Tr("sub_colors"), st), ColorsPage()),
            "position" => (Tr("nav_position"), string.Format(Tr("sub_position"), st), PositionPage()),
            "screen" => (Tr("nav_screen"), Tr("sub_screen"), ScreenPage()),
            "behavior" => (Tr("nav_behavior"), Tr("sub_behavior"), BehaviorPage()),
            _ => (Tr("nav_styles"), Tr("sub_styles"), StylesPage()),
        };
        _title.Text = title; _subtitle.Text = sub; _crumbPage.Text = title;
        if (_titles != null) _titles.Visibility = page == "animation" ? W.Visibility.Collapsed : W.Visibility.Visible;
        _content.Children.Add(body);
        DumpLayout();
        _glideTo = double.NaN;
        if (samePage) { _scroll?.UpdateLayout(); _scroll?.ScrollToVerticalOffset(keepScroll); return; }
        _scroll?.ScrollToTop();
        Enter(_title, 6); Enter(_subtitle, 6); Enter(body, 12);
    }

    /// <summary>A page comes in as one piece, and quickly: it can be used straight away, and there's far less to draw on
    /// each frame than when its parts come in one by one.</summary>
    static void Enter(W.UIElement e, double rise)
    {
        e.BeginAnimation(OpacityProperty, new WA.DoubleAnimation(0, 1, TimeSpan.FromMilliseconds(130)));
        var t = new WM.TranslateTransform(); e.RenderTransform = t;
        t.BeginAnimation(WM.TranslateTransform.YProperty, new WA.DoubleAnimation(rise, 0, TimeSpan.FromMilliseconds(240)) { EasingFunction = new WA.QuinticEase { EasingMode = WA.EasingMode.EaseOut } });
    }

    /// <summary>Developer aid: with SYNCROBYT_LAYOUT_DUMP set, write the screen position of every named element.</summary>
    void DumpLayout()
    {
        var file = Environment.GetEnvironmentVariable("SYNCROBYT_LAYOUT_DUMP");
        if (string.IsNullOrEmpty(file)) return;
        Dispatcher.BeginInvoke(() =>
        {
            var lines = new List<string>();
            void Walk(W.DependencyObject o)
            {
                if (o is W.FrameworkElement fe && fe.IsVisible)
                {
                    var n = System.Windows.Automation.AutomationProperties.GetName(fe);
                    if (!string.IsNullOrEmpty(n))
                    {
                        var dpi = WM.VisualTreeHelper.GetDpi(this);
                        var p = fe.PointToScreen(new W.Point(fe.ActualWidth / 2, fe.ActualHeight / 2));
                        lines.Add($"{n}	{(int)p.X}	{(int)p.Y}");
                    }
                }
                for (int i = 0; i < WM.VisualTreeHelper.GetChildrenCount(o); i++) Walk(WM.VisualTreeHelper.GetChild(o, i));
            }
            Walk(this);
            try { File.WriteAllLines(file, lines); } catch { }
        }, System.Windows.Threading.DispatcherPriority.ApplicationIdle);
    }

    // ---------------------------------------------------------------- pages
    // Choices update the page in place (no rebuild), so nothing jumps, scrolls or flickers.
    readonly Dictionary<string, WC.Border> _styleRings = new();
    readonly Dictionary<string, WC.TextBlock> _stylePins = new();
    WC.Border? _heroArt; WC.TextBlock? _heroCat, _heroName, _heroDesc; WC.Grid? _heroInfo; W.FrameworkElement? _heroAnim;

    W.UIElement StylesPage()
    {
        _styleRings.Clear(); _stylePins.Clear();
        var page = new WC.StackPanel();
        var cur = EngineConfig.Styles.FirstOrDefault(s => s.Name == _cfg.Style) ?? EngineConfig.Styles[^1];

        // hero: the style in use
        var hero = new WC.Grid { Height = 200 };
        hero.ColumnDefinitions.Add(new WC.ColumnDefinition { Width = new W.GridLength(330) });
        hero.ColumnDefinitions.Add(new WC.ColumnDefinition());
        _heroArt = new WC.Border { CornerRadius = new W.CornerRadius(18), ClipToBounds = true, Child = StyleArt.Fill(cur.Name, 480), Margin = new W.Thickness(10) };
        _heroArt.Clip = new WM.RectangleGeometry(new W.Rect(0, 0, 330 - 20, 180), 16, 16);
        hero.Children.Add(_heroArt);
        var info = new WC.StackPanel { VerticalAlignment = W.VerticalAlignment.Center, Margin = new W.Thickness(16, 0, 20, 0) };
        info.Children.Add(_heroCat = Text(cur.Category.ToUpperInvariant(), 11.5, Muted, W.FontWeights.SemiBold));
        info.Children.Add(_heroName = Text(cur.Name, 30, Ink, W.FontWeights.SemiBold));
        info.Children.Add(_heroDesc = Text(cur.Description, 14, Muted));
        var badge = AccentPill(new WC.StackPanel
        {
            Orientation = WC.Orientation.Horizontal, Margin = new W.Thickness(14, 6, 16, 6),
            Children = { Icon('', 12, Ink), new WC.TextBlock { Text = "  In use", Foreground = B(Ink), FontSize = 13, FontFamily = UiFont } },
        }, 13);
        badge.VerticalAlignment = W.VerticalAlignment.Center;
        var custom = PillButton("Customize", () => Show("size"));
        custom.Margin = new W.Thickness(10, 0, 0, 0);
        _heroAnim = PillButton("Animate", () => Show("animation"));
        _heroAnim.Margin = new W.Thickness(8, 0, 0, 0);
        _heroAnim.Visibility = EngineConfig.Options(cur.Name).Length > 0 ? W.Visibility.Visible : W.Visibility.Collapsed;
        var heroRow = new WC.StackPanel { Orientation = WC.Orientation.Horizontal, Margin = new W.Thickness(0, 14, 0, 0) };
        heroRow.Children.Add(badge); heroRow.Children.Add(custom); heroRow.Children.Add(_heroAnim);
        info.Children.Add(heroRow);
        _heroInfo = new WC.Grid { Children = { info } };
        WC.Grid.SetColumn(_heroInfo, 1);
        hero.Children.Add(_heroInfo);
        var heroCard = Surface(22, 0.07, hero, raised: true);
        heroCard.Margin = new W.Thickness(0, 0, 0, 24);
        page.Children.Add(heroCard);

        var pinned = _cfg.PinnedStyles;
        foreach (var cat in EngineConfig.Styles.Select(s => s.Category).Distinct())
        {
            page.Children.Add(Text(cat, 15, Ink, W.FontWeights.SemiBold));
            var wrap = new CardGrid { Margin = new W.Thickness(0, 12, 0, 22) };
            foreach (var st in EngineConfig.Styles.Where(s => s.Category == cat))
                wrap.Children.Add(StyleCard(st, st.Name == cur.Name, pinned.Contains(st.Name)));
            page.Children.Add(wrap);
        }
        return page;
    }

    void SelectStyle(EngineConfig.StyleInfo st)
    {
        if (_cfg.Style == st.Name) return;
        _cfg.Style = st.Name;
        Changed();   // FollowStyle does the rest
    }

    /// <summary>The Styles page marks the style in use: its card's outline and the big picture at the top.</summary>
    void ShowPicked()
    {
        if (EngineConfig.Styles.FirstOrDefault(x => x.Name == _cfg.Style) is not { } st) return;
        foreach (var (name, ring) in _styleRings) FadeTo(ring, name == st.Name ? 1 : 0, 160);
        if (_heroArt != null)
        {
            _heroArt.Child = StyleArt.Fill(st.Name, 480);
            _heroCat!.Text = st.Category.ToUpperInvariant(); _heroName!.Text = st.Name; _heroDesc!.Text = st.Description;
            if (_heroAnim != null) _heroAnim.Visibility = EngineConfig.Options(st.Name).Length > 0 ? W.Visibility.Visible : W.Visibility.Collapsed;
            _heroArt.BeginAnimation(OpacityProperty, new WA.DoubleAnimation(0.35, 1, TimeSpan.FromMilliseconds(220)));
            _heroInfo!.BeginAnimation(OpacityProperty, new WA.DoubleAnimation(0.35, 1, TimeSpan.FromMilliseconds(220)));
        }
    }

    void TogglePin(string name)
    {
        var list = _cfg.PinnedStyles;
        bool now = !list.Contains(name);
        if (now) list.Add(name); else list.Remove(name);
        _cfg.PinnedStyles = list; Changed();
        if (_stylePins.TryGetValue(name, out var pin))
        {
            pin.Text = (now ? '' : '').ToString();
            pin.Foreground = B(now ? Accent : Faint);
            pin.ToolTip = now ? "Pinned to the tray menu" : "Pin to the tray menu";
        }
    }

    static void FadeTo(W.UIElement e, double to, int ms) => e.BeginAnimation(OpacityProperty, new WA.DoubleAnimation(to, TimeSpan.FromMilliseconds(ms)));

    /// <summary>The accent outline that marks the selected card (always present, shown or hidden).</summary>
    static WC.Border Ring(double radius, bool on) => new()
    {
        CornerRadius = new W.CornerRadius(radius), BorderThickness = new W.Thickness(2), BorderBrush = B(Accent), Margin = new W.Thickness(-1),
        Background = B(30, AccentDeep.R, AccentDeep.G, AccentDeep.B), IsHitTestVisible = false, Opacity = on ? 1 : 0,
    };

    W.UIElement StyleCard(EngineConfig.StyleInfo st, bool selected, bool pinned)
    {
        // the picture fills the card; the name sits on a soft shade along its bottom
        var art = new WC.Grid { Margin = new W.Thickness(5), Children = { StyleArt.Fill(st.Name, 300) } };
        art.Children.Add(new WC.Border
        {
            Height = 62, VerticalAlignment = W.VerticalAlignment.Bottom,
            Background = new WM.LinearGradientBrush(WM.Color.FromArgb(0, 6, 5, 12), WM.Color.FromArgb(226, 6, 5, 12), 90),
        });
        art.SizeChanged += (_, _) => art.Clip = new WM.RectangleGeometry(new W.Rect(0, 0, art.ActualWidth, art.ActualHeight), 13, 13);
        var label = new WC.DockPanel { VerticalAlignment = W.VerticalAlignment.Bottom, Margin = new W.Thickness(17, 0, 11, 13) };
        var pin = Icon(pinned ? '' : '', 13, pinned ? Accent : Muted);
        pin.Cursor = WI.Cursors.Hand; pin.ToolTip = pinned ? "Pinned to the tray menu" : "Pin to the tray menu";
        pin.Padding = new W.Thickness(6, 2, 2, 2); pin.Background = WM.Brushes.Transparent;
        pin.MouseLeftButtonDown += (_, e) => e.Handled = true;
        pin.MouseLeftButtonUp += (_, e) => { e.Handled = true; TogglePin(st.Name); };
        _stylePins[st.Name] = pin;
        WC.DockPanel.SetDock(pin, WC.Dock.Right);
        label.Children.Add(pin);
        if (_cfg.IsCustomized(st.Name))
        {
            var dot = new WC.Border { Width = 6, Height = 6, CornerRadius = new W.CornerRadius(3), Background = B(Accent), Margin = new W.Thickness(8, 1, 0, 0), VerticalAlignment = W.VerticalAlignment.Center, ToolTip = "Has its own look" };
            WC.DockPanel.SetDock(dot, WC.Dock.Right); label.Children.Add(dot);
        }
        var name = Text(st.Name, 13.5, Ink, W.FontWeights.SemiBold); name.TextWrapping = W.TextWrapping.NoWrap; name.TextTrimming = W.TextTrimming.CharacterEllipsis; name.ToolTip = st.Description;
        label.Children.Add(name);
        var inner = new WC.Grid();
        inner.Children.Add(art); inner.Children.Add(label);
        var card = Surface(18, 0.06, inner);
        var ring = Ring(18, selected);
        card.Children.Insert(0, ring);
        _styleRings[st.Name] = ring;
        card.Cursor = WI.Cursors.Hand;
        HoverLift(card);
        System.Windows.Automation.AutomationProperties.SetName(card, "Style " + st.Name);
        System.Windows.Automation.AutomationProperties.SetName(pin, "Pin " + st.Name);
        card.MouseLeftButtonUp += (_, _) => SelectStyle(st);
        return card;
    }

    /// <summary>Gentle lift on hover (scale), without touching layout.</summary>
    static void HoverLift(W.FrameworkElement card)
    {
        card.RenderTransformOrigin = new W.Point(0.5, 0.5);
        var scale = new WM.ScaleTransform(1, 1); card.RenderTransform = scale;
        var ease = new WA.CubicEase { EasingMode = WA.EasingMode.EaseOut };
        void To(double v)
        {
            scale.BeginAnimation(WM.ScaleTransform.ScaleXProperty, new WA.DoubleAnimation(v, TimeSpan.FromMilliseconds(160)) { EasingFunction = ease });
            scale.BeginAnimation(WM.ScaleTransform.ScaleYProperty, new WA.DoubleAnimation(v, TimeSpan.FromMilliseconds(160)) { EasingFunction = ease });
        }
        card.MouseEnter += (_, _) => { WC.Panel.SetZIndex(card, 10); To(1.025); };
        card.MouseLeave += (_, _) => { WC.Panel.SetZIndex(card, 0); To(1.0); };
    }

    W.UIElement SizePage()
    {
        var p = new WC.StackPanel();
        string style = _cfg.Style;
        var extra = EngineConfig.ExtraOption(style);
        bool caption = style is "Movie Subtitle" or "Closed Captions", glow = style == "Glow";
        WM.Color Col(string role, WM.Color fallback) => HsvPicker.TryHex(_cfg.GetColor(role) ?? "", out var c) ? c : fallback;
        var ct = Col("text", WM.Colors.White); var ch = Col("highlight", Accent); var cs = Col("secondary", WM.Color.FromArgb(0x99, 255, 255, 255));

        // a live sample in this style's own font, letter case, and colours
        var line = new WC.TextBlock { TextAlignment = W.TextAlignment.Center, TextWrapping = W.TextWrapping.Wrap, FontFamily = SyncroByt.Core.Fonts.Family(_cfg.Font), FontWeight = caption ? W.FontWeights.Medium : W.FontWeights.Bold };
        line.Inlines.Add(new System.Windows.Documents.Run(SyncroByt.Core.Fonts.ApplyCase("Every clock in the ", _cfg.TextCase)) { Foreground = B(ct) });
        line.Inlines.Add(new System.Windows.Documents.Run(SyncroByt.Core.Fonts.ApplyCase("city slows down", _cfg.TextCase)) { Foreground = B(style == "Movie Subtitle" ? ct : caption ? cs : ch) });
        var fx = new WM.Effects.DropShadowEffect { Color = ch, ShadowDepth = 0, BlurRadius = 30, Opacity = 0 };
        if (glow) line.Effect = fx;
        var band = new WC.Border { CornerRadius = new W.CornerRadius(style == "Closed Captions" ? 6 : 9), Padding = new W.Thickness(20, 8, 20, 10), Child = line, HorizontalAlignment = W.HorizontalAlignment.Center, VerticalAlignment = W.VerticalAlignment.Center };
        double scale = _cfg.TextScale, op = _cfg.Opacity, ex = _cfg.Extra;
        void Preview()
        {
            line.FontSize = 34 * scale; band.Opacity = op;
            band.Background = caption ? B((byte)(255 * ex), 0, 0, 0) : null;
            if (glow) { fx.BlurRadius = 14 + 32 * ex; fx.Opacity = Math.Min(1, 0.25 + 1.25 * ex) * 0.85; }
        }
        Preview();
        var stage = new WC.Grid { MinHeight = 190, Margin = new W.Thickness(24, 26, 24, 26) };
        stage.Children.Add(band);
        p.Children.Add(Surface(22, 0.05, stage, raised: true));

        var controls = new WC.StackPanel();
        controls.Children.Add(SliderRow("Size", "How big the words are", 0.5, 1.6, scale, v => $"{Math.Round(v * 100)}%", "A", "A",
            v => { scale = v; Preview(); CommitLater(() => { _cfg.TextScale = v; Changed(); }); },
            v => { scale = v; Preview(); CommitNow(); _cfg.TextScale = v; Changed(); }));
        controls.Children.Add(Divider());
        controls.Children.Add(SliderRow("Opacity", "See-through or solid", 0.2, 1, op, v => $"{Math.Round(v * 100)}%", "Faint", "Solid",
            v => { op = v; Preview(); _cfg.Opacity = v; },              // the lyrics follow straight away (nothing to rebuild)
            v => { op = v; Preview(); _cfg.Opacity = v; Changed(); }));
        if (extra is { } x)
        {
            controls.Children.Add(Divider());
            controls.Children.Add(SliderRow(x.Label, $"Only {style} has this", 0, 1, ex, v => $"{Math.Round(v * 100)}%", x.Low, x.High,
                v => { ex = v; Preview(); CommitLater(() => { _cfg.Extra = v; Changed(); }); },
                v => { ex = v; Preview(); CommitNow(); _cfg.Extra = v; Changed(); }));
        }
        if (EngineConfig.VariantOption(style) is { } vo)
        {
            controls.Children.Add(Divider());
            controls.Children.Add(ChoiceRow(vo.Label, vo.Hint, vo.Options, _cfg.Variant, v => { _cfg.Variant = v; Changed(); }));
        }
        if (EngineConfig.Variant2Option(style) is { } vo2)
        {
            controls.Children.Add(Divider());
            controls.Children.Add(ChoiceRow(vo2.Label, vo2.Hint, vo2.Options, _cfg.Variant2, v => { _cfg.Variant2 = v; Changed(); }));
        }
        var card = Surface(20, 0.06, controls);
        card.Margin = new W.Thickness(0, 18, 0, 0);
        p.Children.Add(card);
        var reset = PillButton("Reset size & look", () => { _cfg.ResetSizeLook(); Changed(); Show("size", force: true); });
        reset.HorizontalAlignment = W.HorizontalAlignment.Left; reset.Margin = new W.Thickness(2, 18, 0, 0);
        p.Children.Add(reset);
        p.Children.Add(Note($"These settings belong to {style}. Every style keeps its own."));
        return p;
    }

    // ---- the Animation page ----
    readonly Dictionary<string, string> _animTab = new();   // the tab last open, for each style
    readonly WC.Border _previewBox = new();
    const double MinPreview = 170;

    /// <summary>The little picture on a tab.</summary>
    static char TabGlyph(string group) => group switch
    {
        "Stars" => '', "Motion" => '', "Words" => '', "Sky" => '',
        "Bubbles" => '', "Typing" => '', "Hero" => '', "Effects" => '',
        "Vine" => '\uE706', "Lens" => '\uE722', "Layout" => '\uE80A', _ => '\uE713',
    };

    /// <summary>Animation: the style itself, playing, with its settings in tabs underneath (both stay put), so only a
    /// handful are shown at a time, side by side. A change shows straight away in the preview, and on the desktop.</summary>
    W.UIElement AnimationPage()
    {
        string style = _cfg.Style;
        var groups = EngineConfig.Options(style).GroupBy(o => o.Group).Select(g => (Name: g.Key, Items: g.ToArray())).ToList();
        if (!_animTab.TryGetValue(style, out var open) || groups.All(g => g.Name != open)) open = groups[0].Name;

        _previewBox.Child = null;
        _previewBox.Child = Surface(22, 0.05, new StylePreview(_cfg), raised: true);
        (_previewBox.Parent as WC.Panel)?.Children.Remove(_previewBox);

        // ---- the tabs: one bright pill that slides to the tab you pick ----
        var pill = new WC.Border { CornerRadius = new W.CornerRadius(11), Background = B(Accent), HorizontalAlignment = W.HorizontalAlignment.Left, IsHitTestVisible = false };
        var slide = new WM.TranslateTransform(); pill.RenderTransform = slide;
        var tabs = new WC.StackPanel { Orientation = WC.Orientation.Horizontal };
        var strip = new WC.Grid { Children = { pill, tabs } };
        var track = new WC.Border { CornerRadius = new W.CornerRadius(14), Padding = new W.Thickness(4), Height = 46, Background = B(14, 255, 255, 255), BorderBrush = B(24, 255, 255, 255), BorderThickness = new W.Thickness(1), HorizontalAlignment = W.HorizontalAlignment.Left, Child = strip };
        var parts = new Dictionary<string, (WC.Border Tab, WC.TextBlock Glyph, WC.TextBlock Label, WC.Border Count, WC.TextBlock Number)>();
        var host = new WC.Grid();
        var reset = PillButton("Reset all", () => { _cfg.ResetOptions(); _cfg.ResetExtra(); Changed(); Show("animation", force: true); });
        reset.HorizontalAlignment = W.HorizontalAlignment.Right;

        int ChangedIn((string Name, StyleOption[] Items) g) =>
            g.Items.Count(o => Math.Abs(_cfg.GetOption(o) - o.Default) > 1e-6) + (StyleOptions.ExtraGroup(style) == g.Name && _cfg.ExtraChanged ? 1 : 0);

        // how many settings on each tab were changed, and whether there's anything to reset
        void Marks()
        {
            int all = 0;
            foreach (var g in groups)
            {
                int n = ChangedIn(g); all += n;
                var p = parts[g.Name];
                bool on = g.Name == open;
                p.Number.Text = n.ToString();
                p.Count.Visibility = n > 0 ? W.Visibility.Visible : W.Visibility.Collapsed;
                var dark = WM.Color.FromRgb(0x12, 0x0A, 0x20);
                p.Glyph.Foreground = p.Label.Foreground = B(on ? dark : Muted);
                p.Count.Background = on ? B(60, 0x12, 0x0A, 0x20) : B(60, Accent.R, Accent.G, Accent.B);
                p.Number.Foreground = B(on ? dark : Accent);
            }
            reset.Visibility = all > 0 ? W.Visibility.Visible : W.Visibility.Hidden;
        }

        void MovePill(bool animate)
        {
            var tab = parts[open].Tab;
            if (tab.ActualWidth <= 0) return;
            double x = tab.TranslatePoint(new W.Point(0, 0), strip).X, w = tab.ActualWidth;
            if (!animate || double.IsNaN(pill.Width))
            {
                slide.BeginAnimation(WM.TranslateTransform.XProperty, null); pill.BeginAnimation(WidthProperty, null);
                slide.X = x; pill.Width = w;
                return;
            }
            var ease = new WA.QuinticEase { EasingMode = WA.EasingMode.EaseOut };
            slide.BeginAnimation(WM.TranslateTransform.XProperty, new WA.DoubleAnimation(x, TimeSpan.FromMilliseconds(260)) { EasingFunction = ease });
            pill.BeginAnimation(WidthProperty, new WA.DoubleAnimation(w, TimeSpan.FromMilliseconds(260)) { EasingFunction = ease });
        }

        void Open(string name, bool animate)
        {
            open = name; _animTab[style] = name;
            var body = OptionGrid(groups.First(g => g.Name == name).Items, style, name, Marks);
            host.Children.Clear(); host.Children.Add(body);
            Marks();
            MovePill(animate);
            if (!animate) return;
            _glideTo = double.NaN; _scroll?.ScrollToTop();
            Enter(body, 8);
        }

        foreach (var g in groups)
        {
            var glyph = Icon(TabGlyph(g.Name), 14, Muted);
            var label = new WC.TextBlock { Text = g.Name, FontSize = 13.5, FontWeight = W.FontWeights.SemiBold, FontFamily = UiFont, Margin = new W.Thickness(9, 0, 0, 1), VerticalAlignment = W.VerticalAlignment.Center };
            var number = new WC.TextBlock { FontSize = 11, FontWeight = W.FontWeights.SemiBold, FontFamily = UiFont, HorizontalAlignment = W.HorizontalAlignment.Center };
            var count = new WC.Border { CornerRadius = new W.CornerRadius(8), MinWidth = 17, Padding = new W.Thickness(4, 0, 4, 1), Margin = new W.Thickness(8, 0, 0, 0), VerticalAlignment = W.VerticalAlignment.Center, Child = number };
            var row = new WC.StackPanel { Orientation = WC.Orientation.Horizontal, VerticalAlignment = W.VerticalAlignment.Center, Children = { glyph, label, count } };
            var tab = new WC.Border { Padding = new W.Thickness(16, 0, 16, 0), Background = WM.Brushes.Transparent, Cursor = WI.Cursors.Hand, Child = row };
            string name = g.Name;
            tab.MouseEnter += (_, _) => { if (open != name) glyph.Foreground = label.Foreground = B(Ink); };
            tab.MouseLeave += (_, _) => { if (open != name) glyph.Foreground = label.Foreground = B(Muted); };
            tab.MouseLeftButtonUp += (_, _) => { if (open != name) Open(name, true); };
            tab.SizeChanged += (_, _) => MovePill(false);   // a count appearing makes a tab wider
            System.Windows.Automation.AutomationProperties.SetName(tab, "Tab " + name);
            tabs.Children.Add(tab);
            parts[name] = (tab, glyph, label, count, number);
        }

        var bar = new WC.Grid { Margin = new W.Thickness(0, 14, 0, 4) };
        bar.Children.Add(track); bar.Children.Add(reset);
        _pinned.Child = new WC.StackPanel { Children = { _previewBox, bar } };
        _pinned.Visibility = W.Visibility.Visible;
        Open(open, false);

        var page = new WC.StackPanel();
        page.Children.Add(host);
        var note = Note($"These settings belong to {style}. Every style keeps its own."); ((W.FrameworkElement)note).Margin = new W.Thickness(6, 8, 0, 0);
        page.Children.Add(note);
        return page;
    }

    /// <summary>One tab's settings, two side by side. A setting with several choices takes a whole row, and one that only
    /// matters while another is switched on is dimmed while that's off.</summary>
    W.UIElement OptionGrid(StyleOption[] items, string style, string group, Action marks)
    {
        var grid = new WC.Grid { Margin = new W.Thickness(-5, 4, -5, 0) };
        grid.ColumnDefinitions.Add(new WC.ColumnDefinition()); grid.ColumnDefinitions.Add(new WC.ColumnDefinition());
        var needs = new List<(W.UIElement Tile, string Key)>();

        void Dim()
        {
            foreach (var (tile, key) in needs)
            {
                var o = EngineConfig.Options(style).First(x => x.Key == key);
                bool on = _cfg.GetOption(o) >= 0.5;
                tile.IsHitTestVisible = on;
                FadeTo(tile, on ? 1 : 0.38, 140);
            }
        }

        // the wide ones first, then the rest in pairs (one left over at the end takes the whole row)
        var tiles = new List<(W.FrameworkElement Tile, bool Wide)>();
        foreach (var o in items.OrderBy(o => o.Kind == OptionKind.Choice ? 0 : 1))
        {
            void Set(double to) { _cfg.SetOption(o, to); Changed(); marks(); Dim(); }
            double v = _cfg.GetOption(o);
            var tile = o.Kind switch
            {
                OptionKind.Toggle => ToggleTile(o.Label, o.Hint, v >= 0.5, on => Set(on ? 1 : 0)),
                OptionKind.Choice => ChoiceTile(o.Label, o.Hint, o.Choices, (int)v, (int)o.Default, pick => Set(pick)),
                _ => SliderTile(o.Label, o.Hint, o.Low, o.High, v, o.Default,
                    // most settings just take effect as you drag; ones that lay the words out again wait for a pause
                    x => { if (o.Rebuild) CommitLater(() => Set(x)); else _cfg.SetOption(o, x); },
                    x => { CommitNow(); Set(x); }),
            };
            if (o.Needs != null) needs.Add((tile, o.Needs));
            tiles.Add((tile, o.Kind == OptionKind.Choice));
        }
        // the style's own extra setting belongs with these too (it's on the Size & look page as well)
        if (StyleOptions.ExtraGroup(style) == group && EngineConfig.ExtraOption(style) is { } extra)
            tiles.Add((SliderTile(extra.Label, "Also on the Size & look page", extra.Low, extra.High, _cfg.Extra, _cfg.ExtraDefault,
                x => CommitLater(() => { _cfg.Extra = x; Changed(); marks(); }),
                x => { CommitNow(); if (Math.Abs(x - _cfg.ExtraDefault) < 1e-6) _cfg.ResetExtra(); else _cfg.Extra = x; Changed(); marks(); }), false));

        int row = -1, col = 0, left = tiles.Count(t => !t.Wide);
        foreach (var (tile, wide) in tiles)
        {
            bool whole = wide || (left == 1 && col == 0);
            if (whole || col == 0) { row++; grid.RowDefinitions.Add(new WC.RowDefinition { Height = W.GridLength.Auto }); }
            tile.Margin = new W.Thickness(5);
            WC.Grid.SetRow(tile, row);
            if (whole) { WC.Grid.SetColumnSpan(tile, 2); col = 0; } else { WC.Grid.SetColumn(tile, col); col = 1 - col; }
            if (!wide) left--;
            grid.Children.Add(tile);
        }
        foreach (var (tile, key) in needs) if (_cfg.GetOption(EngineConfig.Options(style).First(x => x.Key == key)) < 0.5) { tile.Opacity = 0.38; tile.IsHitTestVisible = false; }
        return grid;
    }

    /// <summary>A setting's name, with what it does underneath (cut short if there's no room; pointing at it shows it all).</summary>
    static WC.StackPanel TileName(string title, string hint)
    {
        var name = new WC.StackPanel { VerticalAlignment = W.VerticalAlignment.Center, Background = WM.Brushes.Transparent, ToolTip = hint };
        var t = Text(title, 14, Ink, W.FontWeights.SemiBold); t.TextWrapping = W.TextWrapping.NoWrap; t.TextTrimming = W.TextTrimming.CharacterEllipsis;
        var h = Text(hint, 12, Muted); h.TextWrapping = W.TextWrapping.NoWrap; h.TextTrimming = W.TextTrimming.CharacterEllipsis; h.Margin = new W.Thickness(0, 1, 0, 0);
        name.Children.Add(t); name.Children.Add(h);
        return name;
    }

    /// <summary>The small arrow beside a setting that was changed: puts just that one back.</summary>
    static WC.TextBlock UndoIcon(Action click)
    {
        var u = Icon('', 12, Muted);
        u.Padding = new W.Thickness(8, 5, 2, 5); u.Background = WM.Brushes.Transparent; u.Cursor = WI.Cursors.Hand; u.ToolTip = "Put this back"; u.VerticalAlignment = W.VerticalAlignment.Center;
        u.MouseEnter += (_, _) => u.Foreground = B(Accent); u.MouseLeave += (_, _) => u.Foreground = B(Muted);
        u.MouseLeftButtonUp += (_, e) => { e.Handled = true; click(); };
        return u;
    }

    static W.FrameworkElement SliderTile(string title, string hint, string low, string high, double val, double def, Action<double> live, Action<double> done)
    {
        static string Percent(double v) => $"{Math.Round(v * 100)}%";
        var slider = new GlassSlider(0, 1, val) { Height = 28 };
        var value = Text(Percent(val), 14, Ink, W.FontWeights.SemiBold); value.VerticalAlignment = W.VerticalAlignment.Center;
        WC.TextBlock undo = null!;
        void Mark(double v) { value.Text = Percent(v); undo.Visibility = Math.Abs(v - def) > 0.004 ? W.Visibility.Visible : W.Visibility.Collapsed; }
        undo = UndoIcon(() => { slider.Value = def; Mark(def); done(def); });
        Mark(val);
        var head = new WC.DockPanel();
        WC.DockPanel.SetDock(undo, WC.Dock.Right); head.Children.Add(undo);
        WC.DockPanel.SetDock(value, WC.Dock.Right); head.Children.Add(value);
        head.Children.Add(TileName(title, hint));
        slider.Changing += v => { Mark(v); live(v); };
        slider.Committed += v => { Mark(v); done(v); };
        System.Windows.Automation.AutomationProperties.SetName(slider, title + " slider");
        var line = new WC.DockPanel { Margin = new W.Thickness(0, 6, 0, 0) };
        var l = Text(low, 11.5, Faint); l.VerticalAlignment = W.VerticalAlignment.Center; l.Margin = new W.Thickness(0, 0, 8, 0);
        var r = Text(high, 11.5, Faint); r.VerticalAlignment = W.VerticalAlignment.Center; r.Margin = new W.Thickness(8, 0, 0, 0);
        WC.DockPanel.SetDock(l, WC.Dock.Left); WC.DockPanel.SetDock(r, WC.Dock.Right);
        line.Children.Add(l); line.Children.Add(r); line.Children.Add(slider);
        return Surface(16, 0.06, new WC.StackPanel { Margin = new W.Thickness(16, 11, 14, 8), Children = { head, line } });
    }

    static W.FrameworkElement ToggleTile(string title, string hint, bool on, Action<bool> changed)
    {
        var sw = Switch(on, changed); sw.VerticalAlignment = W.VerticalAlignment.Center; sw.Margin = new W.Thickness(12, 0, 0, 0);
        System.Windows.Automation.AutomationProperties.SetName(sw, title + " switch");
        var d = new WC.DockPanel { Margin = new W.Thickness(16, 11, 16, 11) };
        WC.DockPanel.SetDock(sw, WC.Dock.Right);
        d.Children.Add(sw); d.Children.Add(TileName(title, hint));
        return Surface(16, 0.06, d);
    }

    /// <summary>A setting with a few choices, on one line: its name on the left, a chip for each choice on the right.</summary>
    static W.FrameworkElement ChoiceTile(string title, string hint, string[] choices, int val, int def, Action<int> pick)
    {
        var chips = new List<(WC.Border Chip, WC.TextBlock Label)>();
        WC.TextBlock undo = null!;
        int chosen = val;
        void Paint()
        {
            for (int i = 0; i < chips.Count; i++)
            {
                bool on = i == chosen;
                chips[i].Chip.Background = on ? B(Accent) : B(14, 255, 255, 255);
                chips[i].Chip.BorderBrush = on ? B(150, 255, 255, 255) : B(26, 255, 255, 255);
                chips[i].Label.Foreground = on ? B(WM.Color.FromRgb(0x12, 0x0A, 0x20)) : B(Ink);
            }
            undo.Visibility = chosen != def ? W.Visibility.Visible : W.Visibility.Hidden;
        }
        void Choose(int i) { if (i == chosen) return; chosen = i; Paint(); pick(i); }
        undo = UndoIcon(() => Choose(def));
        var row = new System.Windows.Controls.Primitives.UniformGrid { Rows = 1, VerticalAlignment = W.VerticalAlignment.Center };
        for (int i = 0; i < choices.Length; i++)
        {
            int me = i;
            var label = new WC.TextBlock { Text = choices[i], FontSize = 12.5, FontFamily = UiFont, FontWeight = W.FontWeights.SemiBold, HorizontalAlignment = W.HorizontalAlignment.Center };
            var chip = new WC.Border { CornerRadius = new W.CornerRadius(10), BorderThickness = new W.Thickness(1), Padding = new W.Thickness(4, 7, 4, 8), Margin = new W.Thickness(3, 0, 3, 0), Child = label, Cursor = WI.Cursors.Hand };
            chip.MouseLeftButtonUp += (_, _) => Choose(me);
            chips.Add((chip, label)); row.Children.Add(chip);
        }
        Paint();
        var d = new WC.Grid { Margin = new W.Thickness(16, 9, 10, 9) };
        d.ColumnDefinitions.Add(new WC.ColumnDefinition { Width = new W.GridLength(1, W.GridUnitType.Star) });
        d.ColumnDefinitions.Add(new WC.ColumnDefinition { Width = W.GridLength.Auto });
        d.ColumnDefinitions.Add(new WC.ColumnDefinition { Width = new W.GridLength(2.2, W.GridUnitType.Star) });
        var name = TileName(title, hint);
        undo.Margin = new W.Thickness(0, 0, 8, 0);
        WC.Grid.SetColumn(undo, 1); WC.Grid.SetColumn(row, 2);
        d.Children.Add(name); d.Children.Add(undo); d.Children.Add(row);
        return Surface(16, 0.06, d);
    }

    static W.UIElement Divider() => new WC.Border { Height = 1, Background = B(22, 255, 255, 255), Margin = new W.Thickness(20, 0, 20, 0) };

    /// <summary>A labelled row of choices (one is picked): title and hint, then a chip for each option.</summary>
    static W.FrameworkElement ChoiceRow(string title, string hint, string[] options, string current, Action<string> pick)
    {
        var g = new WC.StackPanel { Margin = new W.Thickness(20, 15, 20, 14) };
        g.Children.Add(Text(title, 14.5, Ink));
        var h = Text(hint, 12.5, Muted); h.Margin = new W.Thickness(0, 2, 0, 10); g.Children.Add(h);
        var row = new System.Windows.Controls.Primitives.UniformGrid { Columns = options.Length, Margin = new W.Thickness(-4, 0, -4, 0) };
        string chosen = Array.IndexOf(options, current) >= 0 ? current : options[0];
        var chips = new List<(string opt, WC.Border chip, WC.TextBlock label)>();
        void Paint()
        {
            foreach (var (opt, chip, label) in chips)
            {
                bool on = opt == chosen;
                chip.Background = on ? B(Accent) : B(16, 255, 255, 255);
                chip.BorderBrush = on ? B(150, 255, 255, 255) : B(30, 255, 255, 255);
                label.Foreground = on ? B(WM.Color.FromRgb(0x12, 0x0A, 0x20)) : B(Ink);
            }
        }
        foreach (var opt in options)
        {
            var label = new WC.TextBlock { Text = opt, FontSize = 13, FontFamily = UiFont, FontWeight = W.FontWeights.SemiBold, HorizontalAlignment = W.HorizontalAlignment.Center };
            var chip = new WC.Border { CornerRadius = new W.CornerRadius(10), BorderThickness = new W.Thickness(1), Padding = new W.Thickness(8, 8, 8, 9), Margin = new W.Thickness(4, 0, 4, 0), Child = label, Cursor = WI.Cursors.Hand };
            chip.MouseLeftButtonUp += (_, _) => { if (chosen == opt) return; chosen = opt; Paint(); pick(opt); };
            chips.Add((opt, chip, label));
            row.Children.Add(chip);
        }
        Paint();
        g.Children.Add(row);
        return g;
    }

    /// <summary>A labelled slider row: title and hint on the left, the value on the right, the slider underneath.</summary>
    static W.FrameworkElement SliderRow(string title, string hint, double min, double max, double val, Func<double, string> fmt, string? low, string? high, Action<double> live, Action<double> done)
    {
        var g = new WC.StackPanel { Margin = new W.Thickness(20, 15, 20, 12) };
        var head = new WC.DockPanel();
        var value = Text(fmt(val), 15, Ink, W.FontWeights.SemiBold); value.VerticalAlignment = W.VerticalAlignment.Center;
        WC.DockPanel.SetDock(value, WC.Dock.Right); head.Children.Add(value);
        var names = new WC.StackPanel();
        names.Children.Add(Text(title, 14.5, Ink));
        var h = Text(hint, 12.5, Muted); h.Margin = new W.Thickness(0, 2, 0, 0); names.Children.Add(h);
        head.Children.Add(names);
        g.Children.Add(head);
        var row = new WC.DockPanel { Margin = new W.Thickness(0, 8, 0, 0) };
        if (low != null) { var l = Text(low, low == "A" ? 14 : 12, low == "A" ? Muted : Faint); l.VerticalAlignment = W.VerticalAlignment.Center; l.Margin = new W.Thickness(0, 0, 10, 0); WC.DockPanel.SetDock(l, WC.Dock.Left); row.Children.Add(l); }
        if (high != null) { var r = Text(high, high == "A" ? 22 : 12, high == "A" ? Ink : Faint); r.VerticalAlignment = W.VerticalAlignment.Center; r.Margin = new W.Thickness(10, 0, 0, 0); WC.DockPanel.SetDock(r, WC.Dock.Right); row.Children.Add(r); }
        var slider = new GlassSlider(min, max, val);
        slider.Changing += v => { value.Text = fmt(v); live(v); };
        slider.Committed += v => { value.Text = fmt(v); done(v); };
        System.Windows.Automation.AutomationProperties.SetName(slider, title + " slider");
        row.Children.Add(slider);
        g.Children.Add(row);
        return g;
    }

    /// <summary>Position: a small picture of your screen where you drag the lyrics to their place. The lyrics on the real
    /// screen follow live, and stay fixed and click-through there: this page is the only way to move them.</summary>
    W.UIElement PositionPage()
    {
        var p = new WC.StackPanel();
        string style = _cfg.Style;
        var (ax, ay) = EngineConfig.Anchor(style);
        const double SW = 640, SH = 360;

        var screen = new WC.Grid { Width = SW, Height = SH, Clip = new WM.RectangleGeometry(new W.Rect(0, 0, SW, SH), 14, 14) };
        screen.Children.Add(new WC.Border { CornerRadius = new W.CornerRadius(14), Background = new WM.LinearGradientBrush(WM.Color.FromRgb(0x1C, 0x1A, 0x26), WM.Color.FromRgb(0x0B, 0x0B, 0x0F), 70) });
        // a faint grid and a soft "wallpaper" light, so it reads as a desktop
        var gridLines = new WM.DrawingBrush
        {
            TileMode = WM.TileMode.Tile, Viewport = new W.Rect(0, 0, 40, 40), ViewportUnits = WM.BrushMappingMode.Absolute,
            Drawing = new WM.GeometryDrawing(null, new WM.Pen(B(12, 255, 255, 255), 1), new WM.GeometryGroup { Children = { new WM.LineGeometry(new W.Point(0, 0), new W.Point(40, 0)), new WM.LineGeometry(new W.Point(0, 0), new W.Point(0, 40)) } }),
        };
        screen.Children.Add(StyleArt.Picture("desktop", 960));
        // its taskbar
        var task = new WC.StackPanel { Orientation = WC.Orientation.Horizontal, HorizontalAlignment = W.HorizontalAlignment.Center, VerticalAlignment = W.VerticalAlignment.Center };
        foreach (var c in new[] { WM.Color.FromRgb(0x6F, 0xA8, 0xFF), WM.Color.FromRgb(0xFF, 0xC0, 0x5C), WM.Color.FromRgb(0x5F, 0xE0, 0xA8), Accent, WM.Color.FromRgb(0xFF, 0x7A, 0xA8) })
            task.Children.Add(new WC.Border { Width = 8, Height = 8, CornerRadius = new W.CornerRadius(2.5), Background = B(c), Margin = new W.Thickness(4, 0, 4, 0), Opacity = 0.9 });
        screen.Children.Add(new WC.Border { Height = 17, VerticalAlignment = W.VerticalAlignment.Bottom, Background = B(190, 10, 9, 20), Child = task, IsHitTestVisible = false });
        var vGuide = new WS.Rectangle { Width = 1, Fill = B(Accent), HorizontalAlignment = W.HorizontalAlignment.Center, Opacity = 0, IsHitTestVisible = false };
        var hGuide = new WS.Rectangle { Height = 1, Fill = B(Accent), VerticalAlignment = W.VerticalAlignment.Top, Opacity = 0, IsHitTestVisible = false };
        screen.Children.Add(vGuide); screen.Children.Add(hGuide);
        screen.Children.Add(new WC.Border { CornerRadius = new W.CornerRadius(14), BorderThickness = new W.Thickness(1), BorderBrush = B(34, 255, 255, 255), IsHitTestVisible = false });

        // the lyrics, in the style's own font and colours
        WM.Color Col(string role, WM.Color fallback) => HsvPicker.TryHex(_cfg.GetColor(role) ?? "", out var c) ? c : fallback;
        var sample = new WC.TextBlock { FontFamily = SyncroByt.Core.Fonts.Family(_cfg.Font), FontWeight = W.FontWeights.Bold, FontSize = 17 * _cfg.TextScale, Margin = new W.Thickness(14, 7, 14, 8), TextWrapping = W.TextWrapping.NoWrap };
        sample.Inlines.Add(new System.Windows.Documents.Run("Every clock in the ") { Foreground = B(Col("text", WM.Colors.White)) });
        sample.Inlines.Add(new System.Windows.Documents.Run("city") { Foreground = B(Col("highlight", Accent)) });
        var outline = new WS.Rectangle { RadiusX = 10, RadiusY = 10, Stroke = B(200, Accent.R, Accent.G, Accent.B), StrokeThickness = 1.2, StrokeDashArray = new WM.DoubleCollection { 4, 3 }, Fill = B(30, AccentDeep.R, AccentDeep.G, AccentDeep.B) };
        var chip = new WC.Grid { Cursor = WI.Cursors.SizeAll, Opacity = Math.Max(0.35, _cfg.Opacity) };
        chip.Children.Add(outline); chip.Children.Add(sample);
        var move = new WM.TranslateTransform(); chip.RenderTransform = move;
        var canvas = new WC.Canvas { Background = WM.Brushes.Transparent, Cursor = WI.Cursors.Hand };
        canvas.Children.Add(chip);
        screen.Children.Add(canvas);
        System.Windows.Automation.AutomationProperties.SetName(chip, "Lyrics handle");
        System.Windows.Automation.AutomationProperties.SetName(canvas, "Screen picture");

        var readout = Text("", 13.5, Muted);
        GlassSlider? sx = null, sy = null;
        void Place(bool animate)
        {
            chip.Measure(new W.Size(double.PositiveInfinity, double.PositiveInfinity));
            var sz = chip.DesiredSize;
            double x = (ax + _cfg.OffsetX) * SW - sz.Width / 2, y = (ay + _cfg.OffsetY) * SH - sz.Height / 2;
            if (animate)
            {
                var ease = new WA.CubicEase { EasingMode = WA.EasingMode.EaseOut };
                move.BeginAnimation(WM.TranslateTransform.XProperty, new WA.DoubleAnimation(x, TimeSpan.FromMilliseconds(320)) { EasingFunction = ease });
                move.BeginAnimation(WM.TranslateTransform.YProperty, new WA.DoubleAnimation(y, TimeSpan.FromMilliseconds(320)) { EasingFunction = ease });
            }
            else
            {
                move.BeginAnimation(WM.TranslateTransform.XProperty, null); move.BeginAnimation(WM.TranslateTransform.YProperty, null);
                move.X = x; move.Y = y;
            }
            string Pct(double v) => v == 0 ? "0%" : $"{(v > 0 ? "+" : "−")}{Math.Abs(v * 100):0.#}%";
            readout.Text = _cfg.OffsetX == 0 && _cfg.OffsetY == 0 ? "In its usual spot" : $"Moved  {Pct(_cfg.OffsetX)} across  ·  {Pct(_cfg.OffsetY)} down";
            if (sx != null) sx.Value = _cfg.OffsetX;
            if (sy != null) sy.Value = _cfg.OffsetY;
        }

        // drag the lyrics (snaps to the middle and to the style's own line), or click anywhere to send them there
        W.Point grab = default; bool dragging = false;
        void MoveTo(double fx, double fy, bool snap)
        {
            fx = Math.Clamp(fx, 0.04, 0.96); fy = Math.Clamp(fy, 0.05, 0.95);
            bool sv = false, sh = false; double hy = 0;
            if (snap)
            {
                if (Math.Abs(fx - 0.5) < 0.018) { fx = 0.5; sv = true; }
                foreach (var target in new[] { ay, 0.5 })
                    if (!sh && Math.Abs(fy - target) < 0.022) { fy = target; sh = true; hy = target; }
            }
            vGuide.Opacity = sv ? 0.8 : 0; hGuide.Opacity = sh ? 0.8 : 0; hGuide.Margin = new W.Thickness(0, hy * SH, 0, 0);
            _cfg.OffsetX = Math.Round(fx - ax, 4); _cfg.OffsetY = Math.Round(fy - ay, 4);   // the real lyrics follow at once
        }
        chip.MouseLeftButtonDown += (_, e) =>
        {
            var pt = e.GetPosition(canvas);
            grab = new W.Point(pt.X - (ax + _cfg.OffsetX) * SW, pt.Y - (ay + _cfg.OffsetY) * SH);
            dragging = true; chip.CaptureMouse(); e.Handled = true;
        };
        chip.MouseMove += (_, e) =>
        {
            if (!dragging) return;
            var pt = e.GetPosition(canvas);
            MoveTo((pt.X - grab.X) / SW, (pt.Y - grab.Y) / SH, true);
            Place(false);
        };
        chip.MouseLeftButtonUp += (_, e) =>
        {
            if (!dragging) return;
            dragging = false; chip.ReleaseMouseCapture(); e.Handled = true;
            FadeTo(vGuide, 0, 300); FadeTo(hGuide, 0, 300);
            Changed();
        };
        canvas.MouseLeftButtonUp += (_, e) =>
        {
            var pt = e.GetPosition(canvas);
            MoveTo(pt.X / SW, pt.Y / SH, true);
            FadeTo(vGuide, 0, 400); FadeTo(hGuide, 0, 400);
            Place(true); Changed();
        };

        var view = new WC.Viewbox { Child = screen, Stretch = WM.Stretch.Uniform, MaxWidth = 820, Margin = new W.Thickness(22, 22, 22, 14) };
        var top = new WC.StackPanel();
        top.Children.Add(view);
        var bar = new WC.DockPanel { Margin = new W.Thickness(24, 0, 22, 18) };
        var presets = new WC.StackPanel { Orientation = WC.Orientation.Horizontal };
        void Preset(string label, double? fy)
        {
            var b = PillButton(label, () =>
            {
                if (fy is double y) { _cfg.OffsetX = 0; _cfg.OffsetY = Math.Round(y - ay, 4); } else { _cfg.OffsetX = 0; _cfg.OffsetY = 0; }
                Place(true); Changed();
            });
            b.Margin = new W.Thickness(8, 0, 0, 0); presets.Children.Add(b);
        }
        Preset("Top", 0.16); Preset("Middle", 0.5); Preset("Bottom", 0.84); Preset("Reset", null);
        WC.DockPanel.SetDock(presets, WC.Dock.Right);
        bar.Children.Add(presets);
        readout.VerticalAlignment = W.VerticalAlignment.Center;
        bar.Children.Add(readout);
        top.Children.Add(bar);
        p.Children.Add(Surface(22, 0.05, top, raised: true));

        // fine-tuning with sliders
        var fine = new WC.StackPanel();
        string Fmt(double v) => v == 0 ? "0%" : $"{(v > 0 ? "+" : "−")}{Math.Abs(v * 100):0}%";
        var rowX = SliderRow("Across", "Left or right of its usual spot", -0.45, 0.45, _cfg.OffsetX, Fmt, "Left", "Right",
            v => { _cfg.OffsetX = Math.Round(v, 4); Place(false); }, v => { _cfg.OffsetX = Math.Round(v, 4); Place(false); Changed(); });
        var rowY = SliderRow("Up and down", "Above or below its usual spot", -0.45, 0.45, _cfg.OffsetY, Fmt, "Up", "Down",
            v => { _cfg.OffsetY = Math.Round(v, 4); Place(false); }, v => { _cfg.OffsetY = Math.Round(v, 4); Place(false); Changed(); });
        sx = FindSlider(rowX); sy = FindSlider(rowY);
        fine.Children.Add(rowX); fine.Children.Add(Divider()); fine.Children.Add(rowY);
        var fineCard = Surface(20, 0.06, fine); fineCard.Margin = new W.Thickness(0, 18, 0, 0);
        p.Children.Add(fineCard);
        p.Children.Add(Note("On your screen the lyrics stay fixed and clicks pass straight through them. They only move from here, and each style keeps its own place."));
        Dispatcher.BeginInvoke(() => Place(false), System.Windows.Threading.DispatcherPriority.Loaded);
        Place(false);
        return p;
    }

    static GlassSlider? FindSlider(W.DependencyObject root)
    {
        if (root is GlassSlider s) return s;
        if (root is WC.Panel panel) foreach (W.UIElement c in panel.Children) if (FindSlider(c) is { } f) return f;
        return null;
    }

    readonly Dictionary<string, (WC.Border ring, WC.TextBlock check, WC.TextBlock name)> _fontCards = new();

    W.UIElement FontPage()
    {
        _fontCards.Clear();
        var p = new WC.StackPanel();

        // Letter case mode: Normal, Title Case (First Letter Caps), or ALL CAPS
        string[] caseLabels = { Tr("case_normal"), Tr("case_titlecase"), Tr("case_upper") };
        string curCase = _cfg.TextCase switch { "title" => caseLabels[1], "upper" => caseLabels[2], _ => caseLabels[0] };
        var caseCard = Surface(20, 0.07, ChoiceRow(Tr("case_title"), Tr("case_hint"), caseLabels, curCase, pick =>
        {
            _cfg.TextCase = pick == caseLabels[1] ? "title" : pick == caseLabels[2] ? "upper" : "normal";
            Changed();
        }));
        caseCard.Margin = new W.Thickness(0, 0, 0, 18);
        p.Children.Add(caseCard);

        var wrap = new WC.WrapPanel { Margin = new W.Thickness(-6, 0, 0, 0) };

        void AddFontCard(string f, SyncroByt.Core.CustomFontEntry? customEntry)
        {
            bool sel = string.Equals(_cfg.Font, f, StringComparison.OrdinalIgnoreCase);
            bool isKu = SyncroByt.Core.Fonts.IsKurdish(f);
            bool isAr = SyncroByt.Core.Fonts.IsArabic(f);
            bool isCustom = customEntry != null;

            var inner = new WC.DockPanel { Margin = new W.Thickness(18, 15, 18, 15), LastChildFill = false };
            var sampleRow = new WC.StackPanel { Orientation = WC.Orientation.Horizontal };
            WC.DockPanel.SetDock(sampleRow, WC.Dock.Top);
            var fam = SyncroByt.Core.Fonts.Family(f);
            sampleRow.Children.Add(new WC.TextBlock { Text = "Aa", FontSize = 38, FontFamily = fam, Foreground = B(Ink), FontWeight = W.FontWeights.Bold, LineStackingStrategy = W.LineStackingStrategy.BlockLineHeight, LineHeight = 50 });
            if (isKu || isAr)
                sampleRow.Children.Add(new WC.TextBlock { Text = isAr ? "\u0623\u0628" : "\u0626\u0627", FontSize = 32, FontFamily = fam, Foreground = B(Muted), FontWeight = W.FontWeights.Bold, Margin = new W.Thickness(10, 0, 0, 0), VerticalAlignment = W.VerticalAlignment.Center, FlowDirection = W.FlowDirection.RightToLeft, LineStackingStrategy = W.LineStackingStrategy.BlockLineHeight, LineHeight = 50 });
            sampleRow.Height = 50;
            inner.Children.Add(sampleRow);

            string? badgeText = isCustom ? Tr("custom_tag") : isAr ? Tr("arabic_tag") : isKu ? Tr("kurdish_tag") : null;
            if (badgeText != null)
            {
                var tag = new WC.Border { CornerRadius = new W.CornerRadius(6), Background = B(60, AccentDeep.R, AccentDeep.G, AccentDeep.B), BorderBrush = B(150, Accent.R, Accent.G, Accent.B), BorderThickness = new W.Thickness(1), Padding = new W.Thickness(6, 0, 6, 1), HorizontalAlignment = W.HorizontalAlignment.Left, Margin = new W.Thickness(0, 2, 0, 0), Child = Text(badgeText, 10.5, Accent, W.FontWeights.SemiBold) };
                WC.DockPanel.SetDock(tag, WC.Dock.Top);
                inner.Children.Add(tag);
            }

            var nameRow = new WC.DockPanel();
            WC.DockPanel.SetDock(nameRow, WC.Dock.Bottom);
            var chk = Icon('', 13, Accent); chk.Opacity = sel ? 1 : 0;
            WC.DockPanel.SetDock(chk, WC.Dock.Right); nameRow.Children.Add(chk);
            var name = Text(f, 13.5, sel ? Ink : Muted, W.FontWeights.SemiBold);
            name.TextWrapping = W.TextWrapping.NoWrap; name.TextTrimming = W.TextTrimming.CharacterEllipsis;
            nameRow.Children.Add(name);
            inner.Children.Add(nameRow);

            var card = Surface(18, 0.06, inner);
            var ring = Ring(18, sel);
            card.Children.Insert(0, ring);
            card.Width = 176; card.Height = 136; card.Margin = new W.Thickness(6); card.Cursor = WI.Cursors.Hand;
            HoverLift(card);
            _fontCards[f] = (ring, chk, name);
            System.Windows.Automation.AutomationProperties.SetName(card, "Font " + f);

            if (customEntry != null)
            {
                var del = new WC.TextBlock { Text = "✕", FontSize = 12, Foreground = B(Faint), FontFamily = UiFont, Cursor = WI.Cursors.Hand, Padding = new W.Thickness(7, 4, 8, 4), HorizontalAlignment = W.HorizontalAlignment.Right, VerticalAlignment = W.VerticalAlignment.Top, Background = WM.Brushes.Transparent, ToolTip = "Remove custom font" };
                del.MouseLeftButtonUp += (_, e) => { e.Handled = true; _cfg.RemoveCustomFont(customEntry); Changed(); Show("font", force: true); };
                card.Children.Add(del);
            }

            card.MouseLeftButtonUp += (_, _) =>
            {
                if (string.Equals(_cfg.Font, f, StringComparison.OrdinalIgnoreCase)) return;
                _cfg.Font = f; Changed();
                foreach (var (k, v) in _fontCards)
                {
                    bool on = string.Equals(k, f, StringComparison.OrdinalIgnoreCase);
                    FadeTo(v.ring, on ? 1 : 0, 160); FadeTo(v.check, on ? 1 : 0, 160);
                    v.name.Foreground = B(on ? Ink : Muted);
                }
            };
            wrap.Children.Add(card);
        }

        foreach (var f in EngineConfig.Fonts) AddFontCard(f, null);
        foreach (var cf in _cfg.CustomFonts) AddFontCard(cf.Name, cf);

        // "+ Add font" import card (.ttf / .otf)
        var addInner = new WC.StackPanel { VerticalAlignment = W.VerticalAlignment.Center, HorizontalAlignment = W.HorizontalAlignment.Center };
        addInner.Children.Add(new WC.TextBlock { Text = "＋", FontSize = 28, Foreground = B(Accent), HorizontalAlignment = W.HorizontalAlignment.Center, FontFamily = UiFont });
        var addLbl = Text(Tr("add_font"), 13.5, Ink, W.FontWeights.SemiBold); addLbl.HorizontalAlignment = W.HorizontalAlignment.Center; addLbl.Margin = new W.Thickness(0, 6, 0, 0);
        var addSub = Text(Tr("add_font_hint"), 11.5, Muted); addSub.HorizontalAlignment = W.HorizontalAlignment.Center; addSub.Margin = new W.Thickness(0, 2, 0, 0);
        addInner.Children.Add(addLbl); addInner.Children.Add(addSub);
        var addCard = Surface(18, 0.05, addInner);
        addCard.Width = 176; addCard.Height = 136; addCard.Margin = new W.Thickness(6); addCard.Cursor = WI.Cursors.Hand;
        HoverLift(addCard);
        addCard.MouseLeftButtonUp += (_, _) =>
        {
            var dlg = new Microsoft.Win32.OpenFileDialog
            {
                Title = Tr("add_font"),
                Filter = "Font files (*.ttf;*.otf)|*.ttf;*.otf",
                Multiselect = true,
            };
            if (dlg.ShowDialog() == true)
            {
                bool any = false;
                foreach (var path in dlg.FileNames)
                    if (_cfg.AddCustomFont(path) != null) any = true;
                if (any) { Changed(); Show("font", force: true); }
            }
        };
        wrap.Children.Add(addCard);

        p.Children.Add(wrap);
        p.Children.Add(Note(Tr("font_note")));
        return p;
    }

    W.UIElement ScreenPage()
    {
        var p = new WC.StackPanel();
        p.Children.Add(Group(
            Row(Tr("show_lyrics"), "Turn the lyrics off without quitting", Switch(!_host.LyricsHidden, on => _host.LyricsHidden = !on)),
            Row(Tr("hide_paused"), Tr("hide_paused_sub"), Switch(_cfg.HideWhenPaused, on => { _cfg.HideWhenPaused = on; Changed(); })),
            Row(Tr("keep_awake"), Tr("keep_awake_sub"), Switch(_cfg.KeepScreenAwake, on => { _cfg.KeepScreenAwake = on; Changed(); }))));

        var perfHead = Text(Tr("perf_head"), 15, Ink, W.FontWeights.SemiBold);
        perfHead.Margin = new W.Thickness(4, 22, 0, 10);
        p.Children.Add(perfHead);
        string[] fpsLabels = { "Eco (20 fps)", "Balanced (30 fps)", "Smooth (60 fps)" };
        string curFps = _cfg.FrameRateMode switch { "Eco" => fpsLabels[0], "Smooth" => fpsLabels[2], _ => fpsLabels[1] };
        var perfCard = Surface(20, 0.07, ChoiceRow(Tr("fps_title"), Tr("fps_hint"), fpsLabels, curFps, pick =>
        {
            _cfg.FrameRateMode = pick == fpsLabels[0] ? "Eco" : pick == fpsLabels[2] ? "Smooth" : "Balanced";
            Changed();
        }));
        p.Children.Add(perfCard);

        p.Children.Add(Text(Tr("show_on"), 15, Ink, W.FontWeights.SemiBold));
        p.Children[^1].SetValue(W.FrameworkElement.MarginProperty, new W.Thickness(4, 22, 0, 10));
        var disabled = _cfg.DisabledDisplays;
        var rows = _host.Displays().Select(d => Row(d.name, d.detail, Switch(!disabled.Contains(d.id), on =>
        {
            var list = _cfg.DisabledDisplays;
            if (on) list.Remove(d.id); else if (!list.Contains(d.id)) list.Add(d.id);
            _cfg.DisabledDisplays = list; Changed();
        }))).ToArray();
        p.Children.Add(Group(rows));
        return p;
    }

    // many quick colours, and a set of ready-made presets to start from
    static readonly string[] Quick =
    {
        "#FFFFFFFF", "#FFE7ECF5", "#FFBFC6D4", "#FF8E97A8",
        "#FFFFE7A8", "#FFFFC021", "#FFFF8A3D", "#FFFF5C5C",
        "#FFFF5C9A", "#FFE26BFF", "#FFC792EA", "#FF9A8CFF",
        "#FF8EB2FF", "#FF45B6FF", "#FF35D0E8", "#FF34E89E",
        "#FF9BE86B", "#FF00E5FF", "#FF2B6BFF", "#FF0004FF",
    };
    static readonly SyncroByt.Core.ColorPreset[] Builtins =
    {
        new() { Name = "Classic", Text = "#FFFFFFFF", Highlight = "#FF8EB2FF", Secondary = "#99FFFFFF" },
        new() { Name = "Sunset", Text = "#FFFFF1D6", Highlight = "#FFFF7A59", Secondary = "#AAFFC9A3" },
        new() { Name = "Mint", Text = "#FFFFFFFF", Highlight = "#FF34E89E", Secondary = "#99D6FFE9" },
        new() { Name = "Lilac", Text = "#FFFFFFFF", Highlight = "#FFC792EA", Secondary = "#99E7D6FF" },
        new() { Name = "Rose", Text = "#FFFFFFFF", Highlight = "#FFFF5C9A", Secondary = "#99FFD0E0" },
        new() { Name = "Gold", Text = "#FFFFF6E0", Highlight = "#FFFFB020", Secondary = "#99FFE4A0" },
        new() { Name = "Ocean", Text = "#FFFFFFFF", Highlight = "#FF45B6FF", Secondary = "#99C4E8FF" },
        new() { Name = "Mono", Text = "#FFFFFFFF", Highlight = "#FFBFC6D4", Secondary = "#88FFFFFF" },
        new() { Name = "Neon", Text = "#FFFFFFFF", Highlight = "#FF00E5FF", Secondary = "#99A0F8FF" },
        new() { Name = "Ember", Text = "#FFFFFFFF", Highlight = "#FFFF4D4D", Secondary = "#99FFC0B0" },
    };

    WC.Grid? _colorGroup;
    GlassSwitch? _matchSwitch;
    WC.WrapPanel? _presetWrap;
    HsvPicker? _picker; WC.TextBox? _hexBox; WC.Border? _editPreview;
    string _editRole = "highlight";
    bool _syncing;
    readonly Dictionary<string, (WC.Border dot, WC.Border ring)> _roleTabs = new();
    readonly List<(SyncroByt.Core.ColorPreset pr, WC.Border ring)> _presetChips = new();

    W.UIElement ColorsPage()
    {
        _roleTabs.Clear();
        var p = new WC.StackPanel();
        _matchSwitch = new GlassSwitch(_cfg.MatchAlbumColors);
        _matchSwitch.Toggled += on => { _cfg.MatchAlbumColors = on; Changed(); SetEditEnabled(!on); };
        p.Children.Add(Group(Row("Match the album cover", "Colours follow whatever is playing", _matchSwitch)));

        _colorGroup = ColorEditor();
        _colorGroup.Margin = new W.Thickness(0, 18, 0, 0);
        p.Children.Add(_colorGroup);

        var presetHead = Text("Presets", 15, Ink, W.FontWeights.SemiBold); presetHead.Margin = new W.Thickness(4, 24, 0, 10);
        p.Children.Add(presetHead);
        _presetWrap = new WC.WrapPanel { Margin = new W.Thickness(-6, 0, 0, 0) };
        RebuildPresets();
        p.Children.Add(_presetWrap);

        var reset = PillButton("Reset colours", () => { _cfg.ResetColors(); Changed(); LoadRole(_editRole); RefreshRoleDots(); SelectPresetChip(); });
        reset.HorizontalAlignment = W.HorizontalAlignment.Left; reset.Margin = new W.Thickness(2, 18, 0, 0);
        p.Children.Add(reset);
        SetEditEnabled(!_cfg.MatchAlbumColors);
        RefreshRoleDots();
        return p;
    }

    void SetEditEnabled(bool on) { if (_colorGroup != null) { FadeTo(_colorGroup, on ? 1 : 0.4, 180); _colorGroup.IsHitTestVisible = on; } }

    WC.Grid ColorEditor()
    {
        var stack = new WC.StackPanel { Margin = new W.Thickness(18, 16, 18, 18) };
        var tabs = new System.Windows.Controls.Primitives.UniformGrid { Columns = 3, Margin = new W.Thickness(-5, 0, -5, 16) };
        var names = EngineConfig.ColorLabels(_cfg.Style);
        foreach (var (role, label) in new[] { ("text", names.Text), ("highlight", names.Highlight), ("secondary", names.Secondary) })
            tabs.Children.Add(RoleTab(role, label));
        stack.Children.Add(tabs);

        var grid = new WC.Grid();
        grid.ColumnDefinitions.Add(new WC.ColumnDefinition { Width = W.GridLength.Auto });
        grid.ColumnDefinitions.Add(new WC.ColumnDefinition());
        _picker = new HsvPicker { VerticalAlignment = W.VerticalAlignment.Top };
        _picker.ColorChanged += OnPicked;
        grid.Children.Add(_picker);

        var side = new WC.StackPanel { Margin = new W.Thickness(20, 0, 0, 0) };
        _editPreview = new WC.Border { Height = 42, CornerRadius = new W.CornerRadius(10), Margin = new W.Thickness(0, 2, 0, 10), BorderThickness = new W.Thickness(1), BorderBrush = B(50, 255, 255, 255) };
        side.Children.Add(_editPreview);
        _hexBox = HexBox();
        side.Children.Add(_hexBox);
        var quickHead = Text("Quick colours", 12.5, Muted); quickHead.Margin = new W.Thickness(2, 16, 0, 9); side.Children.Add(quickHead);
        var wrap = new WC.WrapPanel { MaxWidth = 232 };
        foreach (var hex in Quick) wrap.Children.Add(QuickDot(hex));
        side.Children.Add(wrap);
        WC.Grid.SetColumn(side, 1); grid.Children.Add(side);
        stack.Children.Add(grid);

        var card = Surface(20, 0.07, stack);
        LoadRole(_editRole);
        return card;
    }

    W.FrameworkElement RoleTab(string role, string label)
    {
        var dot = new WC.Border { Width = 18, Height = 18, CornerRadius = new W.CornerRadius(9), Margin = new W.Thickness(0, 0, 9, 0), BorderThickness = new W.Thickness(1), BorderBrush = B(70, 255, 255, 255), VerticalAlignment = W.VerticalAlignment.Center };
        var rowp = new WC.StackPanel { Orientation = WC.Orientation.Horizontal, Margin = new W.Thickness(12, 9, 12, 9), HorizontalAlignment = W.HorizontalAlignment.Center };
        rowp.Children.Add(dot);
        rowp.Children.Add(new WC.TextBlock { Text = label, FontSize = 13, Foreground = B(Ink), VerticalAlignment = W.VerticalAlignment.Center, FontFamily = UiFont });
        var card = Surface(12, 0.05, rowp);
        var ring = Ring(12, role == _editRole); card.Children.Insert(0, ring);
        card.Margin = new W.Thickness(5, 0, 5, 0); card.Cursor = WI.Cursors.Hand;
        System.Windows.Automation.AutomationProperties.SetName(card, "Role " + role);
        card.MouseLeftButtonUp += (_, _) => SelectRole(role);
        _roleTabs[role] = (dot, ring);
        return card;
    }

    void SelectRole(string role) { foreach (var (k, (_, ring)) in _roleTabs) FadeTo(ring, k == role ? 1 : 0, 140); LoadRole(role); }

    void LoadRole(string role)
    {
        _editRole = role;
        if (HsvPicker.TryHex(_cfg.GetColor(role) ?? "#FFFFFFFF", out var c))
        {
            _syncing = true;
            _picker?.SetColor(c);
            if (_hexBox != null) _hexBox.Text = HsvPicker.ToHex(c);
            if (_editPreview != null) _editPreview.Background = B(c);
            _syncing = false;
        }
    }

    void OnPicked(WM.Color c)
    {
        if (_syncing) return;
        var hex = HsvPicker.ToHex(c);
        if (_hexBox != null && !_hexBox.IsKeyboardFocused) _hexBox.Text = hex;
        if (_editPreview != null) _editPreview.Background = B(c);
        if (_roleTabs.TryGetValue(_editRole, out var rt)) rt.dot.Background = B(c);
        SelectPresetChip();
        CommitLater(() => { _cfg.SetColor(_editRole, hex); Changed(); });   // the overlay re-colours when you pause, not every frame
    }

    void SetRoleColor(string role, WM.Color c)
    {
        var hex = HsvPicker.ToHex(c);
        _cfg.SetColor(role, hex); Changed();
        if (role == _editRole) { _syncing = true; _picker?.SetColor(c); _syncing = false; if (_hexBox != null) _hexBox.Text = hex; if (_editPreview != null) _editPreview.Background = B(c); }
        if (_roleTabs.TryGetValue(role, out var rt)) rt.dot.Background = B(c);
        SelectPresetChip();
    }

    WC.TextBox HexBox()
    {
        var tb = new WC.TextBox { FontFamily = new WM.FontFamily("Consolas"), FontSize = 13.5, Foreground = B(Ink), Background = B(26, 255, 255, 255), BorderBrush = B(50, 255, 255, 255), BorderThickness = new W.Thickness(1), Padding = new W.Thickness(9, 7, 9, 7), CaretBrush = B(Ink) };
        void Apply() { if (HsvPicker.TryHex(tb.Text, out var c)) { SetRoleColor(_editRole, c); } }
        tb.KeyDown += (_, e) => { if (e.Key == WI.Key.Enter) Apply(); };
        tb.LostFocus += (_, _) => Apply();
        return tb;
    }

    W.FrameworkElement QuickDot(string hex)
    {
        HsvPicker.TryHex(hex, out var c);
        var dot = new WC.Border
        {
            Width = 25, Height = 25, CornerRadius = new W.CornerRadius(12.5), Margin = new W.Thickness(0, 0, 7, 7), Cursor = WI.Cursors.Hand, BorderThickness = new W.Thickness(1), BorderBrush = B(50, 255, 255, 255),
            Background = new WM.RadialGradientBrush(WM.Color.FromArgb(255, (byte)Math.Min(255, c.R + 36), (byte)Math.Min(255, c.G + 36), (byte)Math.Min(255, c.B + 36)), WM.Color.FromRgb(c.R, c.G, c.B)) { GradientOrigin = new W.Point(0.35, 0.3) },
        };
        dot.MouseLeftButtonUp += (_, _) => SetRoleColor(_editRole, c);
        return dot;
    }

    // ---- presets ----
    void RebuildPresets()
    {
        if (_presetWrap == null) return;
        _presetWrap.Children.Clear(); _presetChips.Clear();
        foreach (var pr in Builtins) _presetWrap.Children.Add(PresetChip(pr, false));
        foreach (var pr in _cfg.ColorPresets) _presetWrap.Children.Add(PresetChip(pr, true));
        _presetWrap.Children.Add(SaveChip());
        SelectPresetChip();
    }

    W.FrameworkElement PresetChip(SyncroByt.Core.ColorPreset pr, bool deletable)
    {
        HsvPicker.TryHex(pr.Text, out var t); HsvPicker.TryHex(pr.Highlight, out var hl); HsvPicker.TryHex(pr.Secondary, out var sec);
        var grad = new WM.LinearGradientBrush { StartPoint = new W.Point(0, 0), EndPoint = new W.Point(1, 1) };
        grad.GradientStops.Add(new WM.GradientStop(WM.Color.FromRgb(t.R, t.G, t.B), 0));
        grad.GradientStops.Add(new WM.GradientStop(WM.Color.FromRgb(hl.R, hl.G, hl.B), 0.5));
        grad.GradientStops.Add(new WM.GradientStop(WM.Color.FromRgb(sec.R, sec.G, sec.B), 1));
        var swatch = new WC.Border { Height = 34, CornerRadius = new W.CornerRadius(9), Background = grad, Margin = new W.Thickness(8, 8, 8, 6) };
        var name = Text(pr.Name, 12, Ink, W.FontWeights.SemiBold); name.Margin = new W.Thickness(10, 0, 10, 8); name.HorizontalAlignment = W.HorizontalAlignment.Center; name.TextTrimming = W.TextTrimming.CharacterEllipsis; name.TextWrapping = W.TextWrapping.NoWrap;
        var inner = new WC.StackPanel(); inner.Children.Add(swatch); inner.Children.Add(name);
        var card = Surface(13, 0.06, inner);
        var ring = Ring(13, false); card.Children.Insert(0, ring);
        card.Width = 128; card.Margin = new W.Thickness(6); card.Cursor = WI.Cursors.Hand;
        HoverLift(card);
        System.Windows.Automation.AutomationProperties.SetName(card, "Preset " + pr.Name);
        card.MouseLeftButtonUp += (_, _) => ApplyPreset(pr);
        if (deletable)
        {
            var x = new WC.TextBlock { Text = "✕", FontSize = 12, Foreground = B(Faint), FontFamily = UiFont, Cursor = WI.Cursors.Hand, Padding = new W.Thickness(6, 3, 6, 3), HorizontalAlignment = W.HorizontalAlignment.Right, VerticalAlignment = W.VerticalAlignment.Top, Background = WM.Brushes.Transparent, ToolTip = "Delete preset" };
            x.MouseLeftButtonUp += (_, e) => { e.Handled = true; DeletePreset(pr); };
            card.Children.Add(x);
        }
        _presetChips.Add((pr, ring));
        return card;
    }

    W.FrameworkElement SaveChip()
    {
        var inner = new WC.StackPanel { VerticalAlignment = W.VerticalAlignment.Center, HorizontalAlignment = W.HorizontalAlignment.Center };
        inner.Children.Add(new WC.TextBlock { Text = "＋", FontSize = 24, Foreground = B(Accent), HorizontalAlignment = W.HorizontalAlignment.Center, FontFamily = UiFont });
        var t = Text("Save current", 12, Muted, W.FontWeights.SemiBold); t.HorizontalAlignment = W.HorizontalAlignment.Center; t.Margin = new W.Thickness(0, 4, 0, 0); inner.Children.Add(t);
        var card = Surface(13, 0.05, inner);
        card.Width = 128; card.Height = 86; card.Margin = new W.Thickness(6); card.Cursor = WI.Cursors.Hand;
        HoverLift(card);
        System.Windows.Automation.AutomationProperties.SetName(card, "Save preset");
        card.MouseLeftButtonUp += (_, _) => SaveCurrent();
        return card;
    }

    void ApplyPreset(SyncroByt.Core.ColorPreset pr)
    {
        if (_matchSwitch != null) _matchSwitch.IsOn = false;
        _cfg.MatchAlbumColors = false; SetEditEnabled(true);
        _cfg.SetColors(pr.Text, pr.Highlight, pr.Secondary); Changed();
        LoadRole(_editRole); RefreshRoleDots(); SelectPresetChip();
    }

    void SaveCurrent()
    {
        var c = _cfg.Colors;
        var list = _cfg.ColorPresets;
        list.Add(new SyncroByt.Core.ColorPreset { Name = $"Custom {list.Count + 1}", Text = c.text, Highlight = c.highlight, Secondary = c.secondary });
        _cfg.ColorPresets = list; Changed();
        RebuildPresets();
    }

    void DeletePreset(SyncroByt.Core.ColorPreset pr)
    {
        var list = _cfg.ColorPresets; list.RemoveAll(x => x.Name == pr.Name && x.Highlight == pr.Highlight && x.Text == pr.Text && x.Secondary == pr.Secondary);
        _cfg.ColorPresets = list; Changed();
        RebuildPresets();
    }

    void RefreshRoleDots() { foreach (var (role, (dot, _)) in _roleTabs) if (HsvPicker.TryHex(_cfg.GetColor(role) ?? "#FFFFFFFF", out var c)) dot.Background = B(c); }

    void SelectPresetChip()
    {
        var c = _cfg.Colors;
        bool Same(string a, string b) => string.Equals(a, b, StringComparison.OrdinalIgnoreCase);
        foreach (var (pr, ring) in _presetChips)
            FadeTo(ring, Same(pr.Text, c.text) && Same(pr.Highlight, c.highlight) && Same(pr.Secondary, c.secondary) ? 1 : 0, 120);
    }

    W.UIElement BehaviorPage()
    {
        var p = new WC.StackPanel();
        var eng = EngineConfig.Engine;

        // App Language selector: English, Kurdish (کوردی), Arabic (العربية)
        string[] langLabels = SyncroByt.Core.Strings.Languages.Select(x => x.Label).ToArray();
        string curLangLabel = SyncroByt.Core.Strings.Languages.FirstOrDefault(x => x.Code == _cfg.Language).Label ?? "English";
        var langCard = Surface(20, 0.07, ChoiceRow(Tr("lang_title"), Tr("lang_hint"), langLabels, curLangLabel, pick =>
        {
            var match = SyncroByt.Core.Strings.Languages.FirstOrDefault(x => x.Label == pick);
            _cfg.Language = string.IsNullOrEmpty(match.Code) ? "en" : match.Code;
            Changed();
            RefreshLanguage();
            Show("behavior", force: true);
        }));
        langCard.Margin = new W.Thickness(0, 0, 0, 18);
        p.Children.Add(langCard);

        // the two placements rule each other out: turning one on turns the other off
        var onTop = new GlassSwitch(_host.OnTopOfEverything); var behind = new GlassSwitch(_host.BehindApps && !_host.OnTopOfEverything);
        onTop.Toggled += on => { _host.OnTopOfEverything = on; if (on) behind.IsOn = false; };
        behind.Toggled += on => { _host.BehindApps = on; if (on) onTop.IsOn = false; };
        p.Children.Add(Group(
            Row(Tr("on_top"), Tr("on_top_sub"), onTop),
            Row(Tr("behind_apps"), Tr("behind_apps_sub"), behind),
            Row(Tr("start_win"), Tr("start_win_sub"), Switch(_host.StartWithWindows, on => _host.StartWithWindows = on)),
            Row(Tr("show_splash"), Tr("show_splash_sub"), Switch(_cfg.ShowSplash, on => { _cfg.ShowSplash = on; Changed(); })),
            Row(Tr("hide_credits"), Tr("hide_credits_sub"), Switch(eng.Settings.HideCredits, on => { eng.Settings.HideCredits = on; eng.Settings.Save(); }))));

        // timing shift: per-song, global (Bluetooth), and 1-click re-fetch
        var syncHead = Text(Tr("sync_head"), 15, Ink, W.FontWeights.SemiBold); syncHead.Margin = new W.Thickness(4, 22, 0, 10);
        p.Children.Add(syncHead);

        W.UIElement OffsetBlock(string label, string hint, string? detail, Func<double> get, Action<double> set)
        {
            var value = Text("", 20, Ink, W.FontWeights.SemiBold); value.VerticalAlignment = W.VerticalAlignment.Center;
            void Refresh() { double v = get(); value.Text = Math.Abs(v) < 0.005 ? Tr("in_sync") : $"{(v > 0 ? "+" : "")}{v:0.00}s"; }
            Refresh();
            var buttons = new WC.StackPanel { Orientation = WC.Orientation.Horizontal, HorizontalAlignment = W.HorizontalAlignment.Right };
            void Btn(string t, Action a) { var b = PillButton(t, () => { a(); Refresh(); }); b.Margin = new W.Thickness(6, 0, 0, 0); buttons.Children.Add(b); }
            Btn("−0.25s", () => set(get() - 0.25));
            Btn("−0.10s", () => set(get() - 0.10));
            Btn("Reset", () => set(0));
            Btn("+0.10s", () => set(get() + 0.10));
            Btn("+0.25s", () => set(get() + 0.25));
            var row = new WC.DockPanel { Margin = new W.Thickness(20, 4, 20, 15) };
            WC.DockPanel.SetDock(buttons, WC.Dock.Right); row.Children.Add(buttons); row.Children.Add(value);
            var head = new WC.StackPanel { Margin = new W.Thickness(20, 14, 20, 4) };
            head.Children.Add(Text(label, 14.5, Ink));
            var sub = Text(hint, 12.5, Muted); sub.Margin = new W.Thickness(0, 2, 0, 0); head.Children.Add(sub);
            if (!string.IsNullOrEmpty(detail)) { var d = Text(detail, 13, Accent, W.FontWeights.SemiBold); d.Margin = new W.Thickness(0, 4, 0, 0); head.Children.Add(d); }
            var box = new WC.StackPanel(); box.Children.Add(head); box.Children.Add(row);
            return box;
        }

        var refetchSub = Text(Tr("refetch_sub"), 12.5, Muted);
        var refetchBtn = PillButton(Tr("refetch_btn"), () =>
        {
            EngineConfig.RefetchLyrics();
            refetchSub.Text = eng.Player.Current != null ? Tr("refetched") : Tr("nothing_playing");
        });
        var refetchRow = new WC.DockPanel { Margin = new W.Thickness(20, 15, 20, 15) };
        refetchBtn.VerticalAlignment = W.VerticalAlignment.Center;
        WC.DockPanel.SetDock(refetchBtn, WC.Dock.Right); refetchRow.Children.Add(refetchBtn);
        var refetchTxt = new WC.StackPanel { VerticalAlignment = W.VerticalAlignment.Center };
        refetchTxt.Children.Add(Text(Tr("refetch"), 14.5, Ink)); refetchSub.Margin = new W.Thickness(0, 3, 0, 0); refetchTxt.Children.Add(refetchSub);
        refetchRow.Children.Add(refetchTxt);

        p.Children.Add(Group(
            OffsetBlock(Tr("this_song"), Tr("this_song_sub"),
                eng.Player.Current is { } tr ? $"{tr.Artist} — {tr.Title}" : Tr("nothing_playing"),
                () => eng.Offset, v => eng.Offset = v),
            OffsetBlock(Tr("all_songs"), Tr("all_songs_sub"),
                null, () => _cfg.GlobalOffset, v => { _cfg.GlobalOffset = v; Changed(); }),
            refetchRow));

        // players, license/trial status, shortcuts & maintenance
        var appHead = Text(Tr("players_head"), 15, Ink, W.FontWeights.SemiBold); appHead.Margin = new W.Thickness(4, 22, 0, 10);
        p.Children.Add(appHead);
        var (spState, amState) = EngineConfig.PlayerStatus();
        var cacheNote = Text(Tr("cache_sub"), 12.5, Muted);
        var cacheBtn = PillButton(Tr("clear_cache"), () =>
        {
            int n = EngineConfig.ClearLyricsCache();
            cacheNote.Text = n == 0 ? "Lyrics cache is already clean" : $"Cleared {n} cached lyric file{(n == 1 ? "" : "s")}";
        });
        var cacheRow = new WC.DockPanel { Margin = new W.Thickness(20, 15, 20, 15) };
        cacheBtn.VerticalAlignment = W.VerticalAlignment.Center;
        WC.DockPanel.SetDock(cacheBtn, WC.Dock.Right); cacheRow.Children.Add(cacheBtn);
        var cacheTxt = new WC.StackPanel { VerticalAlignment = W.VerticalAlignment.Center };
        cacheTxt.Children.Add(Text(Tr("cache"), 14.5, Ink)); cacheNote.Margin = new W.Thickness(0, 3, 0, 0); cacheTxt.Children.Add(cacheNote);
        cacheRow.Children.Add(cacheTxt);

        bool armedReset = false;
        var resetHint = Text(Tr("reset_all_sub"), 12.5, Muted);
        WC.TextBlock? resetBtnLabel = null;
        var resetBtn = PillButton(Tr("reset_btn"), () =>
        {
            if (!armedReset)
            {
                armedReset = true;
                resetHint.Text = "Click again to confirm resetting all SyncroByt settings";
                if (resetBtnLabel != null) resetBtnLabel.Text = Tr("confirm_reset");
                return;
            }
            _cfg.ResetAllSettings();
            Changed();
            RefreshLanguage();
            Show("behavior", force: true);
        });
        if (resetBtn is WC.Grid rg) resetBtnLabel = rg.Children.OfType<WC.TextBlock>().FirstOrDefault();
        var resetRow = new WC.DockPanel { Margin = new W.Thickness(20, 15, 20, 15) };
        resetBtn.VerticalAlignment = W.VerticalAlignment.Center;
        WC.DockPanel.SetDock(resetBtn, WC.Dock.Right); resetRow.Children.Add(resetBtn);
        var resetTxt = new WC.StackPanel { VerticalAlignment = W.VerticalAlignment.Center };
        resetTxt.Children.Add(Text(Tr("reset_all"), 14.5, Ink)); resetHint.Margin = new W.Thickness(0, 3, 0, 0); resetTxt.Children.Add(resetHint);
        resetRow.Children.Add(resetTxt);

        p.Children.Add(Group(
            Row(Tr("players"), $"Spotify: {spState}  ·  Apple Music: {amState}", Text("Live", 12.5, Accent, W.FontWeights.SemiBold)),
            Row(Tr("shortcuts"), Tr("shortcuts_sub"), Text("Global", 12.5, Muted)),
            Row(Tr("edition"), EngineConfig.EditionStatus(), Text("v2.0", 12.5, Muted)),
            cacheRow,
            resetRow));

        // Activation & Account section
        var acctHead = Text("Activation & Account", 15, Ink, W.FontWeights.SemiBold); acctHead.Margin = new W.Thickness(4, 22, 0, 10);
        p.Children.Add(acctHead);

        var session = SyncroByt.SignInWindow.ReadSavedSession();
        var acctEmail = string.IsNullOrWhiteSpace(session.email) ? "—" : session.email;
        var acctKeyVal = Text(string.IsNullOrWhiteSpace(session.licenseKey) ? "Not applied" : session.licenseKey, 12.5, Accent, W.FontWeights.SemiBold);
        acctKeyVal.FontFamily = new WM.FontFamily("Consolas");

        var keyInput = new WC.TextBox
        {
            Text = session.licenseKey,
            FontFamily = new WM.FontFamily("Consolas"),
            FontSize = 13,
            Foreground = B(Ink),
            Background = B(26, 255, 255, 255),
            BorderBrush = B(50, 255, 255, 255),
            BorderThickness = new W.Thickness(1),
            Padding = new W.Thickness(10, 7, 10, 7),
            CaretBrush = B(Ink),
            MinWidth = 220,
            CharacterCasing = WC.CharacterCasing.Upper,
            VerticalContentAlignment = W.VerticalAlignment.Center,
        };
        var keyStatus = Text("Only one device can use an activation key at a time. Applying a key here kicks out any other device using it.", 12.5, Muted);
        keyStatus.TextWrapping = W.TextWrapping.Wrap;
        keyStatus.Margin = new W.Thickness(0, 6, 0, 0);

        bool applyingKey = false;
        W.FrameworkElement applyKeyBtn = null!;
        async void ApplyActivationKey()
        {
            if (applyingKey) return;
            var newKey = keyInput.Text.Trim().ToUpperInvariant();
            if (string.IsNullOrWhiteSpace(newKey))
            {
                keyStatus.Text = "Enter an activation key.";
                keyStatus.Foreground = B(WM.Color.FromRgb(255, 138, 150));
                return;
            }
            var cur = SyncroByt.SignInWindow.ReadSavedSession();
            if (string.IsNullOrWhiteSpace(cur.token))
            {
                keyStatus.Text = "Please sign in again before applying a key.";
                keyStatus.Foreground = B(WM.Color.FromRgb(255, 138, 150));
                return;
            }
            applyingKey = true;
            applyKeyBtn.IsEnabled = false;
            keyStatus.Text = "Verifying activation key…";
            keyStatus.Foreground = B(Muted);
            try
            {
                var res = await SyncroByt.SignInWindow.ActivateKeyAsync(cur.token, newKey);
                if (!res.ok)
                {
                    keyStatus.Text = res.error;
                    keyStatus.Foreground = B(WM.Color.FromRgb(255, 138, 150));
                    return;
                }
                SyncroByt.SignInWindow.SaveSession(cur.email, res.token, res.activationKey);
                acctKeyVal.Text = res.activationKey;
                keyInput.Text = res.activationKey;
                keyStatus.Text = res.kickedPrevious
                    ? (!string.IsNullOrWhiteSpace(res.previousDeviceName)
                        ? $"Activation key applied. Signed out previous device ({res.previousDeviceName})."
                        : "Activation key applied. The previous device using this key has been signed out.")
                    : "Activation key applied on this device.";
                keyStatus.Foreground = B(WM.Color.FromRgb(167, 243, 208));
            }
            catch (System.Net.Http.HttpRequestException)
            {
                keyStatus.Text = "Could not reach syncrobyt.com. Check your internet connection.";
                keyStatus.Foreground = B(WM.Color.FromRgb(255, 138, 150));
            }
            catch (System.Threading.Tasks.TaskCanceledException)
            {
                keyStatus.Text = "Request timed out. Try again.";
                keyStatus.Foreground = B(WM.Color.FromRgb(255, 138, 150));
            }
            catch (Exception ex)
            {
                SyncroByt.Core.Log.Write("Settings ApplyKey error: " + ex.Message);
                keyStatus.Text = "Could not apply key: " + ex.Message;
                keyStatus.Foreground = B(WM.Color.FromRgb(255, 138, 150));
            }
            finally
            {
                applyingKey = false;
                applyKeyBtn.IsEnabled = true;
            }
        }
        applyKeyBtn = PillButton("Apply Activation Key", ApplyActivationKey);
        keyInput.KeyDown += (_, e) => { if (e.Key == WI.Key.Enter) ApplyActivationKey(); };
        applyKeyBtn.Margin = new W.Thickness(10, 0, 0, 0);
        applyKeyBtn.VerticalAlignment = W.VerticalAlignment.Center;

        var keyInputRow = new WC.DockPanel { Margin = new W.Thickness(0, 8, 0, 0) };
        WC.DockPanel.SetDock(applyKeyBtn, WC.Dock.Right);
        keyInputRow.Children.Add(applyKeyBtn);
        keyInputRow.Children.Add(keyInput);

        var keyBlock = new WC.StackPanel { Margin = new W.Thickness(20, 15, 20, 15) };
        keyBlock.Children.Add(Text("Apply or switch activation key", 14.5, Ink));
        keyBlock.Children.Add(keyInputRow);
        keyBlock.Children.Add(keyStatus);

        var signOutBtn = PillButton("Sign out", () => _host.SignOut());

        p.Children.Add(Group(
            Row(acctEmail, $"This device: {Environment.MachineName}", acctKeyVal),
            keyBlock,
            Row("Sign out", "Sign out this device and return to the sign-in screen", signOutBtn)));

        p.Children.Add(Note(Tr("tray_note")));
        return p;
    }

    // ---------------------------------------------------------------- building blocks
    static WC.Grid Group(params W.UIElement[] rows)
    {
        var s = new WC.StackPanel();
        for (int i = 0; i < rows.Length; i++)
        {
            if (i > 0) s.Children.Add(new WC.Border { Height = 1, Background = B(26, 255, 255, 255), Margin = new W.Thickness(20, 0, 20, 0) });
            s.Children.Add(rows[i]);
        }
        return Surface(20, 0.07, s);
    }

    static W.UIElement Row(string title, string? sub, W.FrameworkElement control)
    {
        var d = new WC.DockPanel { Margin = new W.Thickness(20, 15, 20, 15) };
        control.VerticalAlignment = W.VerticalAlignment.Center;
        WC.DockPanel.SetDock(control, WC.Dock.Right);
        d.Children.Add(control);
        var t = new WC.StackPanel { VerticalAlignment = W.VerticalAlignment.Center };
        t.Children.Add(Text(title, 14.5, Ink));
        if (sub != null) { var st = Text(sub, 12.5, Muted); st.Margin = new W.Thickness(0, 3, 0, 0); t.Children.Add(st); }
        d.Children.Add(t);
        return d;
    }

    static GlassSwitch Switch(bool on, Action<bool> changed) { var s = new GlassSwitch(on); s.Toggled += changed; return s; }

    static W.FrameworkElement PillButton(string label, Action click)
    {
        var s = Surface(16, 0.14, new WC.TextBlock { Text = label, Foreground = B(Ink), FontSize = 13, Margin = new W.Thickness(18, 7, 18, 7), FontFamily = UiFont }, raised: true);
        s.Cursor = WI.Cursors.Hand; s.HorizontalAlignment = W.HorizontalAlignment.Right; s.VerticalAlignment = W.VerticalAlignment.Center;
        s.MouseEnter += (_, _) => s.Opacity = 0.8; s.MouseLeave += (_, _) => s.Opacity = 1;
        s.MouseLeftButtonUp += (_, _) => click();
        return s;
    }

    static W.UIElement Note(string text) { var t = Text(text, 12.5, Faint); t.Margin = new W.Thickness(4, 16, 0, 0); return t; }

    static WMI.BitmapImage LoadPng(string name)
    {
        var b = new WMI.BitmapImage();
        b.BeginInit(); b.UriSource = new Uri("pack://application:,,,/Assets/" + name); b.CacheOption = WMI.BitmapCacheOption.OnLoad; b.EndInit(); b.Freeze();
        return b;
    }
}
