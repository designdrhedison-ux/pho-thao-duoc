// Bản cài: giải nén game vào %LOCALAPPDATA%\Programs, tạo lối tắt. "/test <thư mục>": chỉ giải nén, không hỏi.
using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Win32;

static class Setup {
    const string Name = "Phố Thảo Dược";

    [STAThread]
    static int Main(string[] args) {
        bool test = args.Length == 2 && args[0] == "/test";
        string dir = test ? args[1] : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "PhoThaoDuoc");
        if (!test && MessageBox.Show("Cài " + Name + " vào máy này?", Name, MessageBoxButtons.YesNo) != DialogResult.Yes) return 0;
        try {
            string game = Path.Combine(dir, "game");
            if (!test && Directory.Exists(game)) Directory.Delete(game, true); // cài đè: bỏ mã cũ, tiến trình lưu nằm chỗ khác
            Directory.CreateDirectory(dir);
            using (var zip = new ZipArchive(Assembly.GetExecutingAssembly().GetManifestResourceStream("game.zip")))
                zip.ExtractToDirectory(game);
            string exe = Path.Combine(dir, "PhoThaoDuoc.exe");
            using (var from = Assembly.GetExecutingAssembly().GetManifestResourceStream("launcher.exe"))
            using (var to = File.Create(exe)) from.CopyTo(to);
            if (test) return 0;
            dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
            foreach (var folder in new[] { Environment.SpecialFolder.DesktopDirectory, Environment.SpecialFolder.Programs }) {
                dynamic link = shell.CreateShortcut(Path.Combine(Environment.GetFolderPath(folder), Name + ".lnk"));
                link.TargetPath = exe;
                link.WorkingDirectory = dir;
                link.Save();
            }
            using (var key = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\PhoThaoDuoc")) {
                key.SetValue("DisplayName", Name);
                key.SetValue("DisplayIcon", exe);
                key.SetValue("UninstallString", "\"" + exe + "\" /uninstall");
                key.SetValue("NoModify", 1);
                key.SetValue("NoRepair", 1);
            }
            if (MessageBox.Show("Đã cài xong. Chơi ngay?", Name, MessageBoxButtons.YesNo) == DialogResult.Yes) System.Diagnostics.Process.Start(exe);
            return 0;
        } catch (Exception e) {
            if (!test) MessageBox.Show("Chưa cài được. Hãy đóng game rồi chạy lại.\n\n" + e.Message, Name, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }
}
