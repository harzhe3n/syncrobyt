using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Win32;
using SyncroByt.Core;
using SyncroByt.UI.Glass;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Media.Effects;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using static SyncroByt.UI.Glass.GlassKit;

namespace SyncroByt;

sealed class SignInWindow : Window
{
    const string BaseUrl = "https://syncrobyt.com";
    const string LoginUrl = BaseUrl + "/api/auth/login";
    const string RegisterUrl = BaseUrl + "/api/auth/register";
    const string ActivateUrl = BaseUrl + "/api/license/activate";
    const string LogoutUrl = BaseUrl + "/api/auth/logout";
    const string MeUrl = BaseUrl + "/api/auth/me";
    const string CheckoutTabUrl = BaseUrl + "/#checkout";

    const double DefaultWd = 760, DefaultHd = 700, Radius = 22;

    static readonly HttpClient Client = new(new HttpClientHandler { UseCookies = false })
    {
        Timeout = TimeSpan.FromSeconds(15),
    };

    static readonly string SessionPath = System.IO.Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "SyncroByt",
        "account-session.json");

    public static bool IsAccountLicensed { get; private set; }

    static readonly string DeviceFallbackPath = System.IO.Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "SyncroByt",
        "device-id.txt");

    static readonly string NoticePath = System.IO.Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "SyncroByt",
        "signout-notice.txt");

    static void SaveSignOutNotice(string reason)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(reason)) return;
            Directory.CreateDirectory(System.IO.Path.GetDirectoryName(NoticePath)!);
            File.WriteAllText(NoticePath, reason.Trim());
        }
        catch { }
    }

    static string ConsumeSignOutNotice()
    {
        try
        {
            if (!File.Exists(NoticePath)) return "";
            var text = File.ReadAllText(NoticePath).Trim();
            File.Delete(NoticePath);
            return text;
        }
        catch
        {
            return "";
        }
    }

    static void ClearSignOutNotice()
    {
        try { if (File.Exists(NoticePath)) File.Delete(NoticePath); } catch { }
    }

    static string GetDeviceId()
    {
        string raw = "";
        try
        {
            raw = Registry.GetValue(
                @"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Cryptography",
                "MachineGuid",
                "") as string ?? "";
        }
        catch { }

        if (string.IsNullOrWhiteSpace(raw))
        {
            try
            {
                using var baseKey = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, RegistryView.Registry64);
                using var subKey = baseKey.OpenSubKey(@"SOFTWARE\Microsoft\Cryptography");
                raw = subKey?.GetValue("MachineGuid") as string ?? "";
            }
            catch { }
        }

        if (string.IsNullOrWhiteSpace(raw))
        {
            try
            {
                if (File.Exists(DeviceFallbackPath))
                {
                    raw = File.ReadAllText(DeviceFallbackPath).Trim();
                }
                if (string.IsNullOrWhiteSpace(raw))
                {
                    raw = Guid.NewGuid().ToString("N");
                    Directory.CreateDirectory(System.IO.Path.GetDirectoryName(DeviceFallbackPath)!);
                    File.WriteAllText(DeviceFallbackPath, raw);
                }
            }
            catch
            {
                raw = Environment.MachineName + ":" + Environment.UserName;
            }
        }

        using var sha = SHA256.Create();
        var hash = sha.ComputeHash(Encoding.UTF8.GetBytes($"SYNCROBYT:{raw.Trim()}:{Environment.MachineName}"));
        return "DEV-" + BitConverter.ToString(hash, 0, 8).Replace("-", "");
    }

    static string GetDeviceName()
    {
        var name = Environment.MachineName?.Trim() ?? "Windows PC";
        return name.Length > 64 ? name[..64] : name;
    }

    public static string? LastSignOutReason { get; private set; }

    public static void SignOut()
    {
        try
        {
            var saved = ReadSavedSession();
            if (!string.IsNullOrWhiteSpace(saved.token))
            {
                var deviceId = GetDeviceId();
                var body = new JsonObject { ["deviceId"] = deviceId }.ToJsonString();
                using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(4));
                using var req = new HttpRequestMessage(HttpMethod.Post, LogoutUrl)
                {
                    Content = new StringContent(body, Encoding.UTF8, "application/json"),
                };
                req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", saved.token);
                req.Headers.TryAddWithoutValidation("X-Device-Id", deviceId);
                Client.SendAsync(req, cts.Token).GetAwaiter().GetResult();
            }
        }
        catch { }

        IsAccountLicensed = false;
        LastSignOutReason = null;
        ClearSignOutNotice();
        TryDeleteSession();
    }

    enum Lang { En, Ku, Ar }

    sealed class CopyPack
    {
        public string WindowTitle = "";
        public string Welcome = "";
        public string WelcomeSignUp = "";
        public string Subtitle = "";
        public string SubtitleSignUp = "";
        public string SignInTab = "";
        public string SignUpTab = "";
        public string FullNameLabel = "";
        public string PhoneLabel = "";
        public string EmailLabel = "";
        public string PasswordLabel = "";
        public string PasswordSignUpLabel = "";
        public string CodeLabel = "";
        public string PasteBtn = "";
        public string PastedMsg = "";
        public string PayLink = "";
        public string SubmitSignIn = "";
        public string SubmitSignUp = "";
        public string Working = "";
        public string SignedInSuccess = "";
        public string SignedInSuccessKicked = "";
        public string SignedInSuccessKickedNamed = "";
        public string ServerLabel = "";
        public string ErrName = "";
        public string ErrPhone = "";
        public string ErrEmailPw = "";
        public string ErrPwLen = "";
        public string ErrNeedLicense = "";
        public FlowDirection Dir;
    }

    static readonly Dictionary<Lang, CopyPack> Copy = new()
    {
        [Lang.En] = new CopyPack
        {
            WindowTitle = "SyncroByt — Sign in",
            Welcome = "Sign in to SyncroByt",
            WelcomeSignUp = "Create your account",
            Subtitle = "Sign in and apply your activation key to unlock SyncroByt.",
            SubtitleSignUp = "Create an account and enter your activation key to unlock SyncroByt.",
            SignInTab = "Sign in",
            SignUpTab = "Create account",
            FullNameLabel = "Full name",
            PhoneLabel = "Phone number (Iraqi mobile · required for FIB)",
            EmailLabel = "Email",
            PasswordLabel = "Password",
            PasswordSignUpLabel = "Password (min 6 characters)",
            CodeLabel = "Activation key (required)",
            PasteBtn = "Paste",
            PastedMsg = "Activation key pasted.",
            PayLink = "Pay $3 via FIB on syncrobyt.com · wait up to 24 hours for admin activation",
            SubmitSignIn = "Sign in & Activate",
            SubmitSignUp = "Create account & Activate",
            Working = "Connecting to syncrobyt.com…",
            SignedInSuccess = "Signed in & activated! Opening SyncroByt…",
            SignedInSuccessKicked = "Signed in & activated! Previous device signed out. Opening SyncroByt…",
            SignedInSuccessKickedNamed = "Signed in & activated! Signed out previous device ({0}). Opening SyncroByt…",
            ServerLabel = "Server: syncrobyt.com",
            ErrName = "Please enter your full name.",
            ErrPhone = "Please enter a valid Iraqi mobile number (e.g. 0750 123 4567).",
            ErrEmailPw = "Enter your email and password.",
            ErrPwLen = "Password must be at least 6 characters.",
            ErrNeedLicense = "Signed in. Enter your activation key above to unlock SyncroByt (after paying $3 via FIB, wait up to 24 hours for admin activation).",
            Dir = FlowDirection.LeftToRight,
        },
        [Lang.Ku] = new CopyPack
        {
            WindowTitle = "SyncroByt — چوونەژوورەوە",
            Welcome = "چوونەژوورەوە بۆ SyncroByt",
            WelcomeSignUp = "دروستکردنی هەژمار",
            Subtitle = "بچۆ ژوورەوە و کلیلی چالاککردنەکەت بنووسە بۆ کردنەوەی SyncroByt.",
            SubtitleSignUp = "هەژمارێک دروست بکە و کلیلی چالاککردنەکەت بنووسە بۆ کردنەوەی SyncroByt.",
            SignInTab = "چوونەژوورەوە",
            SignUpTab = "دروستکردنی هەژمار",
            FullNameLabel = "ناوی تەواو",
            PhoneLabel = "ژمارەی مۆبایلی عێراقی (پێویستە بۆ FIB)",
            EmailLabel = "ئیمەیڵ",
            PasswordLabel = "وشەی نهێنی",
            PasswordSignUpLabel = "وشەی نهێنی (لانیکەم ٦ پیت)",
            CodeLabel = "کلیلی چالاککردن (پێویستە)",
            PasteBtn = "لکاندن",
            PastedMsg = "کلیلی چالاککردن لکێندرا.",
            PayLink = "پارەدانی ٣$ بە FIB لە syncrobyt.com · دوای پارەدان تا ٢٤ کاتژمێر چاوەڕێی چالاککردنی ئەدمین بکە",
            SubmitSignIn = "چوونەژوورەوە و چالاککردن",
            SubmitSignUp = "دروستکردنی هەژمار و چالاککردن",
            Working = "پەیوەندیکردن بە syncrobyt.com…",
            SignedInSuccess = "چوویتە ژوورەوە و چالاککرا! SyncroByt دەکرێتەوە…",
            SignedInSuccessKicked = "چالاککرا و ئامێری پێشوو دەرکرا! SyncroByt دەکرێتەوە…",
            SignedInSuccessKickedNamed = "چالاککرا و ئامێری پێشوو ({0}) دەرکرا! SyncroByt دەکرێتەوە…",
            ServerLabel = "ڕاژەکار: syncrobyt.com",
            ErrName = "تکایە ناوی تەواوت بنووسە.",
            ErrPhone = "تکایە ژمارەی مۆبایلی عێراقی دروست بنووسە (نموونە: 0750 123 4567).",
            ErrEmailPw = "ئیمەیڵ و وشەی نهێنی بنووسە.",
            ErrPwLen = "وشەی نهێنی دەبێت لانیکەم ٦ پیت بێت.",
            ErrNeedLicense = "چوویتە ژوورەوە. تکایە کلیلی چالاککردنەکەت لە سەرەوە بنووسە بۆ کردنەوەی SyncroByt (دوای پارەدانی ٣$ بە FIB تا ٢٤ کاتژمێر چاوەڕێی چالاککردن بکە).",
            Dir = FlowDirection.RightToLeft,
        },
        [Lang.Ar] = new CopyPack
        {
            WindowTitle = "SyncroByt — تسجيل الدخول",
            Welcome = "تسجيل الدخول إلى SyncroByt",
            WelcomeSignUp = "إنشاء حساب جديد",
            Subtitle = "سجّل الدخول وأدخل مفتاح التفعيل لفتح SyncroByt.",
            SubtitleSignUp = "أنشئ حسابًا وأدخل مفتاح التفعيل لفتح SyncroByt.",
            SignInTab = "تسجيل الدخول",
            SignUpTab = "إنشاء حساب",
            FullNameLabel = "الاسم الكامل",
            PhoneLabel = "رقم الهاتف العراقي (مطلوب لـ FIB)",
            EmailLabel = "البريد الإلكتروني",
            PasswordLabel = "كلمة المرور",
            PasswordSignUpLabel = "كلمة المرور (6 أحرف على الأقل)",
            CodeLabel = "مفتاح التفعيل (مطلوب)",
            PasteBtn = "لصق",
            PastedMsg = "تم لصق مفتاح التفعيل.",
            PayLink = "ادفع 3$ عبر FIB على syncrobyt.com · انتظر حتى 24 ساعة لتفعيل الإدارة",
            SubmitSignIn = "تسجيل الدخول والتفعيل",
            SubmitSignUp = "إنشاء حساب والتفعيل",
            Working = "جارٍ الاتصال بـ syncrobyt.com…",
            SignedInSuccess = "تم تسجيل الدخول والتفعيل! جارٍ فتح SyncroByt…",
            SignedInSuccessKicked = "تم التفعيل وإخراج الجهاز السابق! جارٍ فتح SyncroByt…",
            SignedInSuccessKickedNamed = "تم التفعيل وإخراج الجهاز السابق ({0})! جارٍ فتح SyncroByt…",
            ServerLabel = "الخادم: syncrobyt.com",
            ErrName = "يرجى إدخال اسمك الكامل.",
            ErrPhone = "يرجى إدخال رقم هاتف عراقي صحيح (مثال: 0750 123 4567).",
            ErrEmailPw = "أدخل البريد الإلكتروني وكلمة المرور.",
            ErrPwLen = "يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.",
            ErrNeedLicense = "تم تسجيل الدخول. أدخل مفتاح التفعيل أعلاه لفتح SyncroByt (بعد دفع 3$ عبر FIB انتظر حتى 24 ساعة لتفعيل الإدارة).",
            Dir = FlowDirection.RightToLeft,
        },
    };

    readonly double _winW;
    readonly double _winH;
    readonly Grid _cardHost = new();
    readonly TextBlock _welcomeText = new();
    readonly TextBlock _subtitleText = new();
    readonly Border _signInTabBorder = new();
    readonly TextBlock _signInTabLabel = new();
    readonly Border _signUpTabBorder = new();
    readonly TextBlock _signUpTabLabel = new();
    readonly StackPanel _nameGroup = new();
    readonly TextBlock _fullNameLabel = new();
    readonly TextBox _fullName = new();
    readonly TextBlock _phoneLabel = new();
    readonly TextBox _phone = new();
    readonly TextBlock _emailLabel = new();
    readonly TextBox _email = new();
    readonly TextBlock _passwordLabel = new();
    readonly PasswordBox _password = new();
    readonly StackPanel _codeGroup = new();
    readonly TextBlock _codeLabel = new();
    readonly TextBlock _pasteLabel = new();
    readonly TextBox _activationCode = new();
    readonly Border _statusBox = new();
    readonly TextBlock _status = new();
    readonly Button _submit = new();
    readonly Button _payLink = new();
    readonly TextBlock _payLinkText = new();
    readonly TextBlock _serverLabel = new();
    readonly Dictionary<Lang, (Border border, TextBlock label)> _langButtons = new();

    bool _isSignUpMode;
    bool _busy;
    Lang _lang = Lang.En;
    string? _signedInToken;
    string? _signedInEmail;
    string? _signedInPassword;
    bool _signedInHasLicense;

    public static async Task<bool> TryRestoreSessionAsync()
    {
        try
        {
            var saved = ReadSavedSession();
            if (string.IsNullOrWhiteSpace(saved.token) || string.IsNullOrWhiteSpace(saved.licenseKey))
                return false;

            using var req = new HttpRequestMessage(HttpMethod.Get, MeUrl);
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", saved.token);
            req.Headers.TryAddWithoutValidation("X-Device-Id", GetDeviceId());
            using var res = await Client.SendAsync(req);
            var body = await res.Content.ReadAsStringAsync();

            JsonDocument? doc = TryParseJson(body);
            using (doc)
            {
                var hasRoot = doc != null;
                var root = hasRoot ? doc!.RootElement : default;

                if (res.StatusCode == HttpStatusCode.Unauthorized)
                {
                    LastSignOutReason = hasRoot
                        ? ReadError(root, "You were signed out because this activation key was activated on another device.")
                        : "You were signed out because this activation key was activated on another device.";
                    TryDeleteSession();
                    IsAccountLicensed = false;
                    return false;
                }

                if (res.StatusCode != HttpStatusCode.OK || !hasRoot || !TryReadActiveKey(root, out var key))
                {
                    IsAccountLicensed = false;
                    return false;
                }

                var email = !string.IsNullOrWhiteSpace(saved.email) ? saved.email : ReadAccountEmail(root);
                LastSignOutReason = null;
                SaveSession(email, saved.token, key);
                IsAccountLicensed = true;
                return true;
            }
        }
        catch (HttpRequestException)
        {
            LastSignOutReason = "Internet connection required. Connect to the internet to verify your SyncroByt activation with syncrobyt.com.";
            IsAccountLicensed = false;
            return false;
        }
        catch (TaskCanceledException)
        {
            LastSignOutReason = "Could not reach syncrobyt.com. Connect to the internet and sign in to activate.";
            IsAccountLicensed = false;
            return false;
        }
        catch (Exception ex)
        {
            Log.Write("RestoreSession error: " + ex.Message);
            IsAccountLicensed = false;
            return false;
        }
    }

    public static async Task<bool> IsSessionStillValidAsync()
    {
        try
        {
            var saved = ReadSavedSession();
            if (string.IsNullOrWhiteSpace(saved.token) || string.IsNullOrWhiteSpace(saved.licenseKey))
            {
                IsAccountLicensed = false;
                return false;
            }

            using var req = new HttpRequestMessage(HttpMethod.Get, MeUrl);
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", saved.token);
            req.Headers.TryAddWithoutValidation("X-Device-Id", GetDeviceId());
            using var res = await Client.SendAsync(req);
            var body = await res.Content.ReadAsStringAsync();

            if (res.StatusCode == HttpStatusCode.Unauthorized)
            {
                string reason = "You were signed out because this activation key was activated on another device.";
                using (var errDoc = TryParseJson(body))
                {
                    if (errDoc != null) reason = ReadError(errDoc.RootElement, reason);
                }
                SaveSignOutNotice(reason);
                IsAccountLicensed = false;
                TryDeleteSession();
                return false;
            }

            if (res.StatusCode != HttpStatusCode.OK)
                return true;

            using var doc = TryParseJson(body);
            if (doc == null)
                return true;

            if (!TryReadActiveKey(doc.RootElement, out _))
            {
                SaveSignOutNotice("Your activation key is no longer active on this device.");
                IsAccountLicensed = false;
                TryDeleteSession();
                return false;
            }
            return true;
        }
        catch (HttpRequestException)
        {
            return true;
        }
        catch (TaskCanceledException)
        {
            return true;
        }
        catch (Exception ex)
        {
            Log.Write("SessionCheck error: " + ex.Message);
            return true;
        }
    }

    public SignInWindow()
    {
        var wa = SystemParameters.WorkArea;
        _winW = Math.Min(DefaultWd, Math.Max(520, wa.Width - 40));
        _winH = Math.Min(DefaultHd, Math.Max(560, wa.Height - 40));

        Title = "SyncroByt";
        Width = _winW;
        Height = _winH;
        WindowStyle = WindowStyle.None;
        AllowsTransparency = true;
        Background = Brushes.Transparent;
        ResizeMode = ResizeMode.NoResize;
        WindowStartupLocation = WindowStartupLocation.CenterScreen;
        FontFamily = UiFont;
        Foreground = B(Ink);

        TrySetWindowIcon();

        SourceInitialized += (_, _) =>
        {
            try
            {
                var h = new WindowInteropHelper(this).Handle;
                var dpi = VisualTreeHelper.GetDpi(this);
                Backdrop.Enable(h, (int)(_winW * dpi.DpiScaleX), (int)(_winH * dpi.DpiScaleY), (int)(Radius * dpi.DpiScaleX));
            }
            catch { }
        };

        Content = BuildLayout();
        Opacity = 0;

        ContentRendered += (_, _) =>
        {
            BeginAnimation(OpacityProperty, new DoubleAnimation(0, 1, TimeSpan.FromMilliseconds(200)));
            Topmost = true;
            Activate();
            Topmost = false;
            _email.Focus();
        };

        KeyDown += (_, e) =>
        {
            if (e.Key == Key.Escape)
            {
                DialogResult = false;
                Close();
            }
        };

        ApplyLanguage(Lang.En);
        SetMode(signUp: false);

        var notice = !string.IsNullOrWhiteSpace(LastSignOutReason)
            ? LastSignOutReason
            : ConsumeSignOutNotice();
        if (!string.IsNullOrWhiteSpace(notice))
        {
            SetStatus(notice, isError: true);
            LastSignOutReason = null;
        }
    }

    UIElement BuildLayout()
    {
        var clip = new RectangleGeometry(new Rect(0, 0, _winW, _winH), Radius, Radius);
        clip.Freeze();
        var root = new Grid { Clip = clip, ClipToBounds = true };

        // Deep dark gradient backdrop with centered violet ambient aura
        var backdropBrush = new LinearGradientBrush
        {
            StartPoint = new Point(0, 0),
            EndPoint = new Point(1, 1),
            GradientStops = new GradientStopCollection
            {
                new(Color.FromArgb(252, 0x0A, 0x08, 0x12), 0.0),
                new(Color.FromArgb(252, 0x13, 0x0D, 0x24), 0.52),
                new(Color.FromArgb(252, 0x08, 0x0A, 0x13), 1.0),
            },
        };
        backdropBrush.Freeze();
        root.Children.Add(new Border { CornerRadius = new CornerRadius(Radius), Background = backdropBrush });
        root.Children.Add(BuildAmbientLights());
        root.Children.Add(new Border
        {
            CornerRadius = new CornerRadius(Radius),
            BorderThickness = new Thickness(1),
            BorderBrush = B(36, 255, 255, 255),
            IsHitTestVisible = false,
        });

        var shell = new DockPanel { Margin = new Thickness(22, 16, 22, 18) };

        // Top-right bar: Brand mark + Language switcher (EN / کوردی / عربي) + close button
        var topBar = new DockPanel { Margin = new Thickness(0, 0, 0, 8), Background = Brushes.Transparent };
        topBar.MouseLeftButtonDown += (_, e) =>
        {
            if (e.ChangedButton == MouseButton.Left)
            {
                try { DragMove(); } catch { }
            }
        };

        var topRight = new StackPanel
        {
            Orientation = Orientation.Horizontal,
            VerticalAlignment = VerticalAlignment.Center,
            HorizontalAlignment = HorizontalAlignment.Right,
        };

        var brandAndLang = new StackPanel
        {
            Orientation = Orientation.Horizontal,
            VerticalAlignment = VerticalAlignment.Center,
            Margin = new Thickness(10, 4, 6, 4),
        };
        brandAndLang.Children.Add(BuildBrandMark());
        brandAndLang.Children.Add(new Border
        {
            Width = 1,
            Height = 18,
            Margin = new Thickness(12, 0, 10, 0),
            Background = B(34, 255, 255, 255),
            VerticalAlignment = VerticalAlignment.Center,
        });
        brandAndLang.Children.Add(BuildLangBar());

        var headerPill = Surface(12, 0.06, brandAndLang);
        headerPill.Margin = new Thickness(0, 0, 10, 0);
        headerPill.VerticalAlignment = VerticalAlignment.Center;
        topRight.Children.Add(headerPill);
        topRight.Children.Add(MakeCloseButton());

        DockPanel.SetDock(topRight, Dock.Right);
        topBar.Children.Add(topRight);
        DockPanel.SetDock(topBar, Dock.Top);
        shell.Children.Add(topBar);

        // Footer docked at bottom of backdrop: Server: syncrobyt.com
        var serverRow = new StackPanel
        {
            Orientation = Orientation.Horizontal,
            HorizontalAlignment = HorizontalAlignment.Center,
            Margin = new Thickness(0, 10, 0, 0),
        };
        serverRow.Children.Add(new Ellipse
        {
            Width = 6,
            Height = 6,
            Fill = B(Accent),
            Margin = new Thickness(0, 1, 6, 0),
            VerticalAlignment = VerticalAlignment.Center,
        });
        _serverLabel.FontSize = 11.5;
        _serverLabel.Foreground = B(Muted);
        _serverLabel.FontFamily = UiFont;
        _serverLabel.VerticalAlignment = VerticalAlignment.Center;
        serverRow.Children.Add(_serverLabel);
        DockPanel.SetDock(serverRow, Dock.Bottom);
        shell.Children.Add(serverRow);

        // Centered dark glass card
        var cardInner = new StackPanel { Margin = new Thickness(24, 18, 24, 16) };

        _welcomeText.FontSize = 20;
        _welcomeText.FontWeight = FontWeights.SemiBold;
        _welcomeText.Foreground = B(Ink);
        _welcomeText.FontFamily = UiFont;
        _welcomeText.Margin = new Thickness(0, 0, 0, 2);
        cardInner.Children.Add(_welcomeText);

        _subtitleText.FontSize = 12;
        _subtitleText.Foreground = B(Muted);
        _subtitleText.FontFamily = UiFont;
        _subtitleText.TextWrapping = TextWrapping.Wrap;
        _subtitleText.Margin = new Thickness(0, 0, 0, 12);
        cardInner.Children.Add(_subtitleText);

        // Segmented pill switcher: Sign in | Create account
        var tabGrid = new Grid { Margin = new Thickness(4) };
        tabGrid.ColumnDefinitions.Add(new ColumnDefinition());
        tabGrid.ColumnDefinitions.Add(new ColumnDefinition());

        SetupTabPill(_signInTabBorder, _signInTabLabel, () => SetMode(signUp: false));
        SetupTabPill(_signUpTabBorder, _signUpTabLabel, () => SetMode(signUp: true));
        Grid.SetColumn(_signInTabBorder, 0);
        Grid.SetColumn(_signUpTabBorder, 1);
        tabGrid.Children.Add(_signInTabBorder);
        tabGrid.Children.Add(_signUpTabBorder);

        var tabSurface = Surface(12, 0.06, tabGrid);
        tabSurface.Margin = new Thickness(0, 0, 0, 12);
        cardInner.Children.Add(tabSurface);

        // Create account extra fields: Full Name & Iraqi Phone Number (FIB)
        _fullNameLabel.FontSize = 11.5;
        _fullNameLabel.Foreground = B(Muted);
        _fullNameLabel.FontFamily = UiFont;
        _fullNameLabel.Margin = new Thickness(2, 0, 2, 4);
        _nameGroup.Children.Add(_fullNameLabel);
        _nameGroup.Children.Add(WrapInputBox(_fullName, isMono: false, forceLtr: false));

        _phoneLabel.FontSize = 11.5;
        _phoneLabel.Foreground = B(Muted);
        _phoneLabel.FontFamily = UiFont;
        _phoneLabel.Margin = new Thickness(2, 0, 2, 4);
        _nameGroup.Children.Add(_phoneLabel);
        _nameGroup.Children.Add(WrapInputBox(_phone, isMono: false, forceLtr: true));
        cardInner.Children.Add(_nameGroup);

        // Email
        _emailLabel.FontSize = 11.5;
        _emailLabel.Foreground = B(Muted);
        _emailLabel.FontFamily = UiFont;
        _emailLabel.Margin = new Thickness(2, 0, 2, 4);
        cardInner.Children.Add(_emailLabel);
        cardInner.Children.Add(WrapInputBox(_email, isMono: false, forceLtr: true));

        // Password
        _passwordLabel.FontSize = 11.5;
        _passwordLabel.Foreground = B(Muted);
        _passwordLabel.FontFamily = UiFont;
        _passwordLabel.Margin = new Thickness(2, 0, 2, 4);
        cardInner.Children.Add(_passwordLabel);
        cardInner.Children.Add(WrapPasswordBox(_password));

        // Activation Key (required in BOTH Sign in and Create account)
        var codeHeader = new DockPanel { Margin = new Thickness(2, 0, 0, 4) };
        var pasteBtn = MakePasteButton();
        DockPanel.SetDock(pasteBtn, Dock.Right);
        codeHeader.Children.Add(pasteBtn);
        _codeLabel.FontSize = 11.5;
        _codeLabel.Foreground = B(Muted);
        _codeLabel.FontFamily = UiFont;
        _codeLabel.VerticalAlignment = VerticalAlignment.Center;
        codeHeader.Children.Add(_codeLabel);
        _codeGroup.Children.Add(codeHeader);

        _activationCode.CharacterCasing = CharacterCasing.Upper;
        _codeGroup.Children.Add(WrapInputBox(_activationCode, isMono: true, forceLtr: true));
        cardInner.Children.Add(_codeGroup);

        // Status / Error banner
        _status.FontSize = 11.5;
        _status.FontFamily = UiFont;
        _status.TextWrapping = TextWrapping.Wrap;
        _statusBox.CornerRadius = new CornerRadius(10);
        _statusBox.BorderThickness = new Thickness(1);
        _statusBox.Padding = new Thickness(11, 7, 11, 7);
        _statusBox.Margin = new Thickness(0, 2, 0, 9);
        _statusBox.Child = _status;
        _statusBox.Visibility = Visibility.Collapsed;
        cardInner.Children.Add(_statusBox);

        // Primary CTA button
        _submit.IsDefault = true;
        _submit.Height = 40;
        _submit.FontSize = 13.5;
        _submit.FontWeight = FontWeights.SemiBold;
        _submit.FontFamily = UiFont;
        _submit.Foreground = Brushes.White;
        _submit.BorderThickness = new Thickness(1);
        _submit.BorderBrush = B(120, 255, 255, 255);
        _submit.Cursor = Cursors.Hand;
        _submit.Margin = new Thickness(0, 2, 0, 8);
        var ctaBg = new LinearGradientBrush(Color.FromRgb(0x93, 0x55, 0xFF), AccentDeep, 90);
        ctaBg.Freeze();
        _submit.Background = ctaBg;
        _submit.Effect = new DropShadowEffect { Color = AccentDeep, BlurRadius = 18, ShadowDepth = 0, Opacity = 0.45 };
        _submit.Template = CreatePrimaryButtonTemplate(12);
        _submit.Click += async (_, _) => await SubmitAsync();
        cardInner.Children.Add(_submit);

        // Link button to https://syncrobyt.com/#checkout ($3 via FIB, up to 24h admin activation)
        _payLinkText.FontSize = 11.5;
        _payLinkText.FontFamily = UiFont;
        _payLinkText.Foreground = B(Accent);
        _payLinkText.TextWrapping = TextWrapping.Wrap;
        _payLinkText.TextAlignment = TextAlignment.Center;

        _payLink.HorizontalAlignment = HorizontalAlignment.Stretch;
        _payLink.Padding = new Thickness(6, 3, 6, 3);
        _payLink.BorderThickness = new Thickness(0);
        _payLink.Background = Brushes.Transparent;
        _payLink.Cursor = Cursors.Hand;
        _payLink.Content = _payLinkText;
        _payLink.Template = CreateLinkButtonTemplate();
        _payLink.Click += (_, _) => OpenWebsite(CheckoutTabUrl);
        cardInner.Children.Add(_payLink);

        var cardScroll = new ScrollViewer
        {
            Content = cardInner,
            VerticalScrollBarVisibility = ScrollBarVisibility.Auto,
            HorizontalScrollBarVisibility = ScrollBarVisibility.Disabled,
        };

        var cardGrid = new Grid
        {
            Width = Math.Min(456, _winW - 44),
            HorizontalAlignment = HorizontalAlignment.Center,
            VerticalAlignment = VerticalAlignment.Center,
            MaxHeight = Math.Max(420, _winH - 104),
        };
        cardGrid.Children.Add(new Border
        {
            CornerRadius = new CornerRadius(20),
            Background = B(210, 0x11, 0x10, 0x1A),
            Effect = new DropShadowEffect { Color = Colors.Black, BlurRadius = 32, ShadowDepth = 8, Opacity = 0.55 },
        });
        cardGrid.Children.Add(Surface(20, 0.065, cardScroll, raised: true));

        _cardHost.HorizontalAlignment = HorizontalAlignment.Center;
        _cardHost.VerticalAlignment = VerticalAlignment.Center;
        _cardHost.Children.Add(cardGrid);
        shell.Children.Add(_cardHost);

        root.Children.Add(shell);

        // Allow dragging from backdrop outside card
        root.MouseLeftButtonDown += (_, e) =>
        {
            if (e.ChangedButton == MouseButton.Left && e.GetPosition(this).Y < 70)
            {
                try { DragMove(); } catch { }
            }
        };

        return root;
    }

    static UIElement BuildAmbientLights()
    {
        var g = new Grid { IsHitTestVisible = false, ClipToBounds = true };
        var centerAura = new Ellipse
        {
            Width = 560,
            Height = 460,
            HorizontalAlignment = HorizontalAlignment.Center,
            VerticalAlignment = VerticalAlignment.Center,
            Fill = new RadialGradientBrush(
                Color.FromArgb(62, AccentDeep.R, AccentDeep.G, AccentDeep.B),
                Color.FromArgb(0, AccentDeep.R, AccentDeep.G, AccentDeep.B)),
        };
        var topGlow = new Ellipse
        {
            Width = 400,
            Height = 300,
            HorizontalAlignment = HorizontalAlignment.Right,
            VerticalAlignment = VerticalAlignment.Top,
            Margin = new Thickness(0, -140, -100, 0),
            Fill = new RadialGradientBrush(
                Color.FromArgb(44, Accent.R, Accent.G, Accent.B),
                Color.FromArgb(0, Accent.R, Accent.G, Accent.B)),
        };
        var botGlow = new Ellipse
        {
            Width = 360,
            Height = 280,
            HorizontalAlignment = HorizontalAlignment.Left,
            VerticalAlignment = VerticalAlignment.Bottom,
            Margin = new Thickness(-110, 0, 0, -120),
            Fill = new RadialGradientBrush(
                Color.FromArgb(30, AccentDeep.R, AccentDeep.G, AccentDeep.B),
                Color.FromArgb(0, AccentDeep.R, AccentDeep.G, AccentDeep.B)),
        };
        g.Children.Add(centerAura);
        g.Children.Add(topGlow);
        g.Children.Add(botGlow);
        return g;
    }

    static StackPanel BuildBrandMark()
    {
        var brand = new StackPanel
        {
            Orientation = Orientation.Horizontal,
            VerticalAlignment = VerticalAlignment.Center,
        };
        var img = new Image
        {
            Source = LoadPng("mark-white.png"),
            Height = 14,
            HorizontalAlignment = HorizontalAlignment.Center,
            VerticalAlignment = VerticalAlignment.Center,
        };
        RenderOptions.SetBitmapScalingMode(img, BitmapScalingMode.HighQuality);
        var tile = new Border
        {
            Width = 26,
            Height = 26,
            CornerRadius = new CornerRadius(8),
            Margin = new Thickness(0, 0, 8, 0),
            Child = img,
            BorderThickness = new Thickness(1),
            Background = new LinearGradientBrush(Color.FromRgb(0x9D, 0x6B, 0xFF), Color.FromRgb(0x4C, 0x1D, 0x95), 55),
            BorderBrush = new LinearGradientBrush(Color.FromArgb(140, 255, 255, 255), Color.FromArgb(20, 255, 255, 255), 90),
        };
        brand.Children.Add(tile);

        var name = new TextBlock
        {
            FontSize = 14.5,
            FontWeight = FontWeights.SemiBold,
            FontFamily = UiFont,
            VerticalAlignment = VerticalAlignment.Center,
        };
        name.Inlines.Add(new System.Windows.Documents.Run("Syncro") { Foreground = B(Ink) });
        name.Inlines.Add(new System.Windows.Documents.Run("Byt") { Foreground = B(Accent) });
        brand.Children.Add(name);
        return brand;
    }

    static BitmapImage? LoadPng(string name)
    {
        try
        {
            var b = new BitmapImage();
            b.BeginInit();
            b.UriSource = new Uri("pack://application:,,,/Assets/" + name);
            b.CacheOption = BitmapCacheOption.OnLoad;
            b.EndInit();
            b.Freeze();
            return b;
        }
        catch
        {
            return null;
        }
    }

    UIElement BuildLangBar()
    {
        var row = new StackPanel
        {
            Orientation = Orientation.Horizontal,
            VerticalAlignment = VerticalAlignment.Center,
        };
        row.Children.Add(MakeLangChip(Lang.En, "EN"));
        row.Children.Add(MakeLangChip(Lang.Ku, "کوردی"));
        row.Children.Add(MakeLangChip(Lang.Ar, "عربي"));
        return row;
    }

    Border MakeLangChip(Lang lang, string label)
    {
        var tb = new TextBlock
        {
            Text = label,
            FontSize = 10.5,
            FontWeight = FontWeights.SemiBold,
            FontFamily = UiFont,
            Foreground = B(Muted),
            VerticalAlignment = VerticalAlignment.Center,
        };
        var b = new Border
        {
            CornerRadius = new CornerRadius(7),
            Padding = new Thickness(7, 4, 7, 4),
            Margin = new Thickness(1, 0, 1, 0),
            Cursor = Cursors.Hand,
            Background = Brushes.Transparent,
            Child = tb,
        };
        b.MouseLeftButtonDown += (_, e) => e.Handled = true;
        b.MouseLeftButtonUp += (_, e) => { e.Handled = true; ApplyLanguage(lang); };
        _langButtons[lang] = (b, tb);
        return b;
    }

    UIElement MakeCloseButton()
    {
        var g = Icon('\uE8BB', 10.5, Muted);
        g.HorizontalAlignment = HorizontalAlignment.Center;
        var hover = new Border
        {
            CornerRadius = new CornerRadius(10),
            Background = B(200, 0xE8, 0x11, 0x23),
            Opacity = 0,
        };
        var s = Surface(10, 0.06, null);
        s.Children.Add(hover);
        s.Children.Add(g);
        s.Width = 30;
        s.Height = 30;
        s.Cursor = Cursors.Hand;
        s.VerticalAlignment = VerticalAlignment.Center;
        s.MouseEnter += (_, _) => { hover.Opacity = 1; g.Foreground = Brushes.White; };
        s.MouseLeave += (_, _) => { hover.Opacity = 0; g.Foreground = B(Muted); };
        s.MouseLeftButtonDown += (_, e) => e.Handled = true;
        s.MouseLeftButtonUp += (_, e) => { e.Handled = true; DialogResult = false; Close(); };
        return s;
    }

    UIElement MakePasteButton()
    {
        _pasteLabel.FontSize = 10.5;
        _pasteLabel.FontFamily = UiFont;
        _pasteLabel.Foreground = B(Ink);
        _pasteLabel.Margin = new Thickness(9, 2, 9, 3);
        var s = Surface(8, 0.09, _pasteLabel);
        s.Cursor = Cursors.Hand;
        s.MouseEnter += (_, _) => s.Opacity = 0.8;
        s.MouseLeave += (_, _) => s.Opacity = 1;
        s.MouseLeftButtonDown += (_, e) => e.Handled = true;
        s.MouseLeftButtonUp += (_, e) =>
        {
            e.Handled = true;
            try
            {
                if (Clipboard.ContainsText())
                {
                    _activationCode.Text = Clipboard.GetText().Trim().ToUpperInvariant();
                    SetStatus(Copy[_lang].PastedMsg, isError: false);
                    _activationCode.Focus();
                    _activationCode.CaretIndex = _activationCode.Text.Length;
                }
            }
            catch { }
        };
        return s;
    }

    static void SetupTabPill(Border border, TextBlock label, Action onClick)
    {
        label.FontSize = 12.5;
        label.FontWeight = FontWeights.SemiBold;
        label.FontFamily = UiFont;
        label.HorizontalAlignment = HorizontalAlignment.Center;
        label.VerticalAlignment = VerticalAlignment.Center;

        border.Height = 30;
        border.CornerRadius = new CornerRadius(8);
        border.BorderThickness = new Thickness(1);
        border.Cursor = Cursors.Hand;
        border.Child = label;
        border.MouseLeftButtonDown += (_, e) => e.Handled = true;
        border.MouseLeftButtonUp += (_, e) => { e.Handled = true; onClick(); };
    }

    static Border WrapInputBox(TextBox box, bool isMono, bool forceLtr)
    {
        box.FontFamily = isMono ? new FontFamily("Consolas") : UiFont;
        box.FontSize = isMono ? 13 : 12.5;
        box.Foreground = B(Ink);
        box.CaretBrush = B(Ink);
        box.Background = Brushes.Transparent;
        box.BorderThickness = new Thickness(0);
        box.FocusVisualStyle = null;
        box.VerticalContentAlignment = VerticalAlignment.Center;
        box.Height = 28;
        if (forceLtr) box.FlowDirection = FlowDirection.LeftToRight;

        var wrap = new Border
        {
            CornerRadius = new CornerRadius(10),
            BorderThickness = new Thickness(1),
            Padding = new Thickness(11, 2, 11, 2),
            Margin = new Thickness(0, 0, 0, 8),
            Background = B(255, 0x15, 0x15, 0x1C),
            BorderBrush = B(46, 255, 255, 255),
            Child = box,
        };
        box.GotKeyboardFocus += (_, _) => wrap.BorderBrush = B(210, Accent.R, Accent.G, Accent.B);
        box.LostKeyboardFocus += (_, _) => wrap.BorderBrush = B(46, 255, 255, 255);
        return wrap;
    }

    static Border WrapPasswordBox(PasswordBox box)
    {
        box.FontFamily = UiFont;
        box.FontSize = 12.5;
        box.Foreground = B(Ink);
        box.CaretBrush = B(Ink);
        box.Background = Brushes.Transparent;
        box.BorderThickness = new Thickness(0);
        box.FocusVisualStyle = null;
        box.VerticalContentAlignment = VerticalAlignment.Center;
        box.Height = 28;
        box.FlowDirection = FlowDirection.LeftToRight;

        var wrap = new Border
        {
            CornerRadius = new CornerRadius(10),
            BorderThickness = new Thickness(1),
            Padding = new Thickness(11, 2, 11, 2),
            Margin = new Thickness(0, 0, 0, 8),
            Background = B(255, 0x15, 0x15, 0x1C),
            BorderBrush = B(46, 255, 255, 255),
            Child = box,
        };
        box.GotKeyboardFocus += (_, _) => wrap.BorderBrush = B(210, Accent.R, Accent.G, Accent.B);
        box.LostKeyboardFocus += (_, _) => wrap.BorderBrush = B(46, 255, 255, 255);
        return wrap;
    }

    static ControlTemplate CreatePrimaryButtonTemplate(double radius)
    {
        var tpl = new ControlTemplate(typeof(Button));
        var border = new FrameworkElementFactory(typeof(Border));
        border.SetValue(Border.CornerRadiusProperty, new CornerRadius(radius));
        border.SetBinding(Border.BackgroundProperty, new System.Windows.Data.Binding("Background") { RelativeSource = System.Windows.Data.RelativeSource.TemplatedParent });
        border.SetBinding(Border.BorderBrushProperty, new System.Windows.Data.Binding("BorderBrush") { RelativeSource = System.Windows.Data.RelativeSource.TemplatedParent });
        border.SetBinding(Border.BorderThicknessProperty, new System.Windows.Data.Binding("BorderThickness") { RelativeSource = System.Windows.Data.RelativeSource.TemplatedParent });

        var content = new FrameworkElementFactory(typeof(ContentPresenter));
        content.SetValue(HorizontalAlignmentProperty, HorizontalAlignment.Center);
        content.SetValue(VerticalAlignmentProperty, VerticalAlignment.Center);
        border.AppendChild(content);
        tpl.VisualTree = border;
        return tpl;
    }

    static ControlTemplate CreateLinkButtonTemplate()
    {
        var tpl = new ControlTemplate(typeof(Button));
        var presenter = new FrameworkElementFactory(typeof(ContentPresenter));
        presenter.SetValue(HorizontalAlignmentProperty, HorizontalAlignment.Center);
        presenter.SetValue(VerticalAlignmentProperty, VerticalAlignment.Center);
        tpl.VisualTree = presenter;
        return tpl;
    }

    void ApplyLanguage(Lang lang)
    {
        _lang = lang;
        var c = Copy[lang];
        Title = c.WindowTitle;
        _cardHost.FlowDirection = c.Dir;
        _welcomeText.Text = _isSignUpMode ? c.WelcomeSignUp : c.Welcome;
        _subtitleText.Text = _isSignUpMode ? c.SubtitleSignUp : c.Subtitle;
        _signInTabLabel.Text = c.SignInTab;
        _signUpTabLabel.Text = c.SignUpTab;
        _fullNameLabel.Text = c.FullNameLabel;
        _phoneLabel.Text = c.PhoneLabel;
        _emailLabel.Text = c.EmailLabel;
        _passwordLabel.Text = _isSignUpMode ? c.PasswordSignUpLabel : c.PasswordLabel;
        _codeLabel.Text = c.CodeLabel;
        _pasteLabel.Text = c.PasteBtn;
        _payLinkText.Text = c.PayLink;
        _serverLabel.Text = c.ServerLabel;
        if (!_busy)
            _submit.Content = _isSignUpMode ? c.SubmitSignUp : c.SubmitSignIn;

        foreach (var kv in _langButtons)
        {
            bool active = kv.Key == lang;
            kv.Value.border.Background = active ? B(160, AccentDeep.R, AccentDeep.G, AccentDeep.B) : Brushes.Transparent;
            kv.Value.label.Foreground = active ? B(Ink) : B(Muted);
        }
    }

    void SetMode(bool signUp)
    {
        _isSignUpMode = signUp;
        _nameGroup.Visibility = signUp ? Visibility.Visible : Visibility.Collapsed;
        _codeGroup.Visibility = Visibility.Visible;

        var c = Copy[_lang];
        _welcomeText.Text = signUp ? c.WelcomeSignUp : c.Welcome;
        _subtitleText.Text = signUp ? c.SubtitleSignUp : c.Subtitle;
        _passwordLabel.Text = signUp ? c.PasswordSignUpLabel : c.PasswordLabel;
        if (!_busy)
            _submit.Content = signUp ? c.SubmitSignUp : c.SubmitSignIn;
        SetStatus("", isError: true);

        var activeBg = new LinearGradientBrush(
            Color.FromArgb(145, AccentDeep.R, AccentDeep.G, AccentDeep.B),
            Color.FromArgb(85, AccentDeep.R, AccentDeep.G, AccentDeep.B), 90);
        activeBg.Freeze();
        var activeRim = B(145, Accent.R, Accent.G, Accent.B);

        _signInTabBorder.Background = signUp ? Brushes.Transparent : activeBg;
        _signInTabBorder.BorderBrush = signUp ? Brushes.Transparent : activeRim;
        _signInTabLabel.Foreground = signUp ? B(Muted) : B(Ink);

        _signUpTabBorder.Background = signUp ? activeBg : Brushes.Transparent;
        _signUpTabBorder.BorderBrush = signUp ? activeRim : Brushes.Transparent;
        _signUpTabLabel.Foreground = signUp ? B(Ink) : B(Muted);
    }

    void SetStatus(string text, bool isError)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            _status.Text = "";
            _statusBox.Visibility = Visibility.Collapsed;
            return;
        }
        _status.Text = text;
        if (isError)
        {
            _status.Foreground = B(Color.FromRgb(0xFF, 0x8F, 0x9B));
            _statusBox.Background = B(38, 0xF4, 0x3F, 0x5E);
            _statusBox.BorderBrush = B(90, 0xF4, 0x3F, 0x5E);
        }
        else
        {
            _status.Foreground = B(Accent);
            _statusBox.Background = B(36, AccentDeep.R, AccentDeep.G, AccentDeep.B);
            _statusBox.BorderBrush = B(95, Accent.R, Accent.G, Accent.B);
        }
        _statusBox.Visibility = Visibility.Visible;
    }

    void TrySetWindowIcon()
    {
        try
        {
            Icon = BitmapFrame.Create(new Uri("pack://application:,,,/Assets/syncrobyt.ico"));
        }
        catch { }
    }

    void OpenWebsite(string url)
    {
        try
        {
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        }
        catch (Win32Exception)
        {
            SetStatus($"Could not open a browser. Visit {url} in your browser.", isError: true);
        }
        catch (InvalidOperationException)
        {
            SetStatus($"Could not open a browser. Visit {url} in your browser.", isError: true);
        }
    }

    static int CountPhoneDigits(string raw)
    {
        int count = 0;
        foreach (char ch in raw)
        {
            if ((ch >= '0' && ch <= '9') ||
                (ch >= '\u0660' && ch <= '\u0669') ||
                (ch >= '\u06F0' && ch <= '\u06F9'))
            {
                count++;
            }
        }
        return count;
    }

    async Task SubmitAsync()
    {
        if (_busy) return;
        var c = Copy[_lang];
        var fullName = _fullName.Text.Trim();
        var phone = _phone.Text.Trim();
        var email = _email.Text.Trim();
        var password = _password.Password;
        var activationKey = _activationCode.Text.Trim().ToUpperInvariant();

        // Reuse the token from an earlier login/register in this dialog session when completing activation.
        bool reuseSignedInToken =
            !string.IsNullOrWhiteSpace(_signedInToken) &&
            string.Equals(_signedInEmail, email, StringComparison.OrdinalIgnoreCase) &&
            (password.Length == 0 || string.Equals(_signedInPassword, password, StringComparison.Ordinal));

        if (!reuseSignedInToken)
        {
            if (_isSignUpMode && fullName.Length < 2)
            {
                SetStatus(c.ErrName, isError: true);
                _fullName.Focus();
                return;
            }
            if (_isSignUpMode && CountPhoneDigits(phone) < 10)
            {
                SetStatus(c.ErrPhone, isError: true);
                _phone.Focus();
                return;
            }
            if (email.Length == 0 || password.Length == 0)
            {
                SetStatus(c.ErrEmailPw, isError: true);
                if (email.Length == 0) _email.Focus();
                else _password.Focus();
                return;
            }
            if (_isSignUpMode && password.Length < 6)
            {
                SetStatus(c.ErrPwLen, isError: true);
                _password.Focus();
                return;
            }
        }

        _busy = true;
        _submit.IsEnabled = false;
        _submit.Opacity = 0.72;
        _submit.Content = c.Working;
        SetStatus("", isError: true);

        try
        {
            string token = _signedInToken ?? "";
            string sessionEmail = _signedInEmail ?? email;
            bool accountHasServerLicense = _signedInHasLicense;

            if (!reuseSignedInToken)
            {
                var auth = await AuthenticateAsync(_isSignUpMode, fullName, phone, email, password);
                if (!auth.ok)
                {
                    SetStatus(auth.error, isError: true);
                    return;
                }

                token = auth.token;
                sessionEmail = auth.email;
                accountHasServerLicense = auth.hasLicense;
                _signedInToken = token;
                _signedInEmail = sessionEmail;
                _signedInPassword = password;
                _signedInHasLicense = accountHasServerLicense;
            }

            if (string.IsNullOrWhiteSpace(activationKey))
            {
                SetStatus(c.ErrNeedLicense, isError: false);
                _activationCode.Focus();
                if (!accountHasServerLicense)
                {
                    OpenWebsite(CheckoutTabUrl);
                }
                return;
            }

            var activated = await ActivateKeyAsync(token, activationKey);

            // If a reused token expired while the window stayed open and password is available, re-login once.
            if (!activated.ok && activated.unauthorized && reuseSignedInToken && password.Length > 0)
            {
                var reAuth = await AuthenticateAsync(signUp: false, "", "", email, password);
                if (reAuth.ok)
                {
                    token = reAuth.token;
                    sessionEmail = reAuth.email;
                    _signedInToken = token;
                    _signedInEmail = sessionEmail;
                    _signedInPassword = password;
                    _signedInHasLicense = reAuth.hasLicense;
                    activated = await ActivateKeyAsync(token, activationKey);
                }
                else
                {
                    _signedInToken = null;
                    _signedInEmail = null;
                    _signedInPassword = null;
                }
            }
            else if (!activated.ok && activated.unauthorized)
            {
                _signedInToken = null;
                _signedInEmail = null;
                _signedInPassword = null;
            }

            if (!activated.ok)
            {
                SetStatus(activated.error, isError: true);
                _activationCode.Focus();
                return;
            }

            SaveSession(sessionEmail, activated.token, activated.activationKey);
            IsAccountLicensed = true;
            _password.Clear();
            _signedInPassword = null;

            string successMsg = activated.kickedPrevious
                ? (!string.IsNullOrWhiteSpace(activated.previousDeviceName)
                    ? string.Format(c.SignedInSuccessKickedNamed, activated.previousDeviceName)
                    : c.SignedInSuccessKicked)
                : c.SignedInSuccess;

            _status.Text = successMsg;
            _status.Foreground = B(Color.FromRgb(0xA7, 0xF3, 0xD0));
            _statusBox.Background = B(34, 0x10, 0xB9, 0x81);
            _statusBox.BorderBrush = B(90, 0x34, 0xD3, 0x99);
            _statusBox.Visibility = Visibility.Visible;
            await Task.Delay(500);
            DialogResult = true;
        }
        catch (HttpRequestException)
        {
            SetStatus("Internet connection required. Could not connect to syncrobyt.com.", isError: true);
        }
        catch (TaskCanceledException)
        {
            SetStatus("Request timed out. Check your internet connection and try again.", isError: true);
        }
        catch (JsonException)
        {
            SetStatus("The authentication service returned an invalid response. Please try again later.", isError: true);
        }
        catch (Exception ex)
        {
            Log.Write("SignIn submit error: " + ex.Message);
            SetStatus("Sign in failed: " + ex.Message, isError: true);
        }
        finally
        {
            _busy = false;
            _submit.IsEnabled = true;
            _submit.Opacity = 1;
            _submit.Content = _isSignUpMode ? Copy[_lang].SubmitSignUp : Copy[_lang].SubmitSignIn;
        }
    }

    static async Task<(bool ok, string token, string email, bool hasLicense, string error)> AuthenticateAsync(
        bool signUp,
        string fullName,
        string phone,
        string email,
        string password)
    {
        var payloadObj = signUp
            ? new JsonObject
            {
                ["fullName"] = fullName,
                ["email"] = email,
                ["phone"] = phone,
                ["password"] = password,
            }
            : new JsonObject
            {
                ["email"] = email,
                ["password"] = password,
            };

        using var content = new StringContent(payloadObj.ToJsonString(), Encoding.UTF8, "application/json");
        using var response = await Client.PostAsync(signUp ? RegisterUrl : LoginUrl, content);
        var responseBody = await response.Content.ReadAsStringAsync();

        using var document = TryParseJson(responseBody);
        if (document == null)
        {
            return (false, "", "", false, $"Authentication service returned an unexpected response (HTTP {(int)response.StatusCode}).");
        }

        var root = document.RootElement;
        var succeeded =
            root.ValueKind == JsonValueKind.Object &&
            root.TryGetProperty("ok", out var ok) &&
            ok.ValueKind == JsonValueKind.True;

        if (!response.IsSuccessStatusCode || !succeeded)
        {
            return (false, "", "", false, ReadError(root, "Authentication failed. Check your details and try again."));
        }

        var token = ReadJsonString(root, "token");
        if (string.IsNullOrWhiteSpace(token))
        {
            return (false, "", "", false, "Authentication response did not include a session token.");
        }

        var resolvedEmail = ReadAccountEmail(root);
        if (string.IsNullOrWhiteSpace(resolvedEmail)) resolvedEmail = email;
        bool hasLicense = TryReadActiveKey(root, out _);
        return (true, token, resolvedEmail, hasLicense, "");
    }

    internal static async Task<(bool ok, string token, string activationKey, bool kickedPrevious, string previousDeviceName, bool unauthorized, string error)> ActivateKeyAsync(
        string authToken,
        string activationKey)
    {
        var deviceId = GetDeviceId();
        var deviceName = GetDeviceName();
        var payload = new JsonObject
        {
            ["activationKey"] = activationKey.Trim().ToUpperInvariant(),
            ["deviceId"] = deviceId,
            ["deviceName"] = deviceName,
        }.ToJsonString();

        using var req = new HttpRequestMessage(HttpMethod.Post, ActivateUrl)
        {
            Content = new StringContent(payload, Encoding.UTF8, "application/json"),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", authToken);
        req.Headers.TryAddWithoutValidation("X-Device-Id", deviceId);
        req.Headers.TryAddWithoutValidation("X-Device-Name", deviceName);

        using var res = await Client.SendAsync(req);
        var body = await res.Content.ReadAsStringAsync();
        bool unauthorized = res.StatusCode == HttpStatusCode.Unauthorized;

        using var doc = TryParseJson(body);
        if (doc == null)
        {
            return (false, "", "", false, "", unauthorized, $"Activation service returned an unexpected response (HTTP {(int)res.StatusCode}).");
        }

        var root = doc.RootElement;
        var ok = root.ValueKind == JsonValueKind.Object &&
                 root.TryGetProperty("ok", out var okProp) &&
                 okProp.ValueKind == JsonValueKind.True;
        var nextToken = ReadJsonString(root, "token");
        var key = ReadJsonString(root, "activationKey");
        var kickedPrevious =
            root.ValueKind == JsonValueKind.Object &&
            root.TryGetProperty("kickedPreviousDevice", out var kickedProp) &&
            kickedProp.ValueKind == JsonValueKind.True;
        var previousDeviceName = ReadJsonString(root, "previousDeviceName");

        if (!res.IsSuccessStatusCode || !ok || string.IsNullOrWhiteSpace(nextToken) || string.IsNullOrWhiteSpace(key))
        {
            return (false, "", "", false, "", unauthorized, ReadError(root, "Invalid activation key. Please check your key and try again."));
        }
        return (true, nextToken, key, kickedPrevious, previousDeviceName, false, "");
    }

    static JsonDocument? TryParseJson(string body)
    {
        if (string.IsNullOrWhiteSpace(body)) return null;
        try { return JsonDocument.Parse(body); }
        catch (JsonException) { return null; }
    }

    static string ReadError(JsonElement root, string fallback)
    {
        return root.ValueKind == JsonValueKind.Object &&
               root.TryGetProperty("error", out var error) &&
               error.ValueKind == JsonValueKind.String
            ? error.GetString() ?? fallback
            : fallback;
    }

    static string ReadAccountEmail(JsonElement root)
    {
        if (root.ValueKind != JsonValueKind.Object) return "";
        if (!root.TryGetProperty("account", out var account) || account.ValueKind != JsonValueKind.Object) return "";
        return ReadJsonString(account, "email");
    }

    static bool TryReadActiveKey(JsonElement root, out string licenseKey)
    {
        licenseKey = "";
        if (root.ValueKind != JsonValueKind.Object) return false;
        if (root.TryGetProperty("activeKey", out var activeProp) &&
            activeProp.ValueKind == JsonValueKind.String)
        {
            licenseKey = activeProp.GetString() ?? "";
            if (licenseKey.Length > 0) return true;
        }
        if (!root.TryGetProperty("account", out var account) || account.ValueKind != JsonValueKind.Object) return false;
        if (!account.TryGetProperty("license", out var license) || license.ValueKind != JsonValueKind.Object) return false;
        if (!license.TryGetProperty("key", out var keyProp) || keyProp.ValueKind != JsonValueKind.String) return false;
        licenseKey = keyProp.GetString() ?? "";
        return licenseKey.Length > 0;
    }

    static string ReadJsonString(JsonElement root, string prop)
    {
        return root.ValueKind == JsonValueKind.Object &&
               root.TryGetProperty(prop, out var val) &&
               val.ValueKind == JsonValueKind.String
            ? val.GetString() ?? ""
            : "";
    }

    internal static (string email, string token, string licenseKey) ReadSavedSession()
    {
        try
        {
            if (!File.Exists(SessionPath)) return ("", "", "");
            using var doc = JsonDocument.Parse(File.ReadAllText(SessionPath));
            var root = doc.RootElement;
            return (
                ReadJsonString(root, "Email"),
                ReadJsonString(root, "Token"),
                ReadJsonString(root, "LicenseKey")
            );
        }
        catch
        {
            return ("", "", "");
        }
    }

    public static void ShowActivationSettingsDialog(Action onSignOut)
    {
        var win = new ActivationSettingsWindow(onSignOut);
        win.ShowDialog();
    }

    internal static void SaveSession(string email, string token, string licenseKey)
    {
        try
        {
            var dir = System.IO.Path.GetDirectoryName(SessionPath)!;
            Directory.CreateDirectory(dir);
            var json = new JsonObject
            {
                ["Email"] = email,
                ["Token"] = token,
                ["LicenseKey"] = licenseKey,
                ["VerifiedAtUtc"] = DateTime.UtcNow.ToString("o"),
            }.ToJsonString();
            File.WriteAllText(SessionPath, json);
        }
        catch { }
    }

    static void TryDeleteSession()
    {
        try { if (File.Exists(SessionPath)) File.Delete(SessionPath); } catch { }
    }
}

