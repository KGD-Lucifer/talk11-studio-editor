/* Runtime Vietnamese language layer for labels and dynamic text. */
(function () {
  'use strict';

  document.documentElement.lang = 'vi';

  const phrases = {
    'Keyboard Shortcuts': 'Bảng phím tắt',
    'Windows layout': 'Cách bố trí phím Windows',
    'Preset': 'Cấu hình',
    'Duplicate preset': 'Nhân bản cấu hình',
    'Reset preset': 'Khôi phục cấu hình',
    'Import': 'Nhập',
    'Export': 'Xuất',
    'Search command': 'Tìm lệnh',
    'Search shortcut': 'Tìm phím tắt',
    'Function': 'Chức năng',
    'Shortcut': 'Phím tắt',
    'Context': 'Ngữ cảnh',
    'Remap': 'Gán lại',
    'Reset': 'Khôi phục',
    'Unassigned': 'Chưa gán',
    'Press a key…': 'Nhấn một phím…',
    'Done': 'Xong',
    'Settings': 'Cài đặt',
    'Search': 'Tìm kiếm',
    'Save': 'Lưu',
    'Open': 'Mở',
    'Close': 'Đóng',
    'Cancel': 'Hủy',
    'Apply': 'Áp dụng',
    'Preview': 'Xem trước',
    'Play': 'Phát',
    'Pause': 'Tạm dừng',
    'Mute': 'Tắt tiếng',
    'Volume': 'Âm lượng',
    'Language': 'Ngôn ngữ',
    'Voice': 'Giọng',
    'Timeline': 'Dòng thời gian',
    'Subtitle': 'Phụ đề',
    'Subtitles': 'Phụ đề',
    'Audio': 'Âm thanh',
    'Video': 'Video',
    'Background': 'Nền',
    'File': 'Tệp',
    'Delete': 'Xóa',
    'Copy': 'Sao chép',
    'Paste': 'Dán',
    'Undo': 'Hoàn tác',
    'Redo': 'Làm lại',
    'Next': 'Tiếp',
    'Back': 'Quay lại',
    'Download': 'Tải xuống',
    'Upload': 'Tải lên',
    'Stereo': 'Âm thanh nổi',
    '3D Studio': 'Trường quay 3D',
    'Alpha Matte': 'Mặt nạ trong suốt',
    'Greenscreen': 'Màn xanh',
    'News Studio': 'Trường quay bản tin',
    'Speech-to-Text': 'Nhận diện giọng nói',
    'Keyboard shortcuts': 'Phím tắt',
    'No shortcut conflicts.': 'Không có phím tắt trùng nhau.',
    'Shortcut conflict:': 'Phím tắt trùng:',
    'Shortcuts are ignored while typing in text, search, rename, caption, or numeric fields.':
      'Phím tắt tạm ngưng khi đang gõ trong ô văn bản, tìm kiếm, đổi tên, phụ đề hoặc ô số.',
  };

  const exactLabels = {
    'De-esser • Noise Gate': 'Giảm tiếng s và cổng ồn',
    'Tách Lời Bé': 'Tách giọng bé',
    'Studio Vocal': 'Giọng trong phòng thu',
    'AI Speech-to-Text': 'Nhận diện giọng nói AI',
    'News Studio': 'Trường quay bản tin',
    'Sound FX': 'Hiệu ứng âm thanh',
    'BGM': 'Nhạc nền',
    'English US': 'Tiếng Anh Mỹ',
    'English UK': 'Tiếng Anh Anh',
  };

  function translateText(text) {
    let result = text;
    for (const [from, to] of Object.entries(exactLabels)) {
      if (result.trim() === from) return to;
    }
    for (const [from, to] of Object.entries(phrases)) {
      result = result.split(from).join(to);
    }
    return result;
  }

  function translateDocument(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let node;
    while ((node = walker.nextNode())) {
      if (node.parentElement?.closest('script, style, textarea, code, pre')) continue;
      const translated = translateText(node.nodeValue);
      if (translated !== node.nodeValue) node.nodeValue = translated;
    }
  }

  function translatePlaceholders(root) {
    root.querySelectorAll?.('[placeholder], [title], [aria-label]').forEach(element => {
      for (const attribute of ['placeholder', 'title', 'aria-label']) {
        if (element.hasAttribute(attribute)) {
          element.setAttribute(attribute, translateText(element.getAttribute(attribute)));
        }
      }
    });
  }

  function localizeRoot(root) {
    translateDocument(root);
    translatePlaceholders(root);
  }

  localizeRoot(document);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.addedNodes) {
        record.addedNodes.forEach(added => {
          if (added.nodeType === Node.TEXT_NODE) {
            const translated = translateText(added.nodeValue);
            if (translated !== added.nodeValue) added.nodeValue = translated;
          } else if (added.nodeType === Node.ELEMENT_NODE) {
            localizeRoot(added);
          }
        });
      }
      if (record.type === 'characterData') {
        const translated = translateText(record.target.nodeValue);
        if (translated !== record.target.nodeValue) record.target.nodeValue = translated;
      }
    }
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
  });
})();
