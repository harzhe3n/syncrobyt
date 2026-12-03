using System;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace SyncroByt;

sealed class SignInWindow : Window
{
    const string BaseUrl = "https://syncrobyt.com";
    const string LoginUrl = BaseUrl + "/api/auth/login";
    const string RegisterUrl = BaseUrl + "/api/auth/register";
    const string RedeemUrl = BaseUrl + "/api/license/redeem";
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

    public static void SignOut()
    {
        IsAccountLicensed = false;
        TryDeleteSession();
    }

    readonly Button _signInTab = new();
    readonly Button _signUpTab = new();
    readonly StackPanel _nameGroup = new();
    readonly TextBox _fullName = new();
    readonly TextBox _email = new();
    readonly PasswordBox _password = new();
    readonly TextBox _activationCode = new();
    readonly TextBlock _status = new();
    readonly Button _submit = new();

    bool _isSignUpMode;
    bool _tabOpenedThisWindow;

    sealed class SavedSession
    {
        public string Email { get; set; } = "";
        public string Token { get; set; } = "";
        public string LicenseKey { get; set; } = "";
        public string VerifiedAtUtc { get; set; } = "";
    }

    public static async Task<bool> TryRestoreSessionAsync()
    {
        try
        {
            if (!File.Exists(SessionPath)) return false;
            var saved = JsonSerializer.Deserialize<SavedSession>(File.ReadAllText(SessionPath));
            if (saved == null || string.IsNullOrWhiteSpace(saved.Token)) return false;

            using var req = new HttpRequestMessage(HttpMethod.Get, MeUrl);
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", saved.Token);
            using var res = await Client.SendAsync(req);
            var body = await res.Content.ReadAsStringAsync();

            using var doc = JsonDocument.Parse(body);
            var root = doc.RootElement;
            if (!res.IsSuccessStatusCode || !TryReadActiveLicenseKey(root, out var key))
            {
                if (res.StatusCode == System.Net.HttpStatusCode.Unauthorized)
                {
                    TryDeleteSession();
                }
                IsAccountLicensed = false;
                return false;
            }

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

    public SignInWindow(bool openWebsiteTabOnShow = true)
    {
        Title = "SyncroByt — Account Sign In";
        Width = 450;
        Height = 560;
        ResizeMode = ResizeMode.NoResize;
        WindowStartupLocation = WindowStartupLocation.CenterScreen;
        Background = new SolidColorBrush(Color.FromRgb(17, 17, 24));
        Foreground = Brushes.White;

        var panel = new StackPanel { Margin = new Thickness(28) };
        panel.Children.Add(new TextBlock
        {
            Text = "Welcome to SyncroByt",
            FontSize = 23,
            FontWeight = FontWeights.SemiBold,
            Foreground = Brushes.White,
            Margin = new Thickness(0, 0, 0, 6),
        });
        panel.Children.Add(new TextBlock
        {
            Text = "Sign in or create an account inside the app, then pay $3 via FIB or enter an activation code.",
            FontSize = 13,
            Foreground = new SolidColorBrush(Color.FromRgb(190, 190, 205)),
            TextWrapping = TextWrapping.Wrap,
            Margin = new Thickness(0, 0, 0, 16),
        });

        var tabsGrid = new Grid { Margin = new Thickness(0, 0, 0, 16) };
        tabsGrid.ColumnDefinitions.Add(new ColumnDefinition());
        tabsGrid.ColumnDefinitions.Add(new ColumnDefinition());

        _signInTab.Content = "Sign in";
        _signInTab.Height = 34;
        _signInTab.Margin = new Thickness(0, 0, 4, 0);
        _signInTab.BorderThickness = new Thickness(0);
        _signInTab.Cursor = System.Windows.Input.Cursors.Hand;
        _signInTab.Click += (_, _) => SetMode(signUp: false);

        _signUpTab.Content = "Sign up";
        _signUpTab.Height = 34;
        _signUpTab.Margin = new Thickness(4, 0, 0, 0);
        _signUpTab.BorderThickness = new Thickness(0);
        _signUpTab.Cursor = System.Windows.Input.Cursors.Hand;
        _signUpTab.Click += (_, _) => SetMode(signUp: true);

        Grid.SetColumn(_signInTab, 0);
        Grid.SetColumn(_signUpTab, 1);
        tabsGrid.Children.Add(_signInTab);
        tabsGrid.Children.Add(_signUpTab);
        panel.Children.Add(tabsGrid);

        _nameGroup.Children.Add(new TextBlock { Text = "Full name", Margin = new Thickness(0, 0, 0, 6) });
        _fullName.Height = 36;
        _fullName.Padding = new Thickness(9, 7, 9, 7);
        _fullName.Margin = new Thickness(0, 0, 0, 12);
        _nameGroup.Children.Add(_fullName);
        panel.Children.Add(_nameGroup);

        panel.Children.Add(new TextBlock { Text = "Email", Margin = new Thickness(0, 0, 0, 6) });
        _email.Height = 36;
        _email.Padding = new Thickness(9, 7, 9, 7);
        _email.Margin = new Thickness(0, 0, 0, 12);
        panel.Children.Add(_email);

        panel.Children.Add(new TextBlock { Text = "Password", Margin = new Thickness(0, 0, 0, 6) });
        _password.Height = 36;
        _password.Padding = new Thickness(9, 7, 9, 7);
        _password.Margin = new Thickness(0, 0, 0, 12);
        panel.Children.Add(_password);

        panel.Children.Add(new TextBlock
        {
            Text = "Activation code (optional — if you received a code)",
            Margin = new Thickness(0, 0, 0, 6),
        });
        _activationCode.Height = 36;
        _activationCode.Padding = new Thickness(9, 7, 9, 7);
        _activationCode.Margin = new Thickness(0, 0, 0, 12);
        panel.Children.Add(_activationCode);

        var payLink = new Button
        {
            Content = "Open website to pay $3 via FIB",
            HorizontalAlignment = HorizontalAlignment.Left,
            Margin = new Thickness(0, 0, 0, 8),
            Padding = new Thickness(0),
            BorderThickness = new Thickness(0),
            Background = Brushes.Transparent,
            Foreground = new SolidColorBrush(Color.FromRgb(190, 160, 255)),
            Cursor = System.Windows.Input.Cursors.Hand,
        };
        payLink.Click += (_, _) => OpenWebsite(_isSignUpMode ? SignUpTabUrl : CheckoutTabUrl);
        panel.Children.Add(payLink);

        _status.Foreground = new SolidColorBrush(Color.FromRgb(255, 138, 150));
        _status.TextWrapping = TextWrapping.Wrap;
        _status.MinHeight = 36;
        _status.Margin = new Thickness(0, 0, 0, 10);
        panel.Children.Add(_status);

        var buttons = new StackPanel
        {
            Orientation = Orientation.Horizontal,
            HorizontalAlignment = HorizontalAlignment.Right,
        };
        var cancel = new Button
        {
            Content = "Cancel",
            IsCancel = true,
            MinWidth = 90,
            Height = 36,
            Margin = new Thickness(0, 0, 8, 0),
            Padding = new Thickness(12, 4, 12, 4),
        };
        _submit.IsDefault = true;
        _submit.MinWidth = 130;
        _submit.Height = 36;
        _submit.Padding = new Thickness(14, 4, 14, 4);
        _submit.Background = new SolidColorBrush(Color.FromRgb(124, 58, 237));
        _submit.Foreground = Brushes.White;
        _submit.Click += async (_, _) => await SubmitAsync();
        buttons.Children.Add(cancel);
        buttons.Children.Add(_submit);
        panel.Children.Add(buttons);

        Content = panel;
        SetMode(signUp: false);
        Loaded += (_, _) =>
        {
            if (openWebsiteTabOnShow && !_tabOpenedThisWindow)
            {
                _tabOpenedThisWindow = true;
                OpenWebsite(CheckoutTabUrl);
            }
            _email.Focus();
        };
    }

    void SetMode(bool signUp)
    {
        _isSignUpMode = signUp;
        _nameGroup.Visibility = signUp ? Visibility.Visible : Visibility.Collapsed;
        _submit.Content = signUp ? "Create account" : "Sign in";
        _status.Text = string.Empty;

        var activeBg = new SolidColorBrush(Color.FromRgb(124, 58, 237));
        var inactiveBg = new SolidColorBrush(Color.FromRgb(32, 32, 44));
        _signInTab.Background = signUp ? inactiveBg : activeBg;
        _signInTab.Foreground = Brushes.White;
        _signUpTab.Background = signUp ? activeBg : inactiveBg;
        _signUpTab.Foreground = Brushes.White;
    }

    void OpenWebsite(string url)
    {
        try
        {
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        }
        catch (Win32Exception)
        {
            _status.Text = $"Could not open a browser. Visit {url} in your browser.";
        }
        catch (InvalidOperationException)
        {
            _status.Text = $"Could not open a browser. Visit {url} in your browser.";
        }
    }

    async Task SubmitAsync()
    {
        var fullName = _fullName.Text.Trim();
        var email = _email.Text.Trim();
        var password = _password.Password;
        var activationCode = _activationCode.Text.Trim().ToUpperInvariant();

        if (_isSignUpMode && fullName.Length < 2)
        {
            _status.Text = "Enter your full name.";
            _fullName.Focus();
            return;
        }
        if (email.Length == 0 || password.Length == 0)
        {
            _status.Text = "Enter your email and password.";
            return;
        }
        if (_isSignUpMode && password.Length < 6)
        {
            _status.Text = "Password must be at least 6 characters.";
            _password.Focus();
            return;
        }

        _status.Foreground = new SolidColorBrush(Color.FromRgb(255, 138, 150));
        _status.Text = string.Empty;
        _submit.IsEnabled = false;
        try
        {
            var payload = _isSignUpMode
                ? JsonSerializer.Serialize(new { fullName, email, password })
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
                _status.Text = ReadError(root, "Authentication failed. Check your details and try again.");
                return;
            }

            var token =
                root.TryGetProperty("token", out var tokenProp) &&
                tokenProp.ValueKind == JsonValueKind.String
                    ? tokenProp.GetString() ?? ""
                    : "";

            if (!TryReadActiveLicenseKey(root, out var licenseKey))
            {
                if (activationCode.Length > 0 && token.Length > 0)
                {
                    var redeemed = await RedeemCodeAsync(token, activationCode);
                    if (!redeemed.ok)
                    {
                        SetMode(signUp: false);
                        _email.Text = email;
                        _status.Text = redeemed.error;
                        return;
                    }
                    licenseKey = redeemed.licenseKey;
                }
                else
                {
                    SetMode(signUp: false);
                    _email.Text = email;
                    _status.Foreground = new SolidColorBrush(Color.FromRgb(216, 180, 254));
                    _status.Text = "Account ready. Pay $3 via FIB in the browser tab or enter an activation code, then click Sign in.";
                    OpenWebsite(CheckoutTabUrl);
                    return;
                }
            }

            SaveSession(email, token, licenseKey);
            IsAccountLicensed = true;
            _password.Clear();
            DialogResult = true;
        }
        catch (HttpRequestException)
        {
            _status.Text = "Could not connect to SyncroByt. Check your internet connection and try again.";
        }
        catch (TaskCanceledException)
        {
            _status.Text = "Request timed out. Please try again.";
        }
        catch (JsonException)
        {
            _status.Text = "The authentication service returned an invalid response. Please try again later.";
        }
        finally
        {
            _submit.IsEnabled = true;
        }
    }

    static async Task<(bool ok, string licenseKey, string error)> RedeemCodeAsync(string token, string code)
    {
        var payload = JsonSerializer.Serialize(new { code });
        using var req = new HttpRequestMessage(HttpMethod.Post, RedeemUrl)
        {
            Content = new StringContent(payload, Encoding.UTF8, "application/json"),
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);

        using var res = await Client.SendAsync(req);
        var body = await res.Content.ReadAsStringAsync();
        using var doc = JsonDocument.Parse(body);
        var root = doc.RootElement;

        var ok = root.ValueKind == JsonValueKind.Object &&
                 root.TryGetProperty("ok", out var okProp) &&
                 okProp.ValueKind == JsonValueKind.True;
        if (!res.IsSuccessStatusCode || !ok || !TryReadActiveLicenseKey(root, out var key))
        {
            return (false, "", ReadError(root, "Could not redeem that activation code."));
        }
        return (true, key, "");
    }

    static string ReadError(JsonElement root, string fallback)
    {
        return root.ValueKind == JsonValueKind.Object &&
               root.TryGetProperty("error", out var error) &&
               error.ValueKind == JsonValueKind.String
            ? error.GetString() ?? fallback
            : fallback;
    }

    static bool TryReadActiveLicenseKey(JsonElement root, out string licenseKey)
    {
        licenseKey = "";
        if (root.ValueKind != JsonValueKind.Object) return false;
        if (!root.TryGetProperty("account", out var account) || account.ValueKind != JsonValueKind.Object) return false;
        if (!account.TryGetProperty("license", out var license) || license.ValueKind != JsonValueKind.Object) return false;
        if (!license.TryGetProperty("key", out var keyProp) || keyProp.ValueKind != JsonValueKind.String) return false;
        licenseKey = keyProp.GetString() ?? "";
        return licenseKey.Length > 0;
    }

    static void SaveSession(string email, string token, string licenseKey)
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