sealed class ActivationSettingsWindow : Window
{
    const int Wd = 476, Hd = 474, Radius = 22;
    readonly TextBlock _emailVal = new();
    readonly TextBlock _keyVal = new();
    readonly TextBox _newKeyBox = new();
    readonly TextBlock _status = new();
    readonly Border _statusBox = new();
    readonly Button _applyBtn = new();

    public ActivationSettingsWindow(Action onSignOut)
    {
        Title = "Activation & Account · SyncroByt";
        Width = Wd;
        Height = Hd;
        WindowStyle = WindowStyle.None;
        AllowsTransparency = true;
        Background = Brushes.Transparent;
        ResizeMode = ResizeMode.NoResize;
        WindowStartupLocation = WindowStartupLocation.CenterScreen;
        Foreground = B(Ink);
        FontFamily = UiFont;

        try { Icon = BitmapFrame.Create(new Uri("pack://application:,,,/Assets/syncrobyt.ico")); } catch { }

        SourceInitialized += (_, _) =>
        {
            try
            {
                var h = new WindowInteropHelper(this).Handle;
                var dpi = VisualTreeHelper.GetDpi(this);
                Backdrop.Enable(h, (int)(Wd * dpi.DpiScaleX), (int)(Hd * dpi.DpiScaleY), (int)(Radius * dpi.DpiScaleX));
            }
            catch { }
        };

        KeyDown += (_, e) => { if (e.Key == Key.Escape) Close(); };

        var clip = new RectangleGeometry(new Rect(0, 0, Wd, Hd), Radius, Radius);
        clip.Freeze();
        var root = new Grid { Clip = clip, ClipToBounds = true };
        WindowLayers(root, Radius);

        var session = SignInWindow.ReadSavedSession();
        var stack = new StackPanel { Margin = new Thickness(26, 22, 26, 22) };

        // Top bar
        var topBar = new DockPanel { Margin = new Thickness(0, 0, 0, 14) };
        var closeIcon = Icon('\uE8BB', 10.5, Muted);
        closeIcon.HorizontalAlignment = HorizontalAlignment.Center;
        var closeBtn = Surface(10, 0.06, closeIcon);
        closeBtn.Width = 30;
        closeBtn.Height = 30;
        closeBtn.Cursor = Cursors.Hand;
        closeBtn.MouseLeftButtonDown += (_, e) => e.Handled = true;
        closeBtn.MouseLeftButtonUp += (_, e) => { e.Handled = true; Close(); };
        DockPanel.SetDock(closeBtn, Dock.Right);
        topBar.Children.Add(closeBtn);

        var titleStack = new StackPanel();
        titleStack.Children.Add(Text("Activation & Account", 19, Ink, FontWeights.SemiBold));
        var sub = Text("Only one device can use an activation key at a time. Applying a key here signs out any previous device.", 12, Muted);
        sub.Margin = new Thickness(0, 3, 12, 0);
        titleStack.Children.Add(sub);
        topBar.Children.Add(titleStack);
        stack.Children.Add(topBar);

        var infoStack = new StackPanel { Margin = new Thickness(16, 12, 16, 12) };
        _emailVal.Text = $"Signed in: {(string.IsNullOrWhiteSpace(session.email) ? "—" : session.email)}";
        _emailVal.FontSize = 12.5;
        _emailVal.FontFamily = UiFont;
        _emailVal.Foreground = B(Ink);
        _emailVal.Margin = new Thickness(0, 0, 0, 4);
        infoStack.Children.Add(_emailVal);

        infoStack.Children.Add(new TextBlock
        {
            Text = $"This device: {Environment.MachineName}",
            FontSize = 12,
            FontFamily = UiFont,
            Foreground = B(Muted),
            Margin = new Thickness(0, 0, 0, 4),
        });

        _keyVal.Text = $"Active key: {(string.IsNullOrWhiteSpace(session.licenseKey) ? "Not applied" : session.licenseKey)}";
        _keyVal.FontSize = 12.5;
        _keyVal.FontFamily = new FontFamily("Consolas");
        _keyVal.Foreground = B(Accent);
        infoStack.Children.Add(_keyVal);
        var infoCard = Surface(14, 0.06, infoStack, raised: true);
        infoCard.Margin = new Thickness(0, 0, 0, 14);
        stack.Children.Add(infoCard);

        stack.Children.Add(new TextBlock
        {
            Text = "Apply or switch activation key",
            FontSize = 11.5,
            FontFamily = UiFont,
            Foreground = B(Muted),
            Margin = new Thickness(2, 0, 2, 5),
        });

        _newKeyBox.Height = 32;
        _newKeyBox.FontFamily = new FontFamily("Consolas");
        _newKeyBox.FontSize = 13.5;
        _newKeyBox.Foreground = B(Ink);
        _newKeyBox.CaretBrush = B(Ink);
        _newKeyBox.Background = Brushes.Transparent;
        _newKeyBox.BorderThickness = new Thickness(0);
        _newKeyBox.CharacterCasing = CharacterCasing.Upper;
        _newKeyBox.VerticalContentAlignment = VerticalAlignment.Center;
        _newKeyBox.Text = session.licenseKey;
        var keyWrap = new Border
        {
            CornerRadius = new CornerRadius(11),
            BorderThickness = new Thickness(1),
            Padding = new Thickness(11, 2, 11, 2),
            Margin = new Thickness(0, 0, 0, 10),
            Background = B(255, 0x15, 0x15, 0x19),
            BorderBrush = B(46, 255, 255, 255),
            Child = _newKeyBox,
        };
        _newKeyBox.GotKeyboardFocus += (_, _) => keyWrap.BorderBrush = B(210, Accent.R, Accent.G, Accent.B);
        _newKeyBox.LostKeyboardFocus += (_, _) => keyWrap.BorderBrush = B(46, 255, 255, 255);
        stack.Children.Add(keyWrap);

        _status.FontSize = 12;
        _status.FontFamily = UiFont;
        _status.TextWrapping = TextWrapping.Wrap;
        _statusBox.CornerRadius = new CornerRadius(10);
        _statusBox.BorderThickness = new Thickness(1);
        _statusBox.Padding = new Thickness(10, 7, 10, 7);
        _statusBox.Margin = new Thickness(0, 0, 0, 10);
        _statusBox.Child = _status;
        _statusBox.Visibility = Visibility.Collapsed;
        stack.Children.Add(_statusBox);

        var ctaBg = new LinearGradientBrush(Color.FromRgb(0x93, 0x55, 0xFF), AccentDeep, 90);
        ctaBg.Freeze();
        _applyBtn.IsDefault = true;
        _applyBtn.Content = "Apply Activation Key";
        _applyBtn.Height = 40;
        _applyBtn.FontSize = 13.5;
        _applyBtn.FontWeight = FontWeights.SemiBold;
        _applyBtn.FontFamily = UiFont;
        _applyBtn.Foreground = Brushes.White;
        _applyBtn.Background = ctaBg;
        _applyBtn.BorderBrush = B(120, 255, 255, 255);
        _applyBtn.BorderThickness = new Thickness(1);
        _applyBtn.Cursor = Cursors.Hand;
        _applyBtn.Margin = new Thickness(0, 0, 0, 10);
        _applyBtn.Template = MakeRoundedBtn(12);
        _applyBtn.Click += async (_, _) => await ApplyKeyAsync();
        stack.Children.Add(_applyBtn);

        var signOutBtn = new Button
        {
            Content = "Sign out",
            Height = 36,
            FontSize = 12.5,
            FontWeight = FontWeights.SemiBold,
            FontFamily = UiFont,
            Foreground = B(Color.FromRgb(0xFF, 0x99, 0xA6)),
            Background = B(38, 0xF4, 0x3F, 0x5E),
            BorderBrush = B(85, 0xF4, 0x3F, 0x5E),
            BorderThickness = new Thickness(1),
            Cursor = Cursors.Hand,
            Template = MakeRoundedBtn(10),
        };
        signOutBtn.Click += (_, _) =>
        {
            Close();
            onSignOut();
        };
        stack.Children.Add(signOutBtn);

        root.Children.Add(stack);
        root.MouseLeftButtonDown += (_, e) => { if (e.GetPosition(this).Y < 60) try { DragMove(); } catch { } };
        Content = root;
    }

