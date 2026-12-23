export function formatTime(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

export function formatSpeed(bytesPerSecond: number): string {
    if (bytesPerSecond >= 1024 * 1024 * 1024)
        return `${(bytesPerSecond / (1024 * 1024 * 1024)).toFixed(1)} GB/s`;
    if (bytesPerSecond >= 1024 * 1024)
        return `${(bytesPerSecond / (1024 * 1024)).toFixed(1)} MB/s`;
    if (bytesPerSecond >= 1024)
        return `${(bytesPerSecond / 1024).toFixed(0)} KB/s`;
    return `${Math.round(bytesPerSecond)} B/s`;
}

export function truncate(text: string, maxLength: number): string {
    if (text.length <= maxLength) return text;
    return `${text.slice(0, maxLength - 1)}…`;
}
