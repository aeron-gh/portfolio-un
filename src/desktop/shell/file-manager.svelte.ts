// org.freedesktop.FileManager1's OpenWindowsWithLocations: by window id, where each of its tabs is. Files keeps it up
// to date; the dock reads it (isolate-locations), so it lives here and not in the Files chunk.
export const openLocations: Record<string, string[]> = $state({});