    static ControlTemplate MakeRoundedBtn(double r)
    {
        var tpl = new ControlTemplate(typeof(Button));
        var border = new FrameworkElementFactory(typeof(Border));
        border.SetValue(Border.CornerRadiusProperty, new CornerRadius(r));
        border.SetBinding(Border.BackgroundProperty, new System.Windows.Data.Binding("Background") { RelativeSource = System.Windows.Data.RelativeSource.TemplatedParent });
        border.SetBinding(Border.BorderBrushProperty, new System.Windows.Data.Binding("BorderBrush") { RelativeSource = System.Windows.Data.RelativeSource.TemplatedParent });
        border.SetBinding(Border.BorderThicknessProperty, new System.Windows.Data.Binding("BorderThickness") { RelativeSource = System.Windows.Data.RelativeSource.TemplatedParent });
        var cp = new FrameworkElementFactory(typeof(ContentPresenter));
        cp.SetValue(HorizontalAlignmentProperty, HorizontalAlignment.Center);
        cp.SetValue(VerticalAlignmentProperty, VerticalAlignment.Center);
        border.AppendChild(cp);
        tpl.VisualTree = border;
        return tpl;
    }

    async Task ApplyKeyAsync()
    {
        var key = _newKeyBox.Text.Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(key))
        {
            ShowStatus("Enter an activation key.", isError: true);
            return;
        }

