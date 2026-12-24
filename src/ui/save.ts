// 存檔：一般網站用下載連結；在 Claude 的預覽頁裡要改走它提供的下載功能
interface Host { use?: (name: string) => Promise<{ save: (f: { filename: string; data: string }) => Promise<unknown> }> }

export async function saveFile(filename: string, data: string): Promise<boolean> {
  const host = (window as unknown as { claude?: Host }).claude;
  if (host?.use) {
    try {
      const d = await host.use('downloads');
      await d.save({ filename, data });
      return true;
    } catch {
      return false;
    }
  }
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
