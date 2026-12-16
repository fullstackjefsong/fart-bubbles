using System;
using System.Diagnostics;
using System.IO;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

static class Launcher
{
    const string Title = "Fart Bubbles";

    [STAThread]
    static int Main()
    {
        bool first;
        using (var mutex = new Mutex(true, @"Local\FartBubbles-Play", out first))
        {
            if (!first)
            {
                MessageBox.Show("Fart Bubbles is already open.", Title);
                return 0;
            }
            try
            {
                var game = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "web", "index.html");
                if (!File.Exists(game))
                    throw new InvalidOperationException("Game files are missing. Reinstall Fart Bubbles.");
                var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "FartBubbles", "AppProfile");
                var start = new ProcessStartInfo(FindBrowser(), "--app=\"" + new Uri(game).AbsoluteUri + "\"" +
                    " --user-data-dir=\"" + profile + "\" --start-maximized --no-first-run --no-default-browser-check --disable-background-mode --autoplay-policy=no-user-gesture-required")
                    { UseShellExecute = false };
                using (var browser = Process.Start(start))
                {
                    if (browser == null) throw new InvalidOperationException("Could not start the game window.");
                    browser.WaitForExit();
                    if (browser.ExitCode != 0) throw new InvalidOperationException("The game window closed unexpectedly (exit " + browser.ExitCode + ").");
                }
                return 0;
            }
            catch (Exception ex)
            {
                MessageBox.Show(ex.Message, Title, MessageBoxButtons.OK, MessageBoxIcon.Error);
                return 1;
            }
            finally
            {
                mutex.ReleaseMutex();
            }
        }
    }

    static string FindBrowser()
    {
        var homes = new[] { Environment.GetEnvironmentVariable("ProgramFiles(x86)"),
            Environment.GetEnvironmentVariable("ProgramW6432"), Environment.GetEnvironmentVariable("ProgramFiles"),
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData) };
        foreach (var browser in new[] { @"Microsoft\Edge\Application\msedge.exe", @"Google\Chrome\Application\chrome.exe" })
        {
            var exe = Path.GetFileName(browser);
            foreach (var hive in new[] { Registry.CurrentUser, Registry.LocalMachine })
                using (var key = hive.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\App Paths\" + exe))
                {
                    var value = key == null ? null : key.GetValue(null) as string;
                    if (!String.IsNullOrEmpty(value) && File.Exists(value.Trim('"'))) return value.Trim('"');
                }
            foreach (var home in homes)
            {
                if (String.IsNullOrEmpty(home)) continue;
                var path = Path.Combine(home, browser);
                if (File.Exists(path)) return path;
            }
        }
        throw new InvalidOperationException("Install Microsoft Edge or Google Chrome to play Fart Bubbles in its own window.");
    }
}
