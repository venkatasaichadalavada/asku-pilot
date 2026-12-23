// A small window with known controls, so whole tasks can be tested without touching anyone's real apps.
using System;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

static class Bench
{
    [DllImport("user32.dll")] static extern void mouse_event(uint flags, int dx, int dy, uint data, UIntPtr extra);
    [DllImport("user32.dll")] static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);

    [STAThread]
    static void Main(string[] args)
    {
        // Stands in for the person: moves the mouse a little and puts it back, or presses Escape twice.
        if (Array.IndexOf(args, "--nudge") >= 0) { foreach (int d in new int[] { 30, 40, 40, -110 }) { mouse_event(1, d, 0, 0, UIntPtr.Zero); Thread.Sleep(25); } return; }
        if (Array.IndexOf(args, "--escape") >= 0) { for (int i = 0; i < 2; i++) { keybd_event(27, 1, 0, UIntPtr.Zero); Thread.Sleep(40); keybd_event(27, 1, 2, UIntPtr.Zero); Thread.Sleep(40); } return; }

        Form f = new Form();
        f.Text = "Asku Test Bench"; f.StartPosition = FormStartPosition.Manual; f.Location = new Point(260, 300); f.ClientSize = new Size(440, 200);
        Label state = new Label(); state.Text = "Nothing pressed yet"; state.SetBounds(20, 16, 400, 22);
        TextBox name = new TextBox(); name.AccessibleName = "Your name"; name.SetBounds(20, 48, 400, 24);
        Button save = new Button(); save.Text = "Save"; save.SetBounds(20, 90, 100, 34); save.Click += delegate { state.Text = "Saved " + name.Text; };
        Button send = new Button(); send.Text = "Send"; send.SetBounds(130, 90, 100, 34); send.Click += delegate { state.Text = "Sent " + name.Text; };
        f.Controls.AddRange(new Control[] { state, name, save, send });
        int seconds; if (!int.TryParse(Environment.GetEnvironmentVariable("BENCH_SECONDS"), out seconds)) seconds = 60;
        System.Windows.Forms.Timer end = new System.Windows.Forms.Timer(); end.Interval = seconds * 1000; end.Tick += delegate { f.Close(); }; end.Start();
        // Windows lets a program come to the front only after some input, so this taps Alt first.
        f.Shown += delegate { keybd_event(18, 56, 0, UIntPtr.Zero); keybd_event(18, 56, 2, UIntPtr.Zero); f.Activate(); };
        Application.Run(f);
    }
}
