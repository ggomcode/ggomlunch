using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

class Launcher
{
    [STAThread]
    static void Main(string[] args)
    {
        try
        {
            string baseDir = AppDomain.CurrentDomain.BaseDirectory;

            // Search for target executable in subfolders: app, core, tools
            string[] subDirs = new string[] { "app", "core", "tools" };
            string targetExe = null;
            string targetDir = null;

            foreach (string dir in subDirs)
            {
                string candidateDir = Path.Combine(baseDir, dir);
                string candidateExe = Path.Combine(candidateDir, "꼼런치.exe");
                if (File.Exists(candidateExe))
                {
                    targetExe = candidateExe;
                    targetDir = candidateDir;
                    break;
                }
            }

            if (targetExe == null)
            {
                MessageBox.Show(
                    "프로그램 실행에 필요한 핵심 파일(app\\꼼런치.exe)을 찾을 수 없습니다.\n압축이 완전히 해제되었는지 확인해 주세요.",
                    "꼼런치 실행 오류",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return;
            }

            ProcessStartInfo psi = new ProcessStartInfo();
            psi.FileName = targetExe;
            if (args != null && args.Length > 0)
            {
                psi.Arguments = string.Join(" ", args);
            }
            psi.WorkingDirectory = targetDir;
            psi.UseShellExecute = false;
            psi.EnvironmentVariables["GGOMLUNCH_PORTABLE_DIR"] = baseDir;

            Process.Start(psi);
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                "꼼런치를 실행하는 도중 오류가 발생했습니다:\n" + ex.Message,
                "꼼런치 실행 오류",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error
            );
        }
    }
}
