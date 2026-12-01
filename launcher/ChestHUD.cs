// Lançador do Chest HUD: liga o servidor local (se ainda não estiver rodando) e abre a janela do HUD.
// Procura os arquivos ao lado do próprio .exe (versão instalada); se não achar, usa a pasta de desenvolvimento.
// Compilar: launcher\build.ps1
using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Net.Sockets;
using System.Windows.Forms;

static class ChestHUD
{
    const string DevDir = @"E:\SITES\FORTNITE\chest-hud";
    const int Port = 8787;
    const string Url = "http://localhost:8787/";
    // mensagens em português no Windows em português; em inglês nos outros (igual ao app)
    static readonly bool Pt = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "pt";

    [STAThread]
    static void Main(string[] args)
    {
        // --no-window: usado pelo instalador depois de uma atualização automática;
        // liga o servidor sem abrir outra janela (a janela que já estava aberta se recarrega sozinha)
        bool noWindow = Array.IndexOf(args, "--no-window") >= 0;
        string dir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
        if (!File.Exists(Path.Combine(dir, "server.py"))) dir = DevDir;
        string server = Path.Combine(dir, "server.py");
        if (!File.Exists(server))
        {
            MessageBox.Show(Pt ? "Não achei os arquivos do Chest HUD.\nReinstale o programa."
                               : "Couldn't find the Chest HUD files.\nPlease reinstall the program.", "Chest HUD",
                MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }
        if (ServerUp())
        {
            if (!noWindow) OpenWindow();   // servidor já está no ar: só abre a janela
            return;
        }
        // server.py abre a janela sozinho quando sobe
        var psi = new ProcessStartInfo(FindPythonW(dir), "\"" + server + "\"" + (noWindow ? " --no-browser" : ""))
        {
            WorkingDirectory = dir,
            UseShellExecute = false,
            CreateNoWindow = true,
        };
        try { Process.Start(psi); }
        catch (Exception e)
        {
            MessageBox.Show((Pt ? "Não consegui iniciar o Chest HUD:\n" : "Couldn't start Chest HUD:\n") + e.Message, "Chest HUD",
                MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    static bool ServerUp()
    {
        try
        {
            using (var c = new TcpClient())
            {
                var r = c.BeginConnect("127.0.0.1", Port, null, null);
                return r.AsyncWaitHandle.WaitOne(400) && c.Connected;
            }
        }
        catch { return false; }
    }

    static string FindPythonW(string dir)
    {
        string[] cands = {
            Path.Combine(dir, @"python\pythonw.exe"),   // Python embutido (instalador)
            @"C:\Python314\pythonw.exe",
            @"C:\WINDOWS\pyw.exe",
        };
        foreach (var p in cands) if (File.Exists(p)) return p;
        return "pythonw.exe";
    }

    static void OpenWindow()
    {
        string pf = Environment.GetEnvironmentVariable("ProgramFiles") ?? @"C:\Program Files";
        string pf86 = Environment.GetEnvironmentVariable("ProgramFiles(x86)") ?? @"C:\Program Files (x86)";
        string lad = Environment.GetEnvironmentVariable("LOCALAPPDATA") ?? "";
        string[] cands = {
            pf + @"\Google\Chrome\Application\chrome.exe",
            pf86 + @"\Google\Chrome\Application\chrome.exe",
            lad + @"\Google\Chrome\Application\chrome.exe",
            pf86 + @"\Microsoft\Edge\Application\msedge.exe",
            pf + @"\Microsoft\Edge\Application\msedge.exe",
        };
        foreach (var exe in cands)
        {
            if (File.Exists(exe))
            {
                try { Process.Start(exe, "--app=" + Url + " --new-window --start-maximized"); return; } catch { }
            }
        }
        Process.Start(Url);
    }
}
