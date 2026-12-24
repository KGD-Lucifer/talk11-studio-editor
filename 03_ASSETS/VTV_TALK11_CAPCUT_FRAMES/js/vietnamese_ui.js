(function () {
  'use strict';
  document.documentElement.lang = 'vi';
  const map = new Map([
    ['Keyboard Shortcuts', 'Bảng phím tắt'],
    ['Windows layout', 'Cách bố trí phím Windows'],
    ['Preset', 'Cấu hình'],
    ['Duplicate preset', 'Nhân bản cấu hình'],
    ['Reset preset', 'Khôi phục cấu hình'],
    ['Import', 'Nhập'],
    ['Export', 'Xuất'],
    ['Search command', 'Tìm lệnh'],
    ['Search shortcut', 'Tìm phím tắt'],
    ['Function', 'Chức năng'],
    ['Shortcut', 'Phím tắt'],
    ['Context', 'Ngữ cảnh'],
    ['Remap', 'Gán lại'],
    ['Reset', 'Khôi phục'],
    ['Unassigned', 'Chưa gán'],
    ['Press a key…', 'Nhấn một phím…'],
    ['Done', 'Xong'],
    ['Settings', 'Cài đặt'],
    ['Search', 'Tìm kiếm'],
    ['Save', 'Lưu'],
    ['Open', 'Mở'],
    ['Close', 'Đóng'],
    ['Cancel', 'Hủy'],
    ['Apply', 'Áp dụng'],
    ['Preview', 'Xem trước'],
    ['Play', 'Phát'],
    ['Pause', 'Tạm dừng'],
    ['Mute', 'Tắt tiếng'],
    ['Volume', 'Âm lượng'],
    ['Language', 'Ngôn ngữ'],
    ['Voice', 'Giọng'],
    ['Timeline', 'Dòng thời gian'],
    ['Subtitle', 'Phụ đề'],
    ['Subtitles', 'Phụ đề'],
    ['Audio', 'Âm thanh'],
    ['Video', 'Video'],
    ['Background', 'Nền'],
    ['File', 'Tệp'],
    ['Delete', 'Xóa'],
    ['Copy', 'Sao chép'],
    ['Paste', 'Dán'],
    ['Undo', 'Hoàn tác'],
    ['Redo', 'Làm lại'],
    ['Next', 'Tiếp'],
    ['Back', 'Quay lại'],
    ['Download', 'Tải xuống'],
    ['Upload', 'Tải lên'],
    ['Stereo', 'Âm thanh nổi'],
    ['3D Studio', 'Trường quay 3D'],
    ['Greenscreen', 'Màn xanh'],
    ['News Studio', 'Trường quay bản tin'],
    ['Sound FX', 'Hiệu ứng âm thanh'],
    ['De-esser • Noise Gate', 'Giảm tiếng s và cổng ồn'],
    ['Tách Lời Bé', 'Tách giọng bé'],
    ['Studio Vocal', 'Giọng trong phòng thu'],
  ]);
  function translateNode(node) {
    if (!node.parentElement?.closest('script,style,textarea,code,pre')) {
      let text = node.nodeValue;
      for (const [from, to] of map) text = text.split(from).join(to);
      if (text !== node.nodeValue) node.nodeValue = text;
    }
  }
  function run(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) translateNode(node);
  }
  run(document);
  new MutationObserver(records => {
    records.forEach(record => {
      record.addedNodes?.forEach(added => {
        if (added.nodeType === Node.TEXT_NODE) translateNode(added);
        else if (added.nodeType === Node.ELEMENT_NODE) run(added);
      });
      if (record.type === 'characterData') translateNode(record.target);
    });
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
})();
