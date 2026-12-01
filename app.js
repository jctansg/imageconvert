/*
 * Image Convert — application logic
 *
 * ES module. Imports { t, applyStaticI18n } from ./i18n.js and translates the
 * static markup on boot. All user-facing strings go through t().
 *
 * Storage: localStorage key 'imageconvert:theme' (light/dark theme only).
 * Deps: @imagemagick/magick-wasm via jsDelivr (+esm) and JSZip via CDN <script>.
 */

  import { t, applyStaticI18n } from './i18n.js';

  // Translate all static markup (data-i18n attributes) up front.
  applyStaticI18n();

  // Language selector: custom dropdown — the button face swaps to a short
  // code on small screens via CSS, while the menu always lists full names.
  const langSelect = document.getElementById('langSelect');
  if (langSelect) {
    const langBtn = langSelect.querySelector('.lang-btn');
    const langMenu = langSelect.querySelector('.lang-menu');
    const langItems = [...langMenu.querySelectorAll('li')];
    const langFull = langBtn.querySelector('.lang-full');
    const langCode = langBtn.querySelector('.lang-code');
    const curFile = location.pathname.split('/').pop() || 'index.html';

    /**
     * Sync the menu's aria-selected state and the button's name/code
     * with the language of the current page.
     */
    const markLang = () => {
      langItems.forEach(li => {
        const on = li.dataset.value === curFile;
        li.setAttribute('aria-selected', on ? 'true' : 'false');
        if (on) { langFull.textContent = li.dataset.full; langCode.textContent = li.dataset.code; }
      });
    };
    /** Hide the language menu and mark its button as collapsed. */
    const closeLang = () => {
      langMenu.hidden = true;
      langBtn.setAttribute('aria-expanded', 'false');
    };
    markLang();
    langBtn.addEventListener('click', e => {
      e.stopPropagation();
      const open = langMenu.hidden;
      langMenu.hidden = !open;
      langBtn.setAttribute('aria-expanded', String(open));
    });
    langItems.forEach(li => li.addEventListener('click', () => { location.href = li.dataset.value; }));
    document.addEventListener('click', e => { if (!langSelect.contains(e.target)) closeLang(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLang(); });
  }

  const shareBtn = document.getElementById('shareBtn');
  /**
   * Share the current page: native share sheet when available,
   * otherwise copy the URL to the clipboard and confirm with a toast.
   */
  if (shareBtn) shareBtn.addEventListener('click', async () => {
    const data = { title: document.title, url: location.href };
    try {
      if (navigator.share) { await navigator.share(data); }
      else {
        await navigator.clipboard.writeText(location.href);
        showToast(t('nav.copied'));
      }
    } catch (e) {}
  });
  // ---------- Footer share + contact dialog ----------
  const footShare = document.getElementById('footShare');
  /** Delegate the footer share button to the header share handler. */
  if (footShare && shareBtn) footShare.addEventListener('click', () => shareBtn.click());

  const contactSheet = document.getElementById('contactSheet');
  const contactBtns = document.querySelectorAll('[data-contact-open]');
  const contactForm = document.getElementById('contactForm');
  const contactStatus = document.getElementById('contactStatus');
  const cfSend = document.getElementById('cfSend');

  /** Hide the contact sheet, if it exists. */
  function closeContact(){ if (contactSheet) contactSheet.hidden = true; }
  /** For each trigger: reset the sheet's status and open it focused on the name field. */
  contactBtns.forEach(btn => btn.addEventListener('click', () => {
    if (!contactSheet) return;
    contactStatus.hidden = true; contactStatus.textContent = '';
    contactStatus.className = 'cStatus';
    contactSheet.hidden = false;
    const n = document.getElementById('cfName'); if (n) n.focus();
  }));
  document.querySelectorAll('[data-close-contact]').forEach(el => el.addEventListener('click', closeContact));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && contactSheet && !contactSheet.hidden) closeContact(); });

  /**
   * Validate and POST the contact form (name/email/message plus the honeypot
   * 'website' field) to the contact endpoint; show inline status and keep the
   * send button disabled while the request is in flight.
   */
  if (contactForm) contactForm.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (cfSend.disabled) return;
    /**
     * Render a status line inside the sheet.
     * @param {string} msg - message text
     * @param {boolean} ok - true for success styling, false for error
     */
    const status = (msg, ok) => {
      contactStatus.hidden = false;
      contactStatus.textContent = msg;
      contactStatus.className = 'cStatus ' + (ok ? 'ok' : 'err');
    };
    const name = document.getElementById('cfName').value.trim();
    const email = document.getElementById('cfEmail').value.trim();
    const message = document.getElementById('cfMessage').value.trim();
    if (!name) { status(t('contact.errName'), false); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status(t('contact.errEmail'), false); return; }
    if (message.length < 10) { status(t('contact.errMessage'), false); return; }
    cfSend.disabled = true;
    const sendLabel = cfSend.querySelector('span');
    const oldLabel = sendLabel ? sendLabel.textContent : '';
    if (sendLabel) sendLabel.textContent = t('contact.sending');
    try {
      const body = new URLSearchParams({
        name, email, message,
        // Honeypot: bots fill the hidden "website" field; humans never see it.
        website: document.querySelector('#contactForm [name="website"]').value || ''
      });
      const res = await fetch('https://jctansg.alwaysdata.net/contact/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        contactForm.reset();
        status(t('contact.success'), true);
        setTimeout(closeContact, 2200);
      } else {
        status(t('contact.error'), false);
      }
    } catch (e) {
      status(t('contact.error'), false);
    } finally {
      cfSend.disabled = false;
      if (sendLabel) sendLabel.textContent = oldLabel;
    }
  });


  // Import ImageMagick compiled to WebAssembly (WASM) from a CDN.
  // WASM lets us run real image processing inside the browser, offline.
  import { ImageMagick, initializeImageMagick, MagickColor, AlphaAction } from 'https://cdn.jsdelivr.net/npm/@imagemagick/magick-wasm@0.0.46/+esm';

  // The WASM engine file must be given to initializeImageMagick() explicitly —
  // calling it with no argument makes it fetch an empty placeholder instead.
  // x86 is the default 32-bit build (there's also an x64/memory64 build via
  // initializeImageMagickx64, but x86 has the widest browser support).
  const WASM_URL = new URL('https://cdn.jsdelivr.net/npm/@imagemagick/magick-wasm@0.0.46/dist/x86/magick.wasm');

  // --- Grab references to the page elements we'll need ---
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');
  const settings = document.getElementById('settings');
  const results = document.getElementById('results');
  const grid = document.getElementById('grid');
  const resultsSub = document.getElementById('resultsSub');
  const zipBtn = document.getElementById('zipBtn');
  const status = document.getElementById('status');
  const statusText = document.getElementById('statusText');
  const toast = document.getElementById('toast');

  // The list of formats we offer, which ones have no transparency channel,
  // and a lookup table of file extensions → MIME types (used by the browser).
  const FORMATS = ['PNG','JPEG','WEBP','AVIF','GIF','BMP','TIFF','ICO','TGA'];
  const NO_ALPHA = new Set(['JPEG','BMP','TGA']);
  const MIME = { PNG:'image/png', JPEG:'image/jpeg', WEBP:'image/webp', AVIF:'image/avif', GIF:'image/gif', BMP:'image/bmp', TIFF:'image/tiff', ICO:'image/x-icon', TGA:'image/x-tga' };

  let im = null;        // the loaded ImageMagick engine (once ready)
  let imPromise = null; // the in-flight download promise, so we don't fetch twice
  // items = one record per uploaded image:
  // {id, file, name, w, h, size, thumbUrl, outBlob, outName, cardEl, state}
  let items = [];
  let uid = 0; // simple counter so every image gets a unique id

  /**
   * Show a toast notification that auto-hides after ~3.6 s.
   * @param {string} msg - text to display
   * @sideeffect toggles .show on #toast; keeps the timer on toast._t
   */
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toast._t); // cancel any toast timer already running
    toast._t = setTimeout(() => toast.classList.remove('show'), 3600);
  }
  /**
   * Toggle the "working…" status pill.
   * @param {boolean} on - visible when true
   * @param {string} [text] - optional label for the pill
   */
  function setStatus(on, text) {
    status.classList.toggle('visible', on);
    if (text) statusText.textContent = text;
  }

  /**
   * Lazily fetch and initialize the ~10 MB ImageMagick WASM engine,
   * then reuse the same instance for every conversion.
   * initializeImageMagick() returns void — it initializes the static
   * ImageMagick class, so we resolve with that class, not its return value.
   * @returns {Promise<object>} the ready ImageMagick engine class
   * @throws {Error} on fetch/init failure; clears imPromise so the next call retries
   */
  async function getIM() {
    if (im) return im;
    if (!imPromise) {
      // Pass WASM_URL so the engine knows where to download magick.wasm from.
      imPromise = initializeImageMagick(WASM_URL)
        .then(() => { im = ImageMagick; return ImageMagick; })
        .catch(err => { imPromise = null; throw err; }); // allow retry on failure
    }
    return imPromise;
  }

  /* ---------- Upload ---------- */
  // Clicking the dropzone opens the hidden file picker.
  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
  // Reset the input afterwards so picking the same file twice still fires "change".
  fileInput.addEventListener('change', e => { addFiles(e.target.files); fileInput.value = ''; });
  // Drag-over: highlight the dropzone. preventDefault is required or the browser
  // will navigate away and open the dropped file instead of letting us handle it.
  ['dragenter','dragover'].forEach(ev => dropzone.addEventListener(ev, e => { e.preventDefault(); dropzone.classList.add('dragover'); }));
  ['dragleave','drop'].forEach(ev => dropzone.addEventListener(ev, e => { e.preventDefault(); dropzone.classList.remove('dragover'); }));
  dropzone.addEventListener('drop', e => addFiles(e.dataTransfer.files));

  /**
   * Queue picked/dropped files: accept image/* MIME types or known image
   * extensions (some formats like .heic/.svg don't always report a MIME type),
   * snapshot each file's bytes eagerly, build a result card, and reveal the
   * settings/results panels.
   * @param {FileList|File[]} fileList - candidate files; non-images are skipped
   * @returns {Promise<void>}
   * @sideeffect appends cards to #grid, mutates `items`, shows a toast if none matched
   */
  async function addFiles(fileList) {
    const imgs = [...fileList].filter(f => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|tiff?|ico|tga|avif|heic|svg)$/i.test(f.name));
    if (!imgs.length) { showToast(t('toast.noImages')); return; }
    // Reveal the settings panel and results grid once we have images.
    settings.classList.add('visible');
    results.classList.add('visible');

    for (const file of imgs) {
      // Snapshot the bytes NOW. Files picked via <input type=file> lose their
      // backing store once the input is cleared (fileInput.value = ''), and
      // drag-dropped files can be revoked too — reading them later throws
      // NotReadableError. Holding our own Uint8Array + Blob keeps the image
      // usable for thumbnails, probing and conversion.
      const buf = await file.arrayBuffer();
      const blob = new Blob([buf], { type: file.type || 'application/octet-stream' });
      // thumbUrl is a temporary browser URL that lets an <img> display the file.
      const item = {
        id: ++uid, name: file.name,
        w: 0, h: 0, size: file.size,
        bytes: new Uint8Array(buf), blob,
        thumbUrl: URL.createObjectURL(blob),
        outBlob: null, outName: null, state: 'idle'
      };
      items.push(item);
      grid.appendChild(buildCard(item)); // create its result card in the grid
    }
    updateSub();
  }

  /**
   * Build the result card DOM for one queued image (thumbnail, name, format
   * picker, Convert/Download buttons) and wire up its handlers.
   * @param {object} item - queue record created by addFiles()
   * @returns {HTMLElement} the card element (caller appends it to #grid)
   * @sideeffect starts async dimension probing via a hidden Image element
   */
  function buildCard(item) {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="thumb"><img src="${item.thumbUrl}" alt="${escapeHtml(item.name)}" /><button class="rm-btn" data-rm title="${t('card.remove')}" aria-label="${t('card.remove')} ${escapeHtml(item.name)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>
      <div class="body">
        <div class="file-line">
          <span class="file-tag">${t('card.original')}</span>
          <span class="fname" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</span>
        </div>
        <div class="meta" data-meta>—</div>
        <div class="file-line">
          <span class="file-tag">${t('card.converted')}</span>
          <span class="out-name" data-outname></span>
        </div>
        <div class="row">
          <button class="btn btn-primary btn-sm" data-conv>${t('card.convert')}</button>
          <button class="btn btn-ghost btn-sm" data-dl disabled aria-label="${t('card.dl')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0 4-4m-4 4-4-4"/><path d="M5 20h14"/></svg></button>
        </div>
      </div>`;
    // Grab the interactive pieces we just created inside the card.
    const convBtn = card.querySelector('[data-conv]');
    const dlBtn = card.querySelector('[data-dl]');
    const metaEl = card.querySelector('[data-meta]');
    const outEl = card.querySelector('[data-outname]');

    // Probe the image's pixel dimensions by loading it in a hidden <img>.
    // onload fires once the browser has decoded enough to know the size.
    const probe = new Image();
    /** Fill in pixel dimensions once the browser finishes decoding the thumbnail. */
    probe.onload = () => { item.w = probe.naturalWidth; item.h = probe.naturalHeight; metaEl.textContent = `${item.w}×${item.h} · ${fmtSize(item.size)}`; };
    /** Fall back to a byte-size-only label when decoding fails. */
    probe.onerror = () => { metaEl.textContent = fmtSize(item.size); };
    probe.src = item.thumbUrl;

    // Wire up the buttons.
    /** Open the per-image convert dialog so the user can fine-tune this image. */
    convBtn.onclick = () => openConvDialog(item, convBtn, dlBtn, outEl);
    /** Trigger a browser download of the converted blob via a temp anchor + object URL. */
    dlBtn.onclick = () => {
      if (!item.outBlob) return;
      // Same download trick as everywhere else: temp <a> + object URL.
      const a = document.createElement('a');
      a.href = URL.createObjectURL(item.outBlob);
      a.download = item.outName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    };
    /** Remove this image: revoke its object URL, drop it from state, and hide panels when empty. */
    card.querySelector('[data-rm]').onclick = () => {
      URL.revokeObjectURL(item.thumbUrl);
      items = items.filter(i => i !== item);
      card.remove();
      if (!items.length) {
        settings.classList.remove('visible');
        results.classList.remove('visible');
      } else {
        updateSub();
      }
      updateZipBtn();
    };
    return card;
  }

  /**
   * Escape user-controlled text before interpolating it into HTML markup,
   * so a filename containing < or " can't break the page (or inject markup).
   * @param {string} s - raw text
   * @returns {string} HTML-escaped string
   */
  function escapeHtml(s) { return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  /**
   * Format a byte count as a friendly "x.x MB" / "x KB" string.
   * @param {number} b - size in bytes
   * @returns {string}
   */
  function fmtSize(b) { return b > 1048576 ? (b/1048576).toFixed(1)+' MB' : Math.max(1, Math.round(b/1024))+' KB'; }
  /**
   * Strip the extension from a filename ("photo.jpeg" → "photo").
   * @param {string} n - filename
   * @returns {string} filename without its last extension
   */
  function baseName(n) { return n.replace(/\.[^.]+$/, ''); }
  /** Update the "N images loaded" subtitle under the Results heading. */
  function updateSub() {
    resultsSub.textContent = items.length === 1
      ? t('sub.loadedOne', { n: items.length })
      : t('sub.loadedMany', { n: items.length });
  }
  /** Enable the zip button only when at least one image has been converted. */
  function updateZipBtn() {
    zipBtn.disabled = !items.some(i => i.outBlob);
  }

  /* ---------- Settings wiring ---------- */
  // The global settings panel controls: format, resize, quality, background.
  const resizeMode = document.getElementById('resizeMode');
  const resizeValField = document.getElementById('resizeValField');
  const resizeVal = document.getElementById('resizeVal');
  const resizeValLabel = document.getElementById('resizeValLabel');

  /**
   * Shared helper: show/hide the "value" input and relabel it for a resize
   * mode select. Used by both the global panel and the per-image dialog.
   * @param {HTMLSelectElement} modeSel - resize-mode <select>
   * @param {HTMLElement} valField - wrapper element shown/hidden per mode
   * @param {HTMLElement} valLabel - element receiving the mode label
   * @param {HTMLInputElement} valInput - value input reset to a mode default
   */
  function wireResizeFields(modeSel, valField, valLabel, valInput) {
    /**
     * Apply the current mode: hide the value field for 'none', else label it
     * percent/width/height and reset the input to that mode's default.
     */
    const sync = () => {
      const v = modeSel.value;
      valField.style.display = v === 'none' ? 'none' : 'flex';
      valLabel.textContent = v === 'pct' ? t('resize.percent') : v === 'w' ? t('resize.width') : t('resize.height');
      valInput.value = v === 'pct' ? 50 : v === 'w' ? 1200 : 800;
    };
    modeSel.addEventListener('change', sync);
    sync(); // set the initial state
  }
  wireResizeFields(resizeMode, resizeValField, resizeValLabel, resizeVal);
  // Keep the "Quality: 85" label in sync as the slider moves.
  document.getElementById('qualityRange').oninput = e => {
    document.getElementById('qualityVal').textContent = e.target.value;
  };

  /**
   * Collect the current values of all global settings into one object.
   * @returns {{format:string, quality:number, resizeMode:string, resizeVal:number, bg:string}}
   */
  function readSettings() {
    return {
      format: document.getElementById('fmtSel').value,
      quality: +document.getElementById('qualityRange').value,
      resizeMode: resizeMode.value,
      resizeVal: +resizeVal.value || 0,
      bg: document.getElementById('bgColor').value
    };
  }

  /* ---------- Per-image convert dialog ---------- */
  const convDialog = document.getElementById('convDialog');
  const convDialogName = document.getElementById('convDialogName');
  const convDialogClose = document.getElementById('convDialogClose');
  const convDialogCancel = document.getElementById('convDialogCancel');
  const convDialogGo = document.getElementById('convDialogGo');
  const dFmt = document.getElementById('dFmt');
  const dQuality = document.getElementById('dQuality');
  const dQualityVal = document.getElementById('dQualityVal');
  const dResizeMode = document.getElementById('dResizeMode');
  const dResizeValField = document.getElementById('dResizeValField');
  const dResizeVal = document.getElementById('dResizeVal');
  const dResizeValLabel = document.getElementById('dResizeValLabel');
  const dBgColor = document.getElementById('dBgColor');

  wireResizeFields(dResizeMode, dResizeValField, dResizeValLabel, dResizeVal);
  dQuality.oninput = e => { dQualityVal.textContent = e.target.value; };

  // pendingConv remembers which card's Convert button opened the dialog,
  // so the chosen settings are applied to the right image on confirm.
  let pendingConv = null;

  /**
   * Open the per-image convert dialog pre-filled with the global settings.
   * @param {object} item - image being converted
   * @param {HTMLElement} convBtn - its Convert button (kept for post-close reuse)
   * @param {HTMLElement} dlBtn - its download button
   * @param {HTMLElement} outEl - its output-name label
   * @sideeffect stores the target in pendingConv; locks body scroll
   */
  function openConvDialog(item, convBtn, dlBtn, outEl) {
    pendingConv = { item, convBtn, dlBtn, outEl };
    const g = readSettings();
    dFmt.value = g.format;
    dQuality.value = g.quality;
    dQualityVal.textContent = g.quality;
    dResizeMode.value = g.resizeMode;
    dResizeMode.dispatchEvent(new Event('change')); // refresh value field
    dResizeVal.value = g.resizeVal || dResizeVal.value;
    dBgColor.value = g.bg;
    convDialogName.textContent = item.name;
    convDialog.classList.add('open');
    document.body.style.overflow = 'hidden'; // lock background scroll
  }

  /** Close the convert dialog, clear pendingConv, and restore body scroll. */
  function closeConvDialog() {
    convDialog.classList.remove('open');
    pendingConv = null;
    document.body.style.overflow = '';
  }

  /**
   * Read the dialog's fields into the same settings shape as readSettings().
   * @returns {{format:string, quality:number, resizeMode:string, resizeVal:number, bg:string}}
   */
  function readDialogSettings() {
    return {
      format: dFmt.value,
      quality: +dQuality.value,
      resizeMode: dResizeMode.value,
      resizeVal: +dResizeVal.value || 0,
      bg: dBgColor.value
    };
  }

  /** Confirm the dialog: convert pendingConv's image with the chosen settings. */
  convDialogGo.onclick = () => {
    if (!pendingConv) return;
    const s = readDialogSettings();
    const { item, convBtn, dlBtn, outEl } = pendingConv;
    closeConvDialog();
    convertOne(item, s, convBtn, dlBtn, outEl);
  };
  convDialogCancel.onclick = closeConvDialog;
  convDialogClose.onclick = closeConvDialog;
  // Click the dark backdrop (not the panel) or press Escape to dismiss.
  convDialog.addEventListener('click', e => { if (e.target === convDialog) closeConvDialog(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && convDialog.classList.contains('open')) closeConvDialog();
  });

  /* ---------- Conversion ---------- */
  /**
   * Convert one image with ImageMagick WASM: resize, set quality for lossy
   * formats, flatten alpha onto the bg color for opaque formats, then encode
   * to a Blob. Settings come from the dialog for one image or readSettings()
   * when converting all.
   * @param {object} item - queue record (uses its eager .bytes snapshot)
   * @param {{format:string, quality:number, resizeMode:string, resizeVal:number, bg:string}} s - conversion settings
   * @param {HTMLElement} convBtn - Convert button: disabled + spinner during work
   * @param {HTMLElement} dlBtn - download button, unlocked on success
   * @param {HTMLElement} outEl - label showing progress/result
   * @returns {Promise<void>} resolves after success or failure — errors are toasted, not thrown
   */
  async function convertOne(item, s, convBtn, dlBtn, outEl) {
    const targetFmt = s.format;
    convBtn.disabled = true;
    convBtn.innerHTML = '<span class="spinner" style="border-color:rgba(255,255,255,.4);border-top-color:#fff"></span>';
    outEl.textContent = t('card.converting');
    try {
      const engine = await getIM(); // ensure the WASM engine is loaded
      setStatus(true, t('status.converting'));

      // magick-wasm's read() wants raw bytes (Uint8Array) — snapshotted at
      // add time, since the original File's backing store may be gone.
      const bytes = item.bytes;

      // read() uses a callback: the MagickImage only lives inside it, and
      // whatever the callback returns becomes read()'s result. We do all the
      // edits and the encode inside, then hand back a ready-to-save Blob.
      const blob = await engine.read(bytes, async image => {
        // --- Resize (if requested) ---
        const mode = s.resizeMode;
        // item.w/h stay 0 until the <img> probe finishes — resize is skipped if it hasn't.
        if (mode !== 'none' && item.w && item.h) {
          let tw = item.w, th = item.h; // target width/height, start at original
          if (mode === 'pct') { tw = Math.max(1, Math.round(item.w * s.resizeVal / 100)); th = Math.max(1, Math.round(item.h * s.resizeVal / 100)); }
          else if (mode === 'w') { tw = s.resizeVal; th = Math.max(1, Math.round(item.h * tw / item.w)); } // keep aspect ratio
          else { th = s.resizeVal; tw = Math.max(1, Math.round(item.w * th / item.h)); }
          if (tw !== item.w || th !== item.h) image.resize(tw, th);
        }

        // --- Quality setting (only meaningful for lossy formats) ---
        if (['JPEG','WEBP','AVIF'].includes(targetFmt)) image.quality = s.quality;

        // --- Flatten transparency for formats that can't store it ---
        // e.g. JPEG has no alpha channel, so we paint the background color first.
        if (NO_ALPHA.has(targetFmt)) {
          try {
            image.backgroundColor = new MagickColor(s.bg);
            image.alpha(AlphaAction.Remove); // 'remove' flattens alpha onto bg color
          } catch (_) { /* best effort */ }
        }

        // write() hands the encoded bytes to our callback as a Uint8Array;
        // we wrap them in a Blob with the right MIME type for downloading.
        return image.write(targetFmt, data => new Blob([data], { type: MIME[targetFmt] || 'application/octet-stream' }));
      });
      const ext = targetFmt.toLowerCase() === 'jpeg' ? 'jpg' : targetFmt.toLowerCase();
      item.outBlob = blob;
      item.outName = `${baseName(item.name)}.${ext}`;
      updateZipBtn(); // a new converted file may enable the zip button
      outEl.textContent = `${item.outName} · ${fmtSize(blob.size)}`;
      dlBtn.disabled = false; // unlock the download button
      showToast(t('toast.converted', { name: item.name }));
    } catch (err) {
      // Conversion failed — tell the user and leave the button usable.
      console.error(err);
      outEl.textContent = t('card.failed');
      showToast(t('toast.convertFail', { name: item.name }));
    } finally {
      // finally{} always runs — success or failure — so we reset the button.
      convBtn.disabled = false;
      convBtn.textContent = t('card.convert');
      setStatus(false);
    }
  }

  /**
   * "Convert all": run every queued image through convertOne one at a time —
   * sequential so we don't hammer the WASM engine with parallel jobs.
   */
  document.getElementById('convertAllBtn').onclick = async () => {
    const btn = document.getElementById('convertAllBtn');
    btn.disabled = true;
    // Snapshot the global settings once — they apply to every image.
    const s = readSettings();
    for (const item of items) {
      const card = grid.children[items.indexOf(item)];
      const convBtn = card.querySelector('[data-conv]');
      const dlBtn = card.querySelector('[data-dl]');
      const outEl = card.querySelector('[data-outname]');
      await convertOne(item, s, convBtn, dlBtn, outEl);
    }
    btn.disabled = false;
    showToast(t('toast.allDone'));
  };

  /** "Clear all": revoke object URLs, empty the queue/grid, hide panels, scroll to top. */
  document.getElementById('clearBtn').onclick = () => {
    items.forEach(i => URL.revokeObjectURL(i.thumbUrl));
    items = [];
    grid.innerHTML = '';
    settings.classList.remove('visible');
    results.classList.remove('visible');
    updateZipBtn();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /**
   * "Download all (.zip)": pack every converted image into one zip via JSZip
   * and trigger a browser download.
   */
  zipBtn.onclick = async () => {
    const done = items.filter(i => i.outBlob);
    if (!done.length) return;
    zipBtn.disabled = true;
    try {
      const zip = new JSZip();
      done.forEach(i => zip.file(i.outName, i.outBlob));
      const blob = await zip.generateAsync({ type: 'blob' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'converted-images.zip';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      showToast(done.length === 1 ? t('toast.dlOne', { n: done.length }) : t('toast.dlMany', { n: done.length }));
    } catch (err) {
      console.error(err);
      showToast(t('toast.zipFail'));
    } finally {
      updateZipBtn();
    }
  };

  // Build the "Supports: PNG JPEG …" strip at the bottom of the page.
  document.getElementById('formatsStrip').innerHTML =
    t('supports.prefix') + ['PNG','JPEG','WebP','AVIF','GIF','BMP','TIFF','ICO','TGA','SVG','HEIC','PDF','PSD','EXR'].map(f => `<span><b>${f}</b></span>`).join('');

  /* ---------- Theme ---------- */
  const themeToggle = document.getElementById('themeToggle');
  /** Keep the toggle button's label/tooltip in sync with the current theme. */
  function syncThemeLabel() {
    const dark = document.documentElement.dataset.theme === 'dark';
    themeToggle.setAttribute('aria-label', dark ? t('theme.toLight') : t('theme.toDark'));
    themeToggle.setAttribute('title', dark ? t('theme.light') : t('theme.dark'));
  }
  /** Flip light/dark on <html>, persist the choice, and re-sync the label. */
  themeToggle.addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    // Flip the theme attribute on <html>; CSS variables handle the rest.
    document.documentElement.dataset.theme = dark ? 'light' : 'dark';
    // Remember the choice (try/catch because localStorage can fail in private mode).
    try { localStorage.setItem('imageconvert:theme', dark ? 'light' : 'dark'); } catch (e) {}
    syncThemeLabel();
  });
  syncThemeLabel();
