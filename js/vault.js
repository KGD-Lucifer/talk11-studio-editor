/**
 * TALK11 BROADCAST STUDIO - MEDIA VAULT & INDEXEDDB STORAGE
 * Persistent storage for video assets, b-roll, background clips, and graphics.
 */

    // ====================================================
    // PERSISTENT MEDIA VAULT (INDEXEDDB STORAGE SYSTEM)
    // ====================================================
    const VAULT_DB_NAME = 'TALK11_STUDIO_VAULT_DB';
    const VAULT_DB_VERSION = 1;
    const VAULT_STORE = 'media_vault';

    let vaultDbInstance = null;

    function getVaultDB() {
      return new Promise((resolve, reject) => {
        if (vaultDbInstance) return resolve(vaultDbInstance);
        const req = indexedDB.open(VAULT_DB_NAME, VAULT_DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(VAULT_STORE)) {
            db.createObjectStore(VAULT_STORE, { keyPath: 'id' });
          }
        };
        req.onsuccess = (e) => {
          vaultDbInstance = e.target.result;
          resolve(vaultDbInstance);
        };
        req.onerror = (e) => reject(e.target.error);
      });
    }

    async function saveMediaToVault(file, source = 'user_upload') {
      if (!file) return;
      try {
        const db = await getVaultDB();
        const id = 'vault_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
        const isVid = file.type.startsWith('video/');
        
        // Tạo ảnh thu nhỏ (thumbnail) nhẹ và nhanh
        let thumbUrl = '';
        if (!isVid) {
          thumbUrl = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => {
              const img = new Image();
              img.onload = () => {
                const c = document.createElement('canvas');
                c.width = 160; c.height = 90;
                const ctx = c.getContext('2d');
                ctx.drawImage(img, 0, 0, 160, 90);
                resolve(c.toDataURL('image/jpeg', 0.8));
              };
              img.onerror = () => resolve('');
              img.src = e.target.result;
            };
            reader.readAsDataURL(file);
          });
        }

        const item = {
          id,
          name: file.name,
          type: isVid ? 'video' : 'image',
          mimeType: file.type,
          size: file.size,
          blob: file,
          thumbUrl,
          source,
          createdAt: Date.now()
        };

        const tx = db.transaction(VAULT_STORE, 'readwrite');
        tx.objectStore(VAULT_STORE).put(item);
        tx.oncomplete = () => {
          renderVaultUI();
        };
      } catch (err) {
        console.warn('Lỗi lưu vào kho media:', err);
      }
    }

    async function getAllVaultItems() {
      try {
        const db = await getVaultDB();
        return new Promise((resolve, reject) => {
          const tx = db.transaction(VAULT_STORE, 'readonly');
          const req = tx.objectStore(VAULT_STORE).getAll();
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => reject(req.error);
        });
      } catch (e) {
        return [];
      }
    }

    async function deleteVaultItem(id) {
      try {
        const db = await getVaultDB();
        const tx = db.transaction(VAULT_STORE, 'readwrite');
        tx.objectStore(VAULT_STORE).delete(id);
        tx.oncomplete = () => {
          renderVaultUI();
          showToast('Đã xóa media khỏi kho lưu trữ');
        };
      } catch (e) {
        console.error(e);
      }
    }

    async function clearAllVault() {
      if (!confirm('Bạn có chắc muốn xóa sạch toàn bộ hình ảnh và video trong kho lưu trữ không?')) return;
      try {
        const db = await getVaultDB();
        const tx = db.transaction(VAULT_STORE, 'readwrite');
        tx.objectStore(VAULT_STORE).clear();
        tx.oncomplete = () => {
          renderVaultUI();
          showToast('Đã dọn sạch kho lưu trữ');
        };
      } catch (e) {
        console.error(e);
      }
    }

    let vaultFilterType = 'all';
    let vaultViewMode = 'list';

    async function renderVaultUI() {
      const badge = document.getElementById('vaultBadgeCount');
      const emptyState = document.getElementById('mediaVaultEmptyState');
      const grid = document.getElementById('mediaVaultGrid');
      if (!grid) return;

      const allItems = await getAllVaultItems();
      allItems.sort((a, b) => b.createdAt - a.createdAt);

      const items = allItems.filter(it => {
        if (vaultFilterType === 'image') return it.type !== 'video';
        if (vaultFilterType === 'video') return it.type === 'video';
        return true;
      });

      if (badge) {
        badge.textContent = `${items.length} Media`;
      }

      if (items.length === 0) {
        if (emptyState) {
          emptyState.style.display = 'block';
          emptyState.textContent = allItems.length === 0 ?
            'Chưa có media nào. Tải ảnh/video ở dưới hoặc bấm "➕ Tải Vào Kho".' :
            `Không có media phù hợp với bộ lọc "${vaultFilterType === 'image' ? 'Ảnh' : 'Video'}".`;
        }
        grid.style.display = 'none';
        grid.innerHTML = '';
        return;
      }

      if (emptyState) emptyState.style.display = 'none';
      grid.style.display = (vaultViewMode === 'grid') ? 'grid' : 'flex';
      grid.className = (vaultViewMode === 'grid') ? 'vault-grid-mini' : 'vault-list-container';
      grid.innerHTML = '';

      items.forEach(it => {
        const sizeMb = (it.size / (1024 * 1024)).toFixed(1);
        const typeIcon = it.type === 'video' ? '🎬' : '🖼️';

        if (vaultViewMode === 'list') {
          // COMPACT HORIZONTAL LIST ROW (User requested format)
          const row = document.createElement('div');
          row.className = 'vault-item-row';

          let thumbHtml = '';
          if (it.thumbUrl) {
            thumbHtml = `<img src="${it.thumbUrl}" class="vault-row-thumb" alt="${it.name}">`;
          } else {
            thumbHtml = `<div class="vault-row-thumb" style="display: flex; align-items: center; justify-content: center; background: #0A1124; color: #10B981; font-size: 13px;">${typeIcon}</div>`;
          }

          row.innerHTML = `
            ${thumbHtml}
            <div class="vault-row-info">
              <div class="vault-row-name" title="${it.name}">${it.name}</div>
              <div class="vault-row-meta">
                <span>${typeIcon} ${sizeMb} MB</span>
                <span style="color: #475569;">•</span>
                <span style="color: #34D399; font-size: 8px;">Sẵn sàng TV</span>
              </div>
            </div>
            <div class="vault-row-actions">
              <button type="button" class="vault-btn-use-compact" data-id="${it.id}" title="Nạp nhanh media này vào màn hình TV trường quay">➕ Vào TV</button>
              <button type="button" class="vault-btn-del-compact" data-id="${it.id}" title="Xóa khỏi kho lưu trữ">🗑️</button>
            </div>
          `;

          row.querySelector('.vault-btn-del-compact').addEventListener('click', (e) => {
            e.stopPropagation();
            deleteVaultItem(it.id);
          });

          row.querySelector('.vault-btn-use-compact').addEventListener('click', (e) => {
            e.stopPropagation();
            addVaultItemToTvSlot(it);
          });

          grid.appendChild(row);
        } else {
          // MINI 3-COLUMN GRID
          const card = document.createElement('div');
          card.className = 'vault-item-mini';

          let thumbHtml = '';
          if (it.thumbUrl) {
            thumbHtml = `<img src="${it.thumbUrl}" class="vault-thumb-mini" alt="${it.name}">`;
          } else {
            thumbHtml = `<div class="vault-thumb-mini" style="display: flex; align-items: center; justify-content: center; background: #0A1124; color: #10B981; font-size: 13px;">${typeIcon}</div>`;
          }

          card.innerHTML = `
            ${thumbHtml}
            <div style="font-size: 9px; font-weight: 700; color: #F8FAFC; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 1px;" title="${it.name}">${it.name}</div>
            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 8px; color: #94A3B8; margin-top: 1px;">
              <span>${typeIcon} ${sizeMb}MB</span>
              <button type="button" class="vault-btn-del" data-id="${it.id}" style="padding: 1px 3px; font-size: 8px;" title="Xóa">🗑️</button>
            </div>
            <button type="button" class="vault-btn-use" data-id="${it.id}" style="padding: 2px 4px; font-size: 8.5px; margin-top: 2px; width: 100%; text-align: center;" title="Nạp vào TV">➕ Vào TV</button>
          `;

          card.querySelector('.vault-btn-del').addEventListener('click', (e) => {
            e.stopPropagation();
            deleteVaultItem(it.id);
          });

          card.querySelector('.vault-btn-use').addEventListener('click', (e) => {
            e.stopPropagation();
            addVaultItemToTvSlot(it);
          });

          grid.appendChild(card);
        }
      });
    }

    function addVaultItemToTvSlot(item) {
      const clipDur = getNewSlotDuration();
      let currentEnd = 0;
      if (mediaSlots.length > 0) {
        currentEnd = Math.max(...mediaSlots.map(s => s.endSec));
      }

      let elem = null;
      if (item.type === 'video') {
        const vid = document.createElement('video');
        vid.src = URL.createObjectURL(item.blob);
        vid.muted = true;
        vid.loop = true;
        vid.playsInline = true;
        vid.play().catch(() => {});
        elem = vid;
      } else {
        const img = new Image();
        img.src = item.thumbUrl || URL.createObjectURL(item.blob);
        elem = img;
      }

      const newSlot = {
        id: 'slot_' + Date.now(),
        title: (item.type === 'video' ? '🎬 ' : '🖼️ ') + item.name.substring(0, 24),
        mediaType: item.type,
        fileName: item.name,
        mediaElement: elem,
        startSec: currentEnd,
        endSec: currentEnd + clipDur,
        effect: selectedTvTransitionFx || 'tv_pop_bounce'
      };

      mediaSlots.push(newSlot);
      totalDurationSec = Math.max(totalDurationSec, newSlot.endSec);
      syncDurationUI();
      renderMediaSlotsUI();
      renderTimelineTrackBlocks();
      showToast(`✓ Đã nạp "${item.name}" vào TV (+${clipDur}s)!`);
    }

    async function restoreVaultToTimeline() {
      const items = await getAllVaultItems();
      if (items.length === 0) {
        showToast('⚠️ Kho chưa có media nào được lưu! Hãy tải ảnh hoặc video vào kho trước.');
        return;
      }

      items.sort((a, b) => a.createdAt - b.createdAt);

      const clipDur = getNewSlotDuration();
      let currentEnd = 0;
      mediaSlots = [];

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        let elem = null;
        if (item.type === 'video') {
          const vid = document.createElement('video');
          vid.src = URL.createObjectURL(item.blob);
          vid.muted = true;
          vid.loop = true;
          vid.playsInline = true;
          vid.play().catch(() => {});
          elem = vid;
        } else {
          const img = new Image();
          img.src = item.thumbUrl || URL.createObjectURL(item.blob);
          elem = img;
        }

        const slot = {
          id: 'slot_restored_' + item.id + '_' + i,
          title: (item.type === 'video' ? '🎬 ' : '🖼️ ') + item.name.substring(0, 24),
          mediaType: item.type,
          fileName: item.name,
          mediaElement: elem,
          startSec: currentEnd,
          endSec: currentEnd + clipDur,
          effect: selectedTvTransitionFx || 'tv_pop_bounce'
        };

        currentEnd = slot.endSec;
        mediaSlots.push(slot);
      }

      totalDurationSec = Math.max(currentEnd, 15);
      syncDurationUI();
      renderMediaSlotsUI();
      renderTimelineTrackBlocks();
      updatePlayheadPosition(0);
      try { render(0); } catch(e) {}
      showToast(`✓ Đã khôi phục thành công ${items.length} media vào TV (Tổng: ${totalDurationSec}s)!`);
    }

    // Screen WakeLock for Long Video Exports
    let screenWakeLock = null;
    async function requestWakeLock() {
      try {
        if ('wakeLock' in navigator) {
          screenWakeLock = await navigator.wakeLock.request('screen');
        }
      } catch (err) {
        console.warn('WakeLock:', err);
      }
    }
    function releaseWakeLock() {
      if (screenWakeLock) {
        screenWakeLock.release().catch(() => {});
        screenWakeLock = null;
      }
    }

    let recordingIntervalTimer = null;

    // Safe Polyfill for Canvas roundRect
    if (!CanvasRenderingContext2D.prototype.roundRect) {
      CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, radii) {
        if (!radii) radii = 0;
        let r0 = 0, r1 = 0, r2 = 0, r3 = 0;
        if (typeof radii === 'number') {
          r0 = r1 = r2 = r3 = radii;
        } else if (Array.isArray(radii)) {
          r0 = radii[0] || 0;
          r1 = radii[1] !== undefined ? radii[1] : r0;
          r2 = radii[2] !== undefined ? radii[2] : r0;
          r3 = radii[3] !== undefined ? radii[3] : (radii[1] !== undefined ? radii[1] : r0);
        }
        this.moveTo(x + r0, y);
        this.lineTo(x + w - r1, y);
        this.quadraticCurveTo(x + w, y, x + w, y + r1);
        this.lineTo(x + w, y + h - r2);
        this.quadraticCurveTo(x + w, y + h, x + w - r2, y + h);
        this.lineTo(x + r3, y + h);
        this.quadraticCurveTo(x, y + h, x, y + h - r3);
        this.lineTo(x, y + r0);
        this.quadraticCurveTo(x, y, x + r0, y);
        this.closePath();
        return this;
      };
    }

    

