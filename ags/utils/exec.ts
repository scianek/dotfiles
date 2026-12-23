import Gio from "gi://Gio?version=2.0";

export function exec(argv: string[]): Promise<string> {
    return new Promise((resolve) => {
        let proc: Gio.Subprocess;

        try {
            proc = new Gio.Subprocess({
                argv,
                flags:
                    Gio.SubprocessFlags.STDOUT_PIPE |
                    Gio.SubprocessFlags.STDERR_PIPE,
            });
            proc.init(null);
        } catch {
            resolve("");
            return;
        }

        proc.communicate_utf8_async(null, null, (_source, res) => {
            try {
                const [, stdout] = proc.communicate_utf8_finish(res);
                resolve((stdout ?? "").trim());
            } catch {
                resolve("");
            }
        });
    });
}
