export function download(name, value, type = "application/json") {
  const text =
    typeof value === "string" ? value : JSON.stringify(value, null, 2);
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
export async function readJsonFile(file) {
  if (!file) throw Error("เลือกไฟล์ก่อน");
  if (file.size > 20 * 1024 * 1024) throw Error("ไฟล์ใหญ่เกิน 20 MB");
  return file.text();
}