        var session = SignInWindow.ReadSavedSession();
        if (string.IsNullOrWhiteSpace(session.token))
        {
            ShowStatus("Please sign in again before applying a key.", isError: true);
            return;
        }

        _applyBtn.IsEnabled = false;
        ShowStatus("Verifying activation key…", isError: false);
        try
        {
            var res = await SignInWindow.ActivateKeyAsync(session.token, key);
            if (!res.ok)
            {
                ShowStatus(res.error, isError: true);
                return;
            }
            SignInWindow.SaveSession(session.email, res.token, res.activationKey);
            _keyVal.Text = $"Active key: {res.activationKey}";
            _newKeyBox.Text = res.activationKey;
            string msg = res.kickedPrevious
                ? (!string.IsNullOrWhiteSpace(res.previousDeviceName)
                    ? $"Activation key applied. Signed out previous device ({res.previousDeviceName})."
                    : "Activation key applied. The previous device using this key has been signed out.")
                : "Activation key applied on this device.";
            ShowStatus(msg, isError: false);
        }
        catch (HttpRequestException)
        {
            ShowStatus("Could not reach syncrobyt.com. Check your internet connection.", isError: true);
        }
        catch (TaskCanceledException)
        {
            ShowStatus("Request timed out. Try again.", isError: true);
        }
        catch (Exception ex)
        {
            Log.Write("ApplyKey error: " + ex.Message);
            ShowStatus("Could not apply key: " + ex.Message, isError: true);
        }
        finally
        {
            _applyBtn.IsEnabled = true;
        }
    }

    void ShowStatus(string text, bool isError)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            _status.Text = "";
            _statusBox.Visibility = Visibility.Collapsed;
            return;
        }
        _status.Text = text;
        if (isError)
        {
            _status.Foreground = B(Color.FromRgb(0xFF, 0x8F, 0x9B));
            _statusBox.Background = B(38, 0xF4, 0x3F, 0x5E);
            _statusBox.BorderBrush = B(90, 0xF4, 0x3F, 0x5E);
        }
        else
        {
            _status.Foreground = B(Color.FromRgb(0xA7, 0xF3, 0xD0));
            _statusBox.Background = B(32, 0x10, 0xB9, 0x81);
            _statusBox.BorderBrush = B(85, 0x34, 0xD3, 0x99);
        }
        _statusBox.Visibility = Visibility.Visible;
    }
}
