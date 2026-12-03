using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Win32;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Effects;
using System.Windows.Media.Imaging;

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
    const string SignUpTabUrl = BaseUrl + "/#signup";

    static readonly HttpClient Client = new(new HttpClientHandler { UseCookies = false })
    {
        Timeout = TimeSpan.FromSeconds(15),
    };

    static readonly string SessionPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "SyncroByt",
        "account-session.json");

    public static bool IsAccountLicensed { get; private set; }

    static readonly string DeviceFallbackPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "SyncroByt",
        "device-id.txt");

    static readonly string NoticePath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "SyncroByt",
        "signout-notice.txt");

    static void SaveSignOutNotice(string reason)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(reason)) return;
            Directory.CreateDirectory(Path.GetDirectoryName(NoticePath)!);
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
                if (File.Exists(DeviceFallbackPath))
                {
                    raw = File.ReadAllText(DeviceFallbackPath).Trim();
                }
                if (string.IsNullOrWhiteSpace(raw))
                {
                    raw = Guid.NewGuid().ToString("N");
                    Directory.CreateDirectory(Path.GetDirectoryName(DeviceFallbackPath)!);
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
            if (File.Exists(SessionPath))
            {
                var saved = JsonSerializer.Deserialize<SavedSession>(File.ReadAllText(SessionPath));
                if (saved != null && !string.IsNullOrWhiteSpace(saved.Token))
                {
                    using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(4));
                    using var req = new HttpRequestMessage(HttpMethod.Post, LogoutUrl)
                    {
                        Content = new StringContent(
                            JsonSerializer.Serialize(new { deviceId = GetDeviceId() }),
                            Encoding.UTF8,
                            "application/json"),
                    };
                    req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", saved.Token);
                    req.Headers.TryAddWithoutValidation("X-Device-Id", GetDeviceId());
                    Client.SendAsync(req, cts.Token).GetAwaiter().GetResult();
                }
            }
        }
        catch { }

        IsAccountLicensed = false;
        TryDeleteSession();
    }

    sealed class SavedSession
    {
        public string Email { get; set; } = "";
        public string Token { get; set; } = "";
        public string LicenseKey { get; set; } = "";
        public string VerifiedAtUtc { get; set; } = "";
    }

    enum Lang { En, Ku, Ar }

    sealed class CopyPack
    {
        public string WindowTitle = "";
        public string Welcome = "";
        public string Subtitle = "";
        public string SignInTab = "";
        public string SignUpTab = "";
        public string FullNameLabel = "";
        public string PhoneLabel = "";
        public string EmailLabel = "";
        public string PasswordLabel = "";
        public string CodeLabel = "";
        public string PayLink = "";
        public string SubmitSignIn = "";
        public string SubmitSignUp = "";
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
            WindowTitle = "Account · SyncroByt",
            Welcome = "Welcome back",
            Subtitle = "SyncroByt requires an account with an active license.",
            SignInTab = "Sign in",
            SignUpTab = "Create account",
            FullNameLabel = "Full name",
            PhoneLabel = "Phone number (FIB)",
            EmailLabel = "Email",
            PasswordLabel = "Password",
            CodeLabel = "Activation key (required)",
            PayLink = "Pay $3 via FIB on syncrobyt.com",
            SubmitSignIn = "Sign in & Activate",
            SubmitSignUp = "Create account & Activate",
            ServerLabel = "Server: syncrobyt.com",
            ErrName = "Please enter your full name.",
            ErrPhone = "Please enter a valid Iraqi mobile number (e.g. 0750 123 4567).",
            ErrEmailPw = "Enter your email and password.",
            ErrPwLen = "Password must be at least 6 characters.",
            ErrNeedLicense = "Signed in. Enter your activation key above to unlock SyncroByt (after paying $3 via FIB, wait up to 24 hours for activation).",
            Dir = FlowDirection.LeftToRight,
        },
        [Lang.Ku] = new CopyPack
        {
            WindowTitle = "هەژمار · SyncroByt",
            Welcome = "بەخێربێیتەوە",
            Subtitle = "SyncroByt پێویستی بە هەژمارێک و کلیلی چالاککردن هەیە.",
            SignInTab = "چوونەژوورەوە",
            SignUpTab = "دروستکردنی هەژمار",
            FullNameLabel = "ناوی تەواو",
            PhoneLabel = "ژمارەی مۆبایل (FIB)",
            EmailLabel = "ئیمەیڵ",
            PasswordLabel = "وشەی نهێنی",
            CodeLabel = "کلیلی چالاککردن (پێویستە)",
            PayLink = "پارەدانی ٣$ بە FIB لە syncrobyt.com",
            SubmitSignIn = "چوونەژوورەوە و چالاککردن",
            SubmitSignUp = "دروستکردنی هەژمار و چالاککردن",
            ServerLabel = "ڕاژەکار: syncrobyt.com",
            ErrName = "تکایە ناوی تەواوت بنووسە.",
            ErrPhone = "تکایە ژمارەی مۆبایلی دروست بنووسە (نموونە: 0750 123 4567).",
            ErrEmailPw = "ئیمەیڵ و وشەی نهێنی بنووسە.",
            ErrPwLen = "وشەی نهێنی دەبێت لانیکەم ٦ پیت بێت.",
            ErrNeedLicense = "چوویتە ژوورەوە. تکایە کلیلی چالاککردنەکەت لە سەرەوە بنووسە (دوای پارەدانی ٣$ بە FIB، تا ٢٤ کاتژمێر چاوەڕێی چالاککردن بکە).",
            Dir = FlowDirection.RightToLeft,
        },
        [Lang.Ar] = new CopyPack
        {
            WindowTitle = "الحساب · SyncroByt",
            Welcome = "مرحبًا بعودتك",
            Subtitle = "يتطلب SyncroByt حسابًا ومفتاح تفعيل نشطًا.",
            SignInTab = "تسجيل الدخول",
            SignUpTab = "إنشاء حساب",
            FullNameLabel = "الاسم الكامل",
            PhoneLabel = "رقم الهاتف (FIB)",
            EmailLabel = "البريد الإلكتروني",
            PasswordLabel = "كلمة المرور",
            CodeLabel = "مفتاح التفعيل (مطلوب)",
            PayLink = "ادفع 3$ عبر FIB على syncrobyt.com",
            SubmitSignIn = "تسجيل الدخول والتفعيل",
            SubmitSignUp = "إنشاء حساب والتفعيل",
            ServerLabel = "الخادم: syncrobyt.com",
            ErrName = "يرجى إدخال اسمك الكامل.",
            ErrPhone = "يرجى إدخال رقم هاتف عراقي صحيح (مثال: 0750 123 4567).",
            ErrEmailPw = "أدخل البريد الإلكتروني وكلمة المرور.",
            ErrPwLen = "يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.",
            ErrNeedLicense = "تم تسجيل الدخول. أدخل مفتاح التفعيل أعلاه لفتح SyncroByt (بعد دفع 3$ عبر FIB انتظر حتى 24 ساعة للتفعيل).",
            Dir = FlowDirection.RightToLeft,
        },
    };

    readonly Border _card = new();
    readonly TextBlock _welcomeText = new();
    readonly TextBlock _subtitleText = new();
    readonly Button _signInTab = new();
    readonly Button _signUpTab = new();
    readonly StackPanel _nameGroup = new();
    readonly TextBlock _fullNameLabel = new();
    readonly TextBox _fullName = new();
    readonly TextBlock _phoneLabel = new();
    readonly TextBox _phone = new();
    readonly TextBlock _emailLabel = new();
    readonly TextBox _email = new();
    readonly TextBlock _passwordLabel = new();
    readonly PasswordBox _password = new();
    readonly TextBlock _codeLabel = new();
    readonly TextBox _activationCode = new();
    readonly Button _payLink = new();
    readonly TextBlock _status = new();
    readonly Button _submit = new();
    readonly TextBlock _serverLabel = new();
    readonly Dictionary<Lang, Button> _langButtons = new();

    bool _isSignUpMode;
    Lang _lang = Lang.En;
    string? _signedInToken;
    string? _signedInEmail;

    public static async Task<bool> TryRestoreSessionAsync()
    {
        try
        {
            if (!File.Exists(SessionPath)) return false;
            var saved = JsonSerializer.Deserialize<SavedSession>(File.ReadAllText(SessionPath));
            if (saved == null || string.IsNullOrWhiteSpace(saved.Token) || string.IsNullOrWhiteSpace(saved.LicenseKey))
                return false;

            using var req = new HttpRequestMessage(HttpMethod.Get, MeUrl);
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", saved.Token);
            req.Headers.TryAddWithoutValidation("X-Device-Id", GetDeviceId());
            using var res = await Client.SendAsync(req);
            var body = await res.Content.ReadAsStringAsync();

            using var doc = JsonDocument.Parse(body);
            var root = doc.RootElement;
            if (!res.IsSuccessStatusCode || !TryReadActiveKey(root, out var key))
            {
                if (res.StatusCode == System.Net.HttpStatusCode.Unauthorized)
                {
                    LastSignOutReason = ReadError(root, "");
                    TryDeleteSession();
                }
                IsAccountLicensed = false;
                return false;
            }

            LastSignOutReason = null;

            SaveSession(saved.Email, saved.Token, key);
            IsAccountLicensed = true;
            return true;
        }
        catch (HttpRequestException)
        {
            return HasCachedLicensedSession();
        }
        catch (TaskCanceledException)
        {
            return HasCachedLicensedSession();
        }
        catch
        {
            return false;
        }
    }

    public static async Task<bool> IsSessionStillValidAsync()
    {
        try
        {
            if (!File.Exists(SessionPath)) return false;
            var saved = JsonSerializer.Deserialize<SavedSession>(File.ReadAllText(SessionPath));
            if (saved == null || string.IsNullOrWhiteSpace(saved.Token) || string.IsNullOrWhiteSpace(saved.LicenseKey))
                return false;

            using var req = new HttpRequestMessage(HttpMethod.Get, MeUrl);
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", saved.Token);
            req.Headers.TryAddWithoutValidation("X-Device-Id", GetDeviceId());
            using var res = await Client.SendAsync(req);
            var body = await res.Content.ReadAsStringAsync();
            if (res.StatusCode == System.Net.HttpStatusCode.Unauthorized)
            {
                string reason = "You were signed out because this activation key was activated on another device.";
                try
                {
                    using var errDoc = JsonDocument.Parse(body);
                    reason = ReadError(errDoc.RootElement, reason);
                }
                catch { }
                SaveSignOutNotice(reason);
                IsAccountLicensed = false;
                TryDeleteSession();
                return false;
            }
            if (!res.IsSuccessStatusCode) return true;

            using var doc = JsonDocument.Parse(body);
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
        catch
        {
            return true;
        }
    }

    static bool HasCachedLicensedSession()
    {
        try
        {
            if (!File.Exists(SessionPath)) return false;
            var saved = JsonSerializer.Deserialize<SavedSession>(File.ReadAllText(SessionPath));
            if (saved != null && !string.IsNullOrWhiteSpace(saved.Token) && !string.IsNullOrWhiteSpace(saved.LicenseKey))
            {
                IsAccountLicensed = true;
                return true;
            }
        }
        catch { }
        return false;
    }

    public SignInWindow()
    {
        Width = 980;
        Height = 700;
        MinWidth = 760;
        MinHeight = 640;
        WindowStartupLocation = WindowStartupLocation.CenterScreen;
        Foreground = Brushes.White;
        FontFamily = new FontFamily("Segoe UI");

        TrySetWindowIcon();
        SourceInitialized += (_, _) => ApplyDarkTitleBar();

        var rootGrid = new Grid
        {
            Background = new LinearGradientBrush
            {
                StartPoint = new Point(0, 0),
                EndPoint = new Point(1, 1),
                GradientStops = new GradientStopCollection
                {
                    new(Color.FromRgb(10, 8, 18), 0.0),
                    new(Color.FromRgb(19, 13, 36), 0.55),
                    new(Color.FromRgb(9, 12, 22), 1.0),
                },
            },
        };
        rootGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        rootGrid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(190) });

        // Ambient violet aura behind the centered glass card
        var aura = new Border
        {
            Width = 520,
            Height = 520,
            CornerRadius = new CornerRadius(260),
            HorizontalAlignment = HorizontalAlignment.Center,
            VerticalAlignment = VerticalAlignment.Center,
            IsHitTestVisible = false,
            Background = new RadialGradientBrush
            {
                GradientStops = new GradientStopCollection
                {
                    new(Color.FromArgb(88, 139, 92, 246), 0.0),
                    new(Color.FromArgb(26, 168, 85, 247), 0.55),
                    new(Color.FromArgb(0, 0, 0, 0), 1.0),
                },
            },
        };
        Grid.SetColumn(aura, 0);
        rootGrid.Children.Add(aura);

        // Right-hand subtle brand rail matching the reference layout
        var sideRail = new Border
        {
            Background = new SolidColorBrush(Color.FromArgb(140, 12, 12, 20)),
            BorderBrush = new SolidColorBrush(Color.FromArgb(20, 255, 255, 255)),
            BorderThickness = new Thickness(1, 0, 0, 0),
            Padding = new Thickness(20, 22, 20, 22),
        };
        Grid.SetColumn(sideRail, 1);

        var sideStack = new StackPanel();
        var topBrand = BuildBrandRow(iconSize: 22, fontSize: 16);
        topBrand.HorizontalAlignment = HorizontalAlignment.Center;
        topBrand.Margin = new Thickness(0, 0, 0, 18);
        sideStack.Children.Add(topBrand);

        var langBar = new StackPanel
        {
            Orientation = Orientation.Horizontal,
            HorizontalAlignment = HorizontalAlignment.Center,
        };
        langBar.Children.Add(MakeLangButton(Lang.En, "EN"));
        langBar.Children.Add(MakeLangButton(Lang.Ku, "کوردی"));
        langBar.Children.Add(MakeLangButton(Lang.Ar, "عربي"));
        sideStack.Children.Add(langBar);

        sideRail.Child = sideStack;
        rootGrid.Children.Add(sideRail);

        // Centered translucent dark glass auth card
        _card.Width = 420;
        _card.HorizontalAlignment = HorizontalAlignment.Center;
        _card.VerticalAlignment = VerticalAlignment.Center;
        _card.CornerRadius = new CornerRadius(20);
        _card.Padding = new Thickness(28, 26, 28, 24);
        _card.BorderThickness = new Thickness(1);
        _card.BorderBrush = new SolidColorBrush(Color.FromArgb(36, 255, 255, 255));
        _card.Background = new LinearGradientBrush
        {
            StartPoint = new Point(0, 0),
            EndPoint = new Point(0.8, 1),
            GradientStops = new GradientStopCollection
            {
                new(Color.FromArgb(228, 22, 20, 34), 0.0),
                new(Color.FromArgb(238, 15, 14, 24), 1.0),
            },
        };
        _card.Effect = new DropShadowEffect
        {
            Color = Colors.Black,
            BlurRadius = 42,
            ShadowDepth = 12,
            Opacity = 0.65,
        };
        Grid.SetColumn(_card, 0);

        var cardStack = new StackPanel();

        var cardBrand = BuildBrandRow(iconSize: 24, fontSize: 18);
        cardBrand.HorizontalAlignment = HorizontalAlignment.Center;
        cardBrand.Margin = new Thickness(0, 0, 0, 14);
        cardStack.Children.Add(cardBrand);

        _welcomeText.FontSize = 20;
        _welcomeText.FontWeight = FontWeights.Bold;
        _welcomeText.Foreground = Brushes.White;
        _welcomeText.HorizontalAlignment = HorizontalAlignment.Center;
        _welcomeText.Margin = new Thickness(0, 0, 0, 6);
        cardStack.Children.Add(_welcomeText);

        _subtitleText.FontSize = 12;
        _subtitleText.Foreground = new SolidColorBrush(Color.FromRgb(176, 174, 196));
        _subtitleText.TextWrapping = TextWrapping.Wrap;
        _subtitleText.TextAlignment = TextAlignment.Center;
        _subtitleText.Margin = new Thickness(0, 0, 0, 16);
        cardStack.Children.Add(_subtitleText);

        // Segmented pill switcher (Sign in | Create account)
        var tabPill = new Border
        {
            CornerRadius = new CornerRadius(11),
            Padding = new Thickness(4),
            Background = new SolidColorBrush(Color.FromArgb(140, 8, 8, 14)),
            BorderBrush = new SolidColorBrush(Color.FromArgb(24, 255, 255, 255)),
            BorderThickness = new Thickness(1),
            Margin = new Thickness(0, 0, 0, 14),
        };
        var tabsGrid = new Grid();
        tabsGrid.ColumnDefinitions.Add(new ColumnDefinition());
        tabsGrid.ColumnDefinitions.Add(new ColumnDefinition());

        StylePillTab(_signInTab);
        StylePillTab(_signUpTab);
        _signInTab.Click += (_, _) => SetMode(signUp: false);
        _signUpTab.Click += (_, _) => SetMode(signUp: true);
        Grid.SetColumn(_signInTab, 0);
        Grid.SetColumn(_signUpTab, 1);
        tabsGrid.Children.Add(_signInTab);
        tabsGrid.Children.Add(_signUpTab);
        tabPill.Child = tabsGrid;
        cardStack.Children.Add(tabPill);

        // Full name & phone (only shown in Sign Up mode)
        _fullNameLabel.FontSize = 11.5;
        _fullNameLabel.Foreground = new SolidColorBrush(Color.FromRgb(186, 184, 204));
        _fullNameLabel.Margin = new Thickness(2, 0, 2, 5);
        _nameGroup.Children.Add(_fullNameLabel);
        StyleInputBox(_fullName);
        _nameGroup.Children.Add(_fullName);

        _phoneLabel.FontSize = 11.5;
        _phoneLabel.Foreground = new SolidColorBrush(Color.FromRgb(186, 184, 204));
        _phoneLabel.Margin = new Thickness(2, 0, 2, 5);
        _nameGroup.Children.Add(_phoneLabel);
        StyleInputBox(_phone);
        _nameGroup.Children.Add(_phone);
        cardStack.Children.Add(_nameGroup);

        // Email
        _emailLabel.FontSize = 11.5;
        _emailLabel.Foreground = new SolidColorBrush(Color.FromRgb(186, 184, 204));
        _emailLabel.Margin = new Thickness(2, 0, 2, 5);
        cardStack.Children.Add(_emailLabel);
        StyleInputBox(_email);
        cardStack.Children.Add(_email);

        // Password
        _passwordLabel.FontSize = 11.5;
        _passwordLabel.Foreground = new SolidColorBrush(Color.FromRgb(186, 184, 204));
        _passwordLabel.Margin = new Thickness(2, 0, 2, 5);
        cardStack.Children.Add(_passwordLabel);
        StylePasswordBox(_password);
        cardStack.Children.Add(_password);

        // Optional Activation Code
        _codeLabel.FontSize = 11.5;
        _codeLabel.Foreground = new SolidColorBrush(Color.FromRgb(186, 184, 204));
        _codeLabel.Margin = new Thickness(2, 0, 2, 5);
        cardStack.Children.Add(_codeLabel);
        StyleInputBox(_activationCode);
        _activationCode.FontFamily = new FontFamily("Consolas");
        cardStack.Children.Add(_activationCode);

        // Status / Error
        _status.Foreground = new SolidColorBrush(Color.FromRgb(255, 138, 150));
        _status.FontSize = 11.5;
        _status.TextWrapping = TextWrapping.Wrap;
        _status.Margin = new Thickness(2, 0, 2, 10);
        _status.Visibility = Visibility.Collapsed;
        cardStack.Children.Add(_status);

        // Primary violet gradient button
        _submit.IsDefault = true;
        _submit.Height = 40;
        _submit.FontSize = 13.5;
        _submit.FontWeight = FontWeights.SemiBold;
        _submit.Foreground = Brushes.White;
        _submit.BorderThickness = new Thickness(0);
        _submit.Cursor = Cursors.Hand;
        _submit.Margin = new Thickness(0, 2, 0, 10);
        _submit.Background = new LinearGradientBrush
        {
            StartPoint = new Point(0, 0.5),
            EndPoint = new Point(1, 0.5),
            GradientStops = new GradientStopCollection
            {
                new(Color.FromRgb(124, 58, 237), 0.0),
                new(Color.FromRgb(168, 85, 247), 1.0),
            },
        };
        _submit.Template = CreateRoundedButtonTemplate(10);
        _submit.Click += async (_, _) => await SubmitAsync();
        cardStack.Children.Add(_submit);

        // Secondary link to pay $3 via FIB on syncrobyt.com
        _payLink.HorizontalAlignment = HorizontalAlignment.Center;
        _payLink.Padding = new Thickness(6, 2, 6, 2);
        _payLink.BorderThickness = new Thickness(0);
        _payLink.Background = Brushes.Transparent;
        _payLink.Foreground = new SolidColorBrush(Color.FromRgb(196, 165, 255));
        _payLink.FontSize = 11.5;
        _payLink.Cursor = Cursors.Hand;
        _payLink.Margin = new Thickness(0, 0, 0, 8);
        _payLink.Click += (_, _) => OpenWebsite(_isSignUpMode ? SignUpTabUrl : CheckoutTabUrl);
        cardStack.Children.Add(_payLink);

        _serverLabel.FontSize = 11;
        _serverLabel.Foreground = new SolidColorBrush(Color.FromRgb(136, 134, 158));
        _serverLabel.HorizontalAlignment = HorizontalAlignment.Center;
        cardStack.Children.Add(_serverLabel);

        _card.Child = cardStack;
        rootGrid.Children.Add(_card);
        Content = rootGrid;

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
        Loaded += (_, _) => _email.Focus();
    }

    static StackPanel BuildBrandRow(double iconSize, double fontSize)
    {
        var row = new StackPanel
        {
            Orientation = Orientation.Horizontal,
            VerticalAlignment = VerticalAlignment.Center,
        };

        try
        {
            var img = new Image
            {
                Width = iconSize,
                Height = iconSize,
                Margin = new Thickness(0, 0, 8, 0),
                Source = new BitmapImage(new Uri("pack://application:,,,/Assets/mark-white.png")),
            };
            row.Children.Add(img);
        }
        catch { }

        var name = new TextBlock
        {
            FontSize = fontSize,
            FontWeight = FontWeights.Bold,
            VerticalAlignment = VerticalAlignment.Center,
        };
        name.Inlines.Add(new System.Windows.Documents.Run("Syncro") { Foreground = Brushes.White });
        name.Inlines.Add(new System.Windows.Documents.Run("Byt")
        {
            Foreground = new SolidColorBrush(Color.FromRgb(192, 132, 252)),
        });
        row.Children.Add(name);
        return row;
    }

    Button MakeLangButton(Lang lang, string label)
    {
        var btn = new Button
        {
            Content = label,
            FontSize = 10.5,
            FontWeight = FontWeights.SemiBold,
            Padding = new Thickness(8, 4, 8, 4),
            Margin = new Thickness(2, 0, 2, 0),
            BorderThickness = new Thickness(0),
            Foreground = Brushes.White,
            Cursor = Cursors.Hand,
            Template = CreateRoundedButtonTemplate(8),
        };
        btn.Click += (_, _) => ApplyLanguage(lang);
        _langButtons[lang] = btn;
        return btn;
    }

    void ApplyLanguage(Lang lang)
    {
        _lang = lang;
        var c = Copy[lang];
        Title = c.WindowTitle;
        _card.FlowDirection = c.Dir;
        _welcomeText.Text = c.Welcome;
        _subtitleText.Text = c.Subtitle;
        _signInTab.Content = c.SignInTab;
        _signUpTab.Content = c.SignUpTab;
        _fullNameLabel.Text = c.FullNameLabel;
        _phoneLabel.Text = c.PhoneLabel;
        _emailLabel.Text = c.EmailLabel;
        _passwordLabel.Text = c.PasswordLabel;
        _codeLabel.Text = c.CodeLabel;
        _payLink.Content = c.PayLink;
        _serverLabel.Text = c.ServerLabel;
        _submit.Content = _isSignUpMode ? c.SubmitSignUp : c.SubmitSignIn;

        foreach (var kv in _langButtons)
        {
            kv.Value.Background = kv.Key == lang
                ? new SolidColorBrush(Color.FromRgb(124, 58, 237))
                : new SolidColorBrush(Color.FromArgb(40, 255, 255, 255));
        }
    }

    void SetMode(bool signUp)
    {
        _isSignUpMode = signUp;
        _nameGroup.Visibility = signUp ? Visibility.Visible : Visibility.Collapsed;
        var c = Copy[_lang];
        _submit.Content = signUp ? c.SubmitSignUp : c.SubmitSignIn;
        SetStatus("", isError: true);

        var activeBg = new SolidColorBrush(Color.FromArgb(215, 91, 45, 168));
        var inactiveBg = Brushes.Transparent;
        _signInTab.Background = signUp ? inactiveBg : activeBg;
        _signInTab.Foreground = signUp ? new SolidColorBrush(Color.FromRgb(176, 174, 196)) : Brushes.White;
        _signUpTab.Background = signUp ? activeBg : inactiveBg;
        _signUpTab.Foreground = signUp ? Brushes.White : new SolidColorBrush(Color.FromRgb(176, 174, 196));
    }

    void SetStatus(string text, bool isError)
    {
        _status.Text = text;
        _status.Foreground = isError
            ? new SolidColorBrush(Color.FromRgb(255, 138, 150))
            : new SolidColorBrush(Color.FromRgb(216, 180, 254));
        _status.Visibility = string.IsNullOrWhiteSpace(text) ? Visibility.Collapsed : Visibility.Visible;
    }

    static void StylePillTab(Button btn)
    {
        btn.Height = 32;
        btn.FontSize = 12;
        btn.FontWeight = FontWeights.SemiBold;
        btn.BorderThickness = new Thickness(0);
        btn.Cursor = Cursors.Hand;
        btn.Template = CreateRoundedButtonTemplate(8);
    }

    static void StyleInputBox(TextBox box)
    {
        box.Height = 36;
        box.Padding = new Thickness(10, 7, 10, 7);
        box.Margin = new Thickness(0, 0, 0, 12);
        box.Foreground = Brushes.White;
        box.CaretBrush = Brushes.White;
        box.Background = new SolidColorBrush(Color.FromArgb(145, 34, 32, 48));
        box.BorderBrush = new SolidColorBrush(Color.FromArgb(32, 255, 255, 255));
        box.BorderThickness = new Thickness(1);
        box.VerticalContentAlignment = VerticalAlignment.Center;
    }

    static void StylePasswordBox(PasswordBox box)
    {
        box.Height = 36;
        box.Padding = new Thickness(10, 7, 10, 7);
        box.Margin = new Thickness(0, 0, 0, 12);
        box.Foreground = Brushes.White;
        box.CaretBrush = Brushes.White;
        box.Background = new SolidColorBrush(Color.FromArgb(145, 34, 32, 48));
        box.BorderBrush = new SolidColorBrush(Color.FromArgb(32, 255, 255, 255));
        box.BorderThickness = new Thickness(1);
        box.VerticalContentAlignment = VerticalAlignment.Center;
    }

    static ControlTemplate CreateRoundedButtonTemplate(double radius)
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

    void TrySetWindowIcon()
    {
        try
        {
            Icon = BitmapFrame.Create(new Uri("pack://application:,,,/Assets/syncrobyt.ico"));
        }
        catch { }
    }

    void ApplyDarkTitleBar()
    {
        try
        {
            var hwnd = new WindowInteropHelper(this).Handle;
            int dark = 1;
            _ = DwmSetWindowAttribute(hwnd, 20, ref dark, sizeof(int));
        }
        catch { }
    }

    [DllImport("dwmapi.dll")]
    static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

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

    async Task SubmitAsync()
    {
        var c = Copy[_lang];
        var fullName = _fullName.Text.Trim();
        var phone = _phone.Text.Trim();
        var email = _email.Text.Trim();
        var password = _password.Password;
        var activationKey = _activationCode.Text.Trim().ToUpperInvariant();

        // If already signed in during this dialog session and just submitting the activation key:
        bool reuseSignedInToken =
            !_isSignUpMode &&
            !string.IsNullOrWhiteSpace(_signedInToken) &&
            string.Equals(_signedInEmail, email, StringComparison.OrdinalIgnoreCase) &&
            password.Length == 0;

        if (!reuseSignedInToken)
        {
            if (_isSignUpMode && fullName.Length < 2)
            {
                SetStatus(c.ErrName, isError: true);
                _fullName.Focus();
                return;
            }
            if (_isSignUpMode && phone.Length < 10)
            {
                SetStatus(c.ErrPhone, isError: true);
                _phone.Focus();
                return;
            }
            if (email.Length == 0 || password.Length == 0)
            {
                SetStatus(c.ErrEmailPw, isError: true);
                return;
            }
            if (_isSignUpMode && password.Length < 6)
            {
                SetStatus(c.ErrPwLen, isError: true);
                _password.Focus();
                return;
            }
        }

        SetStatus("", isError: true);
        _submit.IsEnabled = false;
        try
        {
            string token = _signedInToken ?? "";
            bool accountHasServerLicense = false;

            if (!reuseSignedInToken)
            {
                var payload = _isSignUpMode
                    ? JsonSerializer.Serialize(new { fullName, email, phone, password })
                    : JsonSerializer.Serialize(new { email, password });

                using var content = new StringContent(payload, Encoding.UTF8, "application/json");
                using var response = await Client.PostAsync(_isSignUpMode ? RegisterUrl : LoginUrl, content);
                var responseBody = await response.Content.ReadAsStringAsync();

                using var document = JsonDocument.Parse(responseBody);
                var root = document.RootElement;
                var succeeded =
                    root.ValueKind == JsonValueKind.Object &&
                    root.TryGetProperty("ok", out var ok) &&
                    ok.ValueKind == JsonValueKind.True;

                if (!response.IsSuccessStatusCode || !succeeded)
                {
                    SetStatus(ReadError(root, "Authentication failed. Check your details and try again."), isError: true);
                    return;
                }

                token =
                    root.TryGetProperty("token", out var tokenProp) &&
                    tokenProp.ValueKind == JsonValueKind.String
                        ? tokenProp.GetString() ?? ""
                        : "";
                accountHasServerLicense = TryReadActiveKey(root, out _);
                _signedInToken = token;
                _signedInEmail = email;
            }

            if (string.IsNullOrWhiteSpace(activationKey))
            {
                SetMode(signUp: false);
                _email.Text = email;
                _password.Clear();
                SetStatus(c.ErrNeedLicense, isError: false);
                _activationCode.Focus();
                if (!accountHasServerLicense)
                {
                    OpenWebsite(CheckoutTabUrl);
                }
                return;
            }

            var activated = await ActivateKeyAsync(token, activationKey);
            if (!activated.ok)
            {
                SetMode(signUp: false);
                _email.Text = email;
                SetStatus(activated.error, isError: true);
                _activationCode.Focus();
                return;
            }

            SaveSession(email, activated.token, activated.activationKey);
            IsAccountLicensed = true;
            _password.Clear();
            DialogResult = true;
        }
        catch (HttpRequestException)
        {
            SetStatus("Could not connect to SyncroByt. Check your internet connection and try again.", isError: true);
        }
        catch (TaskCanceledException)
        {
            SetStatus("Request timed out. Please try again.", isError: true);
        }
        catch (JsonException)
        {
            SetStatus("The authentication service returned an invalid response. Please try again later.", isError: true);
        }
        finally
        {
            _submit.IsEnabled = true;
        }
    }

    internal static async Task<(bool ok, string token, string activationKey, bool kickedPrevious, string error)> ActivateKeyAsync(
        string authToken,
        string activationKey)
    {
        var payload = JsonSerializer.Serialize(new
        {
            activationKey = activationKey.Trim().ToUpperInvariant(),
            deviceId = GetDeviceId(),
            deviceName = GetDeviceName(),
        });
        using var req = new HttpRequestMessage(HttpMethod.Post, ActivateUrl)
        {
            Content = new StringContent(payload, Encoding.UTF8, "application/json"),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", authToken);
        req.Headers.TryAddWithoutValidation("X-Device-Id", GetDeviceId());
        req.Headers.TryAddWithoutValidation("X-Device-Name", GetDeviceName());

        using var res = await Client.SendAsync(req);
        var body = await res.Content.ReadAsStringAsync();
        using var doc = JsonDocument.Parse(body);
        var root = doc.RootElement;

        var ok = root.ValueKind == JsonValueKind.Object &&
                 root.TryGetProperty("ok", out var okProp) &&
                 okProp.ValueKind == JsonValueKind.True;
        var nextToken =
            root.TryGetProperty("token", out var tokenProp) &&
            tokenProp.ValueKind == JsonValueKind.String
                ? tokenProp.GetString() ?? ""
                : "";
        var key =
            root.TryGetProperty("activationKey", out var keyProp) &&
            keyProp.ValueKind == JsonValueKind.String
                ? keyProp.GetString() ?? ""
                : "";
        var kickedPrevious =
            root.TryGetProperty("kickedPreviousDevice", out var kickedProp) &&
            kickedProp.ValueKind == JsonValueKind.True;

        if (!res.IsSuccessStatusCode || !ok || string.IsNullOrWhiteSpace(nextToken) || string.IsNullOrWhiteSpace(key))
        {
            return (false, "", "", false, ReadError(root, "Invalid activation key. Please check your key and try again."));
        }
        return (true, nextToken, key, kickedPrevious, "");
    }

    static string ReadError(JsonElement root, string fallback)
    {
        return root.ValueKind == JsonValueKind.Object &&
               root.TryGetProperty("error", out var error) &&
               error.ValueKind == JsonValueKind.String
            ? error.GetString() ?? fallback
            : fallback;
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

    internal static (string email, string token, string licenseKey) ReadSavedSession()
    {
        try
        {
            if (!File.Exists(SessionPath)) return ("", "", "");
            var saved = JsonSerializer.Deserialize<SavedSession>(File.ReadAllText(SessionPath));
            return saved == null ? ("", "", "") : (saved.Email ?? "", saved.Token ?? "", saved.LicenseKey ?? "");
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
            var dir = Path.GetDirectoryName(SessionPath)!;
            Directory.CreateDirectory(dir);
            var json = JsonSerializer.Serialize(new SavedSession
            {
                Email = email,
                Token = token,
                LicenseKey = licenseKey,
                VerifiedAtUtc = DateTime.UtcNow.ToString("o"),
            });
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
    readonly TextBlock _emailVal = new();
    readonly TextBlock _keyVal = new();
    readonly TextBox _newKeyBox = new();
    readonly TextBlock _status = new();
    readonly Button _applyBtn = new();

    public ActivationSettingsWindow(Action onSignOut)
    {
        Title = "Activation & Account · SyncroByt";
        Width = 460;
        Height = 420;
        ResizeMode = ResizeMode.NoResize;
        WindowStartupLocation = WindowStartupLocation.CenterScreen;
        Foreground = Brushes.White;
        FontFamily = new FontFamily("Segoe UI");
        Background = new SolidColorBrush(Color.FromRgb(14, 13, 22));

        var session = SignInWindow.ReadSavedSession();

        var root = new StackPanel { Margin = new Thickness(24) };
        root.Children.Add(new TextBlock
        {
            Text = "Activation & Account",
            FontSize = 18,
            FontWeight = FontWeights.Bold,
            Foreground = Brushes.White,
            Margin = new Thickness(0, 0, 0, 4),
        });
        root.Children.Add(new TextBlock
        {
            Text = "Only one device can use an activation key at a time. Applying a key here kicks out any other device using it.",
            FontSize = 11.5,
            Foreground = new SolidColorBrush(Color.FromRgb(176, 174, 196)),
            TextWrapping = TextWrapping.Wrap,
            Margin = new Thickness(0, 0, 0, 14),
        });

        var infoBorder = new Border
        {
            CornerRadius = new CornerRadius(12),
            Padding = new Thickness(14, 10, 14, 10),
            Background = new SolidColorBrush(Color.FromArgb(145, 28, 26, 42)),
            BorderBrush = new SolidColorBrush(Color.FromArgb(30, 255, 255, 255)),
            BorderThickness = new Thickness(1),
            Margin = new Thickness(0, 0, 0, 14),
        };
        var infoStack = new StackPanel();
        _emailVal.Text = $"Signed in: {(string.IsNullOrWhiteSpace(session.email) ? "—" : session.email)}";
        _emailVal.FontSize = 12;
        _emailVal.Foreground = Brushes.White;
        _emailVal.Margin = new Thickness(0, 0, 0, 4);
        infoStack.Children.Add(_emailVal);

        infoStack.Children.Add(new TextBlock
        {
            Text = $"This device: {Environment.MachineName}",
            FontSize = 11.5,
            Foreground = new SolidColorBrush(Color.FromRgb(176, 174, 196)),
            Margin = new Thickness(0, 0, 0, 4),
        });

        _keyVal.Text = $"Active key: {(string.IsNullOrWhiteSpace(session.licenseKey) ? "Not applied" : session.licenseKey)}";
        _keyVal.FontSize = 12;
        _keyVal.FontFamily = new FontFamily("Consolas");
        _keyVal.Foreground = new SolidColorBrush(Color.FromRgb(216, 180, 254));
        infoStack.Children.Add(_keyVal);
        infoBorder.Child = infoStack;
        root.Children.Add(infoBorder);

        root.Children.Add(new TextBlock
        {
            Text = "Apply / switch activation key",
            FontSize = 11.5,
            Foreground = new SolidColorBrush(Color.FromRgb(186, 184, 204)),
            Margin = new Thickness(2, 0, 2, 5),
        });

        _newKeyBox.Height = 36;
        _newKeyBox.Padding = new Thickness(10, 7, 10, 7);
        _newKeyBox.Margin = new Thickness(0, 0, 0, 10);
        _newKeyBox.FontFamily = new FontFamily("Consolas");
        _newKeyBox.Foreground = Brushes.White;
        _newKeyBox.CaretBrush = Brushes.White;
        _newKeyBox.Background = new SolidColorBrush(Color.FromArgb(145, 34, 32, 48));
        _newKeyBox.BorderBrush = new SolidColorBrush(Color.FromArgb(32, 255, 255, 255));
        _newKeyBox.BorderThickness = new Thickness(1);
        _newKeyBox.VerticalContentAlignment = VerticalAlignment.Center;
        _newKeyBox.Text = session.licenseKey;
        root.Children.Add(_newKeyBox);

        _status.FontSize = 11.5;
        _status.TextWrapping = TextWrapping.Wrap;
        _status.Margin = new Thickness(2, 0, 2, 10);
        _status.Visibility = Visibility.Collapsed;
        root.Children.Add(_status);

        _applyBtn.Content = "Apply Activation Key";
        _applyBtn.Height = 38;
        _applyBtn.FontSize = 13;
        _applyBtn.FontWeight = FontWeights.SemiBold;
        _applyBtn.Foreground = Brushes.White;
        _applyBtn.Background = new SolidColorBrush(Color.FromRgb(139, 92, 246));
        _applyBtn.BorderThickness = new Thickness(0);
        _applyBtn.Cursor = Cursors.Hand;
        _applyBtn.Margin = new Thickness(0, 0, 0, 10);
        _applyBtn.Click += async (_, _) => await ApplyKeyAsync();
        root.Children.Add(_applyBtn);

        var signOutBtn = new Button
        {
            Content = "Sign out this device",
            Height = 34,
            FontSize = 12,
            FontWeight = FontWeights.SemiBold,
            Foreground = new SolidColorBrush(Color.FromRgb(255, 160, 170)),
            Background = new SolidColorBrush(Color.FromArgb(40, 244, 63, 94)),
            BorderBrush = new SolidColorBrush(Color.FromArgb(80, 244, 63, 94)),
            BorderThickness = new Thickness(1),
            Cursor = Cursors.Hand,
        };
        signOutBtn.Click += (_, _) =>
        {
            Close();
            onSignOut();
        };
        root.Children.Add(signOutBtn);

        Content = root;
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
            ShowStatus(
                res.kickedPrevious
                    ? "Activation key applied. The previous device using this key has been signed out."
                    : "Activation key applied on this device.",
                isError: false);
        }
        catch (HttpRequestException)
        {
            ShowStatus("Could not reach syncrobyt.com. Check your internet connection.", isError: true);
        }
        catch (TaskCanceledException)
        {
            ShowStatus("Request timed out. Try again.", isError: true);
        }
        finally
        {
            _applyBtn.IsEnabled = true;
        }
    }

    void ShowStatus(string text, bool isError)
    {
        _status.Text = text;
        _status.Foreground = isError
            ? new SolidColorBrush(Color.FromRgb(255, 138, 150))
            : new SolidColorBrush(Color.FromRgb(167, 243, 208));
        _status.Visibility = string.IsNullOrWhiteSpace(text) ? Visibility.Collapsed : Visibility.Visible;
    }
}
