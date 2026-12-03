export function updateText(state, detail = {}) {
  return (
    {
      checking: "กำลังตรวจสอบอัปเดต…",
      downloading: detail.total
        ? `กำลังดาวน์โหลด ${detail.completed}/${detail.total} ไฟล์`
        : "กำลังดาวน์โหลด…",
      activating: "กำลังบันทึกงานและเปิดรุ่นใหม่…",
      current: "เป็นเวอร์ชันล่าสุดแล้ว",
      success: "อัปเดตสำเร็จ · พร้อมใช้ออฟไลน์",
      error: detail.message,
    }[state] || "กำลังเตรียมออฟไลน์"
  );
}
