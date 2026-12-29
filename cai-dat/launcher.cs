// Mở game trong cửa sổ riêng của Edge (có sẵn trên Windows 10, 11). "/uninstall": gỡ game.
using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;
using Microsoft.Win32;

static class Launcher {
    const string Name = "Phố Thảo Dược";

    [STAThread]
    static int Main(string[] args) {
        string dir = Path.GetDirectoryName(Application.ExecutablePath);
        string page = Path.Combine(dir, "game", "index.html");
        if (args.Length > 0 && args[0] == "/uninstall") return Uninstall(dir, page);
        if (!File.Exists(page)) return Fail("Thiếu tệp game. Hãy chạy lại bản cài.");
        object edge = Registry.GetValue(@"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe", "", null)
            ?? Registry.GetValue(@"HKEY_CURRENT_USER\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe", "", null);
        if (edge == null) return Fail("Máy chưa có Microsoft Edge nên chưa mở được game.");
        // hồ sơ riêng: tiến trình lưu ở đây, không đụng tới Edge đang dùng
        string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PhoThaoDuoc", "luu");
        string run = "--app=\"" + new Uri(page).AbsoluteUri + "\" --user-data-dir=\"" + profile + "\" --start-maximized --no-first-run --no-default-browser-check";
        foreach (string a in args) run += " \"" + a + "\"";
        Process.Start(edge.ToString(), run);
        return 0;
    }

    static int Fail(string text) {
        MessageBox.Show(text, Name, MessageBoxButtons.OK, MessageBoxIcon.Warning);
        return 1;
    }

    static int Uninstall(string dir, string page) {
        // chỉ xoá đúng thư mục cài game: chép exe đi nơi khác rồi gỡ thì không được xoá gì
        string home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "PhoThaoDuoc");
        if (!File.Exists(page) || !string.Equals(dir, home, StringComparison.OrdinalIgnoreCase)) return 1;
        if (MessageBox.Show("Gỡ " + Name + "? Tiến trình chơi vẫn được giữ lại.", Name, MessageBoxButtons.YesNo) != DialogResult.Yes) return 0;
        foreach (var folder in new[] { Environment.SpecialFolder.DesktopDirectory, Environment.SpecialFolder.Programs })
            File.Delete(Path.Combine(Environment.GetFolderPath(folder), Name + ".lnk"));
        Registry.CurrentUser.DeleteSubKeyTree(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\PhoThaoDuoc", false);
        // tệp đang chạy không tự xoá được: nhờ cmd xoá sau khi thoát
        Process.Start(new ProcessStartInfo("cmd.exe", "/c ping -n 3 127.0.0.1 >nul & rmdir /s /q \"" + dir + "\"") { CreateNoWindow = true, UseShellExecute = false, WorkingDirectory = Path.GetTempPath() });
        return 0;
    }
}
