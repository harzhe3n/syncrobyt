using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace SyncroByt;

sealed class SignInWindow : Window
{
    const string LoginUrl = "https://syncrobyt.com/api/auth/login";
    static readonly HttpClient Client = new(new HttpClientHandler { UseCookies = false })
    {
        Timeout = TimeSpan.FromSeconds(15),
    };

    readonly TextBox _email = new();
    readonly PasswordBox _password = new();
    readonly TextBlock _status = new();
    readonly Button _signIn = new();

    public SignInWindow()
    {
        Title = "Sign in to SyncroByt";
        Width = 430;
        Height = 410;
        ResizeMode = ResizeMode.NoResize;
        WindowStartupLocation = WindowStartupLocation.CenterScreen;
        Background = new SolidColorBrush(Color.FromRgb(17, 17, 24));
        Foreground = Brushes.White;

        var panel = new StackPanel { Margin = new Thickness(28) };
        panel.Children.Add(new TextBlock
        {
            Text = "Sign in to SyncroByt",
            FontSize = 23,
            FontWeight = FontWeights.SemiBold,
            Foreground = Brushes.White,
            Margin = new Thickness(0, 0, 0, 8),
        });
        panel.Children.Add(new TextBlock
        {
            Text = "Use your website account before entering your activation key.",
            FontSize = 13,
            Foreground = new SolidColorBrush(Color.FromRgb(190, 190, 205)),
            TextWrapping = TextWrapping.Wrap,
            Margin = new Thickness(0, 0, 0, 24),
        });

        panel.Children.Add(new TextBlock { Text = "Email", Margin = new Thickness(0, 0, 0, 6) });
        _email.Height = 36;
        _email.Padding = new Thickness(9, 7, 9, 7);
        _email.Margin = new Thickness(0, 0, 0, 16);
        panel.Children.Add(_email);

        panel.Children.Add(new TextBlock { Text = "Password", Margin = new Thickness(0, 0, 0, 6) });
        _password.Height = 36;
        _password.Padding = new Thickness(9, 7, 9, 7);
        _password.Margin = new Thickness(0, 0, 0, 12);
        panel.Children.Add(_password);

        var createAccount = new Button
        {
            Content = "Create an account on the website",
            HorizontalAlignment = HorizontalAlignment.Left,
            Margin = new Thickness(0, 0, 0, 10),
            Padding = new Thickness(0),
            BorderThickness = new Thickness(0),
            Background = Brushes.Transparent,
            Foreground = new SolidColorBrush(Color.FromRgb(190, 160, 255)),
            Cursor = System.Windows.Input.Cursors.Hand,
        };
        createAccount.Click += (_, _) => OpenWebsite();
        panel.Children.Add(createAccount);

        _status.Foreground = new SolidColorBrush(Color.FromRgb(255, 138, 150));
        _status.TextWrapping = TextWrapping.Wrap;
        _status.MinHeight = 34;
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
        _signIn.Content = "Sign in";
        _signIn.IsDefault = true;
        _signIn.MinWidth = 100;
        _signIn.Height = 36;
        _signIn.Padding = new Thickness(12, 4, 12, 4);
        _signIn.Background = new SolidColorBrush(Color.FromRgb(124, 58, 237));
        _signIn.Foreground = Brushes.White;
        _signIn.Click += async (_, _) => await SubmitAsync();
        buttons.Children.Add(cancel);
        buttons.Children.Add(_signIn);
        panel.Children.Add(buttons);

        Content = panel;
        Loaded += (_, _) => _email.Focus();
    }

    void OpenWebsite()
    {
        try
        {
            Process.Start(new ProcessStartInfo("https://syncrobyt.com/") { UseShellExecute = true });
        }
        catch (Win32Exception)
        {
            _status.Text = "Could not open a browser. Visit https://syncrobyt.com to create an account.";
        }
        catch (InvalidOperationException)
        {
            _status.Text = "Could not open a browser. Visit https://syncrobyt.com to create an account.";
        }
    }

    async Task SubmitAsync()
    {
        var email = _email.Text.Trim();
        var password = _password.Password;
        if (email.Length == 0 || password.Length == 0)
        {
            _status.Text = "Enter your email and password.";
            return;
        }

        _status.Text = string.Empty;
        _signIn.IsEnabled = false;
        try
        {
            var payload = JsonSerializer.Serialize(new { email, password });
            using var content = new StringContent(payload, Encoding.UTF8, "application/json");
            using var response = await Client.PostAsync(LoginUrl, content);
            var responseBody = await response.Content.ReadAsStringAsync();

            using var document = JsonDocument.Parse(responseBody);
            var root = document.RootElement;
            var succeeded =
                root.ValueKind == JsonValueKind.Object &&
                root.TryGetProperty("ok", out var ok) &&
                ok.ValueKind == JsonValueKind.True;

            if (!response.IsSuccessStatusCode || !succeeded)
            {
                _status.Text =
                    root.ValueKind == JsonValueKind.Object &&
                    root.TryGetProperty("error", out var error) &&
                    error.ValueKind == JsonValueKind.String
                        ? error.GetString() ?? "Sign-in failed. Check your details and try again."
                        : "Sign-in failed. Check your details and try again.";
                return;
            }

            _password.Clear();
            DialogResult = true;
        }
        catch (HttpRequestException)
        {
            _status.Text = "Could not connect to SyncroByt. Check your internet connection and try again.";
        }
        catch (TaskCanceledException)
        {
            _status.Text = "Sign-in timed out. Please try again.";
        }
        catch (JsonException)
        {
            _status.Text = "The sign-in service returned an invalid response. Please try again later.";
        }
        finally
        {
            _signIn.IsEnabled = true;
        }
    }
}
