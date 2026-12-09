/* ================================================================
   XSOURCE — APP SCRIPT
   Supabase client + semua logic UI
   ================================================================ */
(() => {
  const $ = (id) => document.getElementById(id);

  /* ===== CONFIG SUPABASE ===== */
  const SUPABASE_URL = 'https://xpnkllfzrqxnlvvpdqyp.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable__6Bl_0pjZXa9v4LDBFUmbw_H3wGT-J8';

  let sb = null;
  let currentUser = null;
  let currentProfile = null;
  let allProfiles = [];
  let allSources = [];
  let roomPage = 1, roomQuery = '';
  const ROOM_PER_PAGE = 6;

  /* ===== INIT SUPABASE ===== */
  function initSupabase() {
    if (!window.supabase || !window.supabase.createClient) {
      console.error('Supabase SDK tidak termuat');
      return false;
    }
    try {
      sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, storageKey: 'xsource-auth' }
      });
      return true;
    } catch (e) { console.error(e); return false; }
  }

  /* ===== TOAST ===== */
  function toast(title, text) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML =
      '<div class="toast-inner">' +
        '<div class="toast-icon"><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg></div>' +
        '<div class="toast-body"><div class="toast-title"></div><div class="toast-text"></div></div>' +
      '</div>';
    t.querySelector('.toast-title').textContent = title;
    t.querySelector('.toast-text').textContent = text;
    $('toastContainer').appendChild(t);
    setTimeout(() => { t.classList.add('hide'); setTimeout(() => t.remove(), 400); }, 3800);
  }

  /* ===== WELCOME ===== */
  function showWelcome(cfg) {
    const ov = $('welcomeOverlay');
    if (!ov || !cfg || !cfg.enabled) return;
    $('welcomeTitle').textContent = cfg.title || 'Saluran jaxxy';
    $('welcomeMessage').textContent = cfg.message || '';
    $('welcomeLink').textContent = cfg.link || '';
    $('welcomeLink').href = cfg.link || '#';
    $('welcomeBtn').href = cfg.link || '#';
    ov.style.display = 'flex';

    const start = performance.now();
    const DUR = 5000;
    let raf = null;
    const hide = () => {
      ov.classList.add('hide');
      if (raf) cancelAnimationFrame(raf);
      setTimeout(() => { ov.style.display = 'none'; }, 600);
    };
    $('welcomeSkip').onclick = hide;
    const tick = (now) => {
      const pct = Math.min(100, ((now - start) / DUR) * 100);
      $('welcomeProgressFill').style.width = pct + '%';
      $('welcomeCountdown').textContent = Math.max(0, Math.ceil((DUR - (now - start)) / 1000)) + 's';
      if (now - start < DUR) raf = requestAnimationFrame(tick);
      else hide();
    };
    raf = requestAnimationFrame(tick);
  }

  /* ===== LOADER ===== */
  function runLoader(cb) {
    let p = 0;
    const t = setInterval(() => {
      p += Math.random() * 8 + 2;
      if (p >= 100) {
        p = 100; clearInterval(t);
        $('progressPercent').textContent = '100%';
        $('progressFill').style.width = '100%';
        setTimeout(() => {
          $('loader').classList.add('hide');
          $('app').classList.add('show');
          if (cb) cb();
        }, 500);
      } else {
        $('progressPercent').textContent = Math.floor(p) + '%';
        $('progressFill').style.width = p + '%';
      }
    }, 120);
  }

  /* ===== CLOCK ===== */
  function updateClock() {
    const d = new Date();
    $('clock').textContent =
      String(d.getHours()).padStart(2, '0') + ':' +
      String(d.getMinutes()).padStart(2, '0') + ':' +
      String(d.getSeconds()).padStart(2, '0');
  }
  setInterval(updateClock, 1000);

  /* ===== AUTH ===== */
  async function initAuth() {
    const { data: { session } } = await sb.auth.getSession();
    if (session) {
      currentUser = session.user;
    } else {
      const { data, error } = await sb.auth.signInAnonymously();
      if (error) { console.warn('Anon:', error.message); return; }
      currentUser = data.user;
    }
    await loadProfile();
  }

  async function loadProfile() {
    if (!currentUser) return;
    const { data } = await sb.from('profiles').select('*').eq('id', currentUser.id).maybeSingle();
    currentProfile = data;
    if (!currentProfile) {
      const uname = 'user_' + currentUser.id.substring(0, 8);
      const { data: ins } = await sb.from('profiles').insert({ id: currentUser.id, username: uname }).select().maybeSingle();
      currentProfile = ins;
    }
    if (currentProfile && currentProfile.is_blocked) {
      toast('Akun Diblokir', 'Akun Anda diblokir. Hubungi owner.');
    }
    renderUserBar();
    renderProfilePage();
    renderRoleItems();
  }

  function renderUserBar() {
    if (currentProfile) {
      $('userName').textContent = currentProfile.username || 'Guest';
      $('userRole').textContent = currentProfile.role || 'Member';
      if (currentProfile.avatar_url) {
        $('userAvatar').innerHTML = '<img src="' + currentProfile.avatar_url + '" alt="">';
      } else {
        $('userAvatar').textContent = (currentProfile.username || '?').charAt(0).toUpperCase();
      }
    } else {
      $('userName').textContent = 'Guest';
      $('userRole').textContent = 'Guest';
      $('userAvatar').textContent = '?';
    }
  }

  function renderProfilePage() {
    const isLogged = !!(currentUser && !currentUser.is_anonymous && currentProfile);
    $('akunGuestPage').classList.toggle('hidden', isLogged);
    $('akunProfilePage').classList.toggle('hidden', !isLogged);
    if (isLogged) {
      $('profileName').textContent = currentProfile.username;
      $('profileRoleBadge').textContent = currentProfile.role || 'Member';
      $('profileBio').textContent = currentProfile.bio || 'Belum ada bio.';
      $('editNama').value = currentProfile.username;
      $('editBio').value = currentProfile.bio || '';
      $('editRole').value = currentProfile.role || 'Member';
      $('statRequest').textContent = currentProfile.stat_request || 0;
      $('statScrape').textContent = currentProfile.stat_scrape || 0;
      $('statRedeem').textContent = currentProfile.stat_redeem || 0;
      const pa = $('profileAvatar');
      if (currentProfile.avatar_url) pa.innerHTML = '<img src="' + currentProfile.avatar_url + '" alt="">';
      else pa.textContent = (currentProfile.username || '?').charAt(0).toUpperCase();
    }
  }

  /* ===== SITE CONFIG ===== */
  async function loadSiteConfig() {
    const { data } = await sb.from('site_config').select('*').eq('id', 1).maybeSingle();
    if (!data) return;
    const b = $('homeBanner');
    if (data.banner_url) {
      if (data.banner_type === 'video') {
        b.innerHTML = '<video src="' + data.banner_url + '" autoplay muted loop playsinline></video>' +
          '<div class="banner-caption"><div class="title">Welcome to Xsource</div><div class="sub">Premium Coding System</div></div>';
      } else {
        b.innerHTML = '<img src="' + data.banner_url + '" alt="Banner">' +
          '<div class="banner-caption"><div class="title">Welcome to Xsource</div><div class="sub">Premium Coding System</div></div>';
      }
    }
    const lc = $('logoCircle');
    if (data.icon_url) {
      if (data.icon_type === 'video') {
        lc.innerHTML = '<video src="' + data.icon_url + '" autoplay muted loop playsinline></video>';
      } else {
        lc.innerHTML = '<img src="' + data.icon_url + '" alt="Icon">';
        $('favicon').href = data.icon_url;
      }
    }
  }

  async function loadWelcomeConfig() {
    const { data } = await sb.from('welcome_config').select('*').eq('id', 1).maybeSingle();
    if (data) showWelcome(data);
  }

  /* ===== NOTIF ===== */
  async function loadHomeNotifs() {
    const { data } = await sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(10);
    const list = $('notifList');
    list.innerHTML = '';
    const items = [
      { title: 'System Update', body: 'Xsource v15 Supabase aktif.' },
      { title: 'Kode Baru Tersedia', body: 'Redeem code baru ditambahkan.' }
    ];
    (data || []).forEach(n => items.push({ title: n.title, body: n.body }));
    items.forEach(n => {
      const d = document.createElement('div');
      d.className = 'notif-item';
      d.innerHTML = '<div class="notif-badge"><svg viewBox="0 0 24 24"><path d="M12 2v20M2 12h20"/></svg></div>' +
        '<div class="notif-body"><div class="notif-title"></div><div class="notif-text"></div></div>';
      d.querySelector('.notif-title').textContent = n.title;
      d.querySelector('.notif-text').textContent = n.body;
      list.appendChild(d);
    });
  }

  /* ===== REDEEM ===== */
  $('redeemForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = $('redeemInput').value.trim();
    const msg = $('redeemMsg');
    msg.classList.remove('ok', 'err');
    if (!code) { msg.textContent = 'Kode wajib.'; msg.classList.add('err'); return; }
    if (!currentUser || currentUser.is_anonymous) { msg.textContent = 'Login dulu.'; msg.classList.add('err'); return; }
    const { data, error } = await sb.rpc('redeem_code', { p_code: code });
    if (error) { msg.textContent = error.message; msg.classList.add('err'); return; }
    if (!data.ok) { msg.textContent = data.error; msg.classList.add('err'); return; }
    msg.textContent = 'Sukses. ' + data.name + ' — ' + data.reward;
    msg.classList.add('ok');
    toast('Redeem Sukses', data.name + ' — ' + data.reward);
    $('redeemInput').value = '';
    currentProfile.stat_redeem = (currentProfile.stat_redeem || 0) + 1;
    await sb.from('profiles').update({ stat_redeem: currentProfile.stat_redeem }).eq('id', currentUser.id);
    renderProfilePage();
  });

  /* ===== REQUEST ===== */
  $('reqSubmit').addEventListener('click', async () => {
    const url = $('reqUrl').value.trim();
    const nama = $('reqNama').value.trim();
    const msg = $('reqMsg');
    msg.classList.remove('ok', 'err');
    if (!url || !nama) { msg.textContent = 'URL & nama wajib.'; msg.classList.add('err'); return; }
    if (!currentUser || currentUser.is_anonymous) { msg.textContent = 'Login dulu.'; msg.classList.add('err'); return; }
    if (currentProfile && currentProfile.is_blocked) { msg.textContent = 'Akun diblokir.'; msg.classList.add('err'); return; }
    const { error } = await sb.from('requests').insert({ user_id: currentUser.id, url, nama });
    if (error) { msg.textContent = error.message; msg.classList.add('err'); return; }
    msg.textContent = 'Terkirim.'; msg.classList.add('ok');
    toast('Request Terkirim', url);
    $('reqUrl').value = ''; $('reqNama').value = '';
    currentProfile.stat_request = (currentProfile.stat_request || 0) + 1;
    currentProfile.stat_scrape = (currentProfile.stat_scrape || 0) + 1;
    await sb.from('profiles').update({
      stat_request: currentProfile.stat_request,
      stat_scrape: currentProfile.stat_scrape
    }).eq('id', currentUser.id);
    renderProfilePage();
  });

  /* ===== STAFF CODE ===== */
  $('staffSubmit').addEventListener('click', async () => {
    const code = $('staffCode').value.trim();
    const msg = $('staffMsg');
    msg.classList.remove('ok', 'err');
    if (code.length !== 5) { msg.textContent = 'Kode 5 digit.'; msg.classList.add('err'); return; }
    if (!currentUser || currentUser.is_anonymous) { msg.textContent = 'Login dulu.'; msg.classList.add('err'); return; }
    const { data } = await sb.from('staff_codes').select('*').eq('code', code).maybeSingle();
    if (!data) { msg.textContent = 'Kode tidak valid.'; msg.classList.add('err'); return; }
    if (data.expires_at && new Date(data.expires_at) < new Date()) { msg.textContent = 'Expired.'; msg.classList.add('err'); return; }
    const { error } = await sb.from('profiles').update({ role: data.role }).eq('id', currentUser.id);
    if (error) { msg.textContent = error.message; msg.classList.add('err'); return; }
    currentProfile.role = data.role;
    msg.textContent = 'Sukses. Role: ' + data.role; msg.classList.add('ok');
    toast('Role', data.role);
    $('staffCode').value = '';
    renderUserBar(); renderProfilePage(); renderRoleItems();
  });

  /* ===== ROOM ===== */
  async function loadSources() {
    const { data } = await sb.from('sources').select('*').order('created_at', { ascending: true });
    allSources = data || [];
    renderRoom();
  }

  function renderRoom() {
    const grid = $('sourceGrid');
    const role = (currentProfile && currentProfile.role) || 'Guest';
    let filtered = allSources.filter(s => !s.required_role || s.required_role === role || role === 'Owner');
    if (roomQuery) {
      const q = roomQuery.toLowerCase();
      filtered = filtered.filter(s =>
        s.name.toLowerCase().includes(q) || s.url.toLowerCase().includes(q)
      );
    }
    const total = Math.max(1, Math.ceil(filtered.length / ROOM_PER_PAGE));
    if (roomPage > total) roomPage = total;
    const start = (roomPage - 1) * ROOM_PER_PAGE;
    const slice = filtered.slice(start, start + ROOM_PER_PAGE);

    grid.innerHTML = '';
    if (!slice.length) {
      grid.innerHTML = '<div class="card" style="grid-column:1/-1"><div class="card-desc" style="text-align:center">Tidak ada source.</div></div>';
    } else {
      slice.forEach((item, i) => {
        const card = document.createElement('div');
        card.className = 'source-card';
        card.style.animationDelay = (i * 0.05) + 's';
        const banner = item.banner_url || 'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=600&q=70';
        const roleTag = item.required_role ? '<div class="source-role-tag">' + item.required_role + '</div>' : '';
        card.innerHTML =
          '<div class="source-banner"><img src="' + banner + '" alt=""></div>' +
          '<div class="source-body">' +
            '<div class="source-name"></div><div class="source-url"></div>' + roleTag +
            '<div class="source-actions">' +
              '<button class="source-btn" data-dl="' + i + '">Download File</button>' +
              '<button class="source-btn ghost' + (item.link ? '' : ' disabled') + '" data-link="' + i + '">' + (item.link ? 'Download Link' : 'Link Tidak Tersedia') + '</button>' +
            '</div>' +
          '</div>';
        card.querySelector('.source-name').textContent = item.name;
        card.querySelector('.source-url').textContent = item.url;
        grid.appendChild(card);
        card.querySelector('[data-dl]').onclick = () => downloadSource(item);
        if (item.link) card.querySelector('[data-link]').onclick = () => window.open(item.link, '_blank');
      });
    }
    $('roomIndicator').textContent = roomPage + ' / ' + total;
    $('roomPrev').disabled = roomPage <= 1;
    $('roomNext').disabled = roomPage >= total;
  }

  function downloadSource(item) {
    const html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>' + item.name + '</title></head><body><h1>' + item.name + '</h1><p>Source dari ' + item.url + '</p></body></html>';
    const blob = new Blob([html], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = item.file_name || 'source.html';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
    toast('Download', item.file_name);
  }

  $('roomSearch').addEventListener('input', e => { roomQuery = e.target.value.trim(); roomPage = 1; renderRoom(); });
  $('roomPrev').onclick = () => { if (roomPage > 1) { roomPage--; renderRoom(); } };
  $('roomNext').onclick = () => { roomPage++; renderRoom(); };

  /* ===== DRAWER + ROLE ITEMS ===== */
  function renderRoleItems() {
    const role = currentProfile ? currentProfile.role : 'Guest';
    const isAdmin = role && (role === 'Staff' || role === 'Admin' || role === 'Owner');
    const isOwner = role === 'Owner';
    const exA = document.querySelector('.drawer-item[data-page-target="admin"]');
    if (isAdmin && !exA) {
      const b = document.createElement('button');
      b.className = 'drawer-item'; b.setAttribute('data-page-target', 'admin');
      b.innerHTML = '<span class="num">8</span><span class="label">Admin Panel</span><span class="badge-admin">ADMIN</span>';
      $('drawerNav').appendChild(b);
      b.onclick = () => navigateTo('admin');
    } else if (!isAdmin && exA) exA.remove();

    const exO = document.querySelector('.drawer-item[data-page-target="owner"]');
    if (isOwner && !exO) {
      const b = document.createElement('button');
      b.className = 'drawer-item'; b.setAttribute('data-page-target', 'owner');
      b.innerHTML = '<span class="num">9</span><span class="label">Owner Panel</span><span class="badge-owner">OWNER</span>';
      $('drawerNav').appendChild(b);
      b.onclick = () => navigateTo('owner');
    } else if (!isOwner && exO) {
      exO.remove();
      const op = document.querySelector('.page[data-page="owner"]');
      if (op && op.classList.contains('active')) navigateTo('home');
    }
  }

  function openDrawer() { $('drawer').classList.add('open'); $('drawerOverlay').classList.add('open'); }
  function closeDrawer() { $('drawer').classList.remove('open'); $('drawerOverlay').classList.remove('open'); }
  $('menuBtn').onclick = openDrawer;
  $('drawerClose').onclick = closeDrawer;
  $('drawerOverlay').onclick = closeDrawer;
  document.querySelectorAll('.menu-trigger').forEach(b => b.onclick = openDrawer);
  document.querySelectorAll('.drawer-item[data-page-target]').forEach(btn => {
    btn.onclick = () => navigateTo(btn.getAttribute('data-page-target'));
  });

  function updateBottomNav(p) {
    const nav = $('bottomNav');
    if (p === 'home' || p === 'gg') nav.classList.add('show'); else nav.classList.remove('show');
    document.querySelectorAll('.bottom-btn').forEach(b => b.classList.toggle('active', b.getAttribute('data-nav') === p));
  }

  function navigateTo(p) {
    document.querySelectorAll('.page').forEach(pg => pg.classList.toggle('active', pg.getAttribute('data-page') === p));
    document.querySelectorAll('.drawer-item[data-page-target]').forEach(b => b.classList.toggle('active', b.getAttribute('data-page-target') === p));
    updateBottomNav(p);
    window.scrollTo({ top: 0 });
    closeDrawer();
    if (p === 'room') loadSources();
    if (p === 'admin') resetPanelView('admin');
    if (p === 'owner') resetPanelView('owner');
  }
  document.querySelectorAll('.bottom-btn').forEach(b => b.onclick = () => navigateTo(b.getAttribute('data-nav')));

  /* ===== PANEL ===== */
  function resetPanelView(prefix) {
    document.querySelectorAll('[data-' + prefix + '-view]').forEach(v => v.classList.remove('active'));
    const menu = prefix === 'admin' ? $('adminMenu') : $('ownerMenu');
    if (menu) menu.style.display = 'grid';
    fillRoleSelects();
    if (prefix === 'owner') {
      loadOwnerRequests();
      loadStaffCodeList();
      loadRedeemCodeList();
      loadDeleteSourceList();
      loadNotifOwnerList();
      loadBannerPreview();
      loadIconPreview();
      loadUsersList();
      $('owStaffCodeAuto').value = randomDigits(5);
    }
  }
  function openPanelView(prefix, view) {
    const menu = prefix === 'admin' ? $('adminMenu') : $('ownerMenu');
    if (menu) menu.style.display = 'none';
    document.querySelectorAll('[data-' + prefix + '-view]').forEach(v => {
      v.classList.toggle('active', v.getAttribute('data-' + prefix + '-view') === view);
    });
  }
  document.querySelectorAll('[data-admin-action]').forEach(b => b.onclick = () => openPanelView('admin', b.getAttribute('data-admin-action')));
  document.querySelectorAll('[data-owner-action]').forEach(b => b.onclick = () => openPanelView('owner', b.getAttribute('data-owner-action')));
  document.querySelectorAll('[data-admin-back]').forEach(b => b.onclick = () => resetPanelView('admin'));
  document.querySelectorAll('[data-owner-back]').forEach(b => b.onclick = () => resetPanelView('owner'));

  function randomDigits(n) { let s = ''; for (let i = 0; i < n; i++) s += Math.floor(Math.random() * 10); return s; }
  function fillRoleSelects() {
    ['adSrcRole', 'owSrcRole'].forEach(id => {
      const sel = $(id); if (!sel) return;
      const cur = sel.value;
      sel.innerHTML = '<option value="">Semua Role</option>';
      ['Member', 'Staff', 'Admin', 'Owner'].forEach(r => {
        const o = document.createElement('option'); o.value = r; o.textContent = r; sel.appendChild(o);
      });
      sel.value = cur || '';
    });
  }

  /* ===== ADMIN ===== */
  let adSrcImageData = null;
  $('adSrcImage').addEventListener('change', e => { adSrcImageData = e.target.files[0] || null; });
  $('adSrcSubmit').onclick = async () => {
    const name = $('adSrcName').value.trim();
    const url = $('adSrcUrl').value.trim();
    const link = $('adSrcLink').value.trim();
    const role = $('adSrcRole').value;
    const msg = $('adSrcMsg');
    msg.classList.remove('ok', 'err');
    if (!name || !url) { msg.textContent = 'Nama & URL wajib.'; msg.classList.add('err'); return; }
    let bannerUrl = '';
    if (adSrcImageData) {
      const ext = adSrcImageData.name.split('.').pop();
      const path = 'src-' + Date.now() + '.' + ext;
      const { error } = await sb.storage.from('source-banners').upload(path, adSrcImageData, { upsert: true });
      if (!error) {
        const { data: u } = sb.storage.from('source-banners').getPublicUrl(path);
        bannerUrl = u.publicUrl;
      }
    }
    const { error } = await sb.from('sources').insert({
      name, url, link, banner_url: bannerUrl,
      file_name: name.toLowerCase().replace(/\s+/g, '-') + '.html',
      required_role: role, created_by: currentUser.id
    });
    if (error) { msg.textContent = error.message; msg.classList.add('err'); return; }
    msg.textContent = 'Source ditambahkan.'; msg.classList.add('ok');
    toast('Source', name);
    $('adSrcName').value = ''; $('adSrcUrl').value = ''; $('adSrcLink').value = ''; $('adSrcRole').value = ''; $('adSrcImage').value = ''; adSrcImageData = null;
  };

  $('adRedeemSubmit').onclick = async () => {
    const name = $('adRedeemName').value.trim() || 'Kode';
    const code = $('adRedeemCode').value.trim().toUpperCase();
    const reward = $('adRedeemReward').value;
    const limit = parseInt($('adRedeemLimit').value) || 0;
    const dur = parseInt($('adRedeemDur').value) || 0;
    const msg = $('adRedeemMsg');
    msg.classList.remove('ok', 'err');
    if (!code) { msg.textContent = 'Kode wajib.'; msg.classList.add('err'); return; }
    const expiresAt = dur > 0 ? new Date(Date.now() + dur * 3600 * 1000).toISOString() : null;
    const { error } = await sb.from('redeem_codes').insert({
      code, name, reward, usage_limit: limit, duration_hours: dur, expires_at: expiresAt, created_by: currentUser.id
    });
    if (error) { msg.textContent = error.message; msg.classList.add('err'); return; }
    msg.textContent = 'Kode tersimpan.'; msg.classList.add('ok');
    toast('Kode Redeem', code + ' → ' + reward);
    $('adRedeemName').value = ''; $('adRedeemCode').value = ''; $('adRedeemLimit').value = '0'; $('adRedeemDur').value = '0';
  };

  /* ===== OWNER: REQUEST ===== */
  async function loadOwnerRequests() {
    const list = $('ownerReqList'); if (!list) return;
    const { data } = await sb.from('requests').select('*').order('created_at', { ascending: false });
    list.innerHTML = '';
    if (!data || !data.length) { list.innerHTML = '<div class="card"><div class="card-desc">Belum ada request.</div></div>'; return; }
    data.forEach(r => {
      const card = document.createElement('div');
      card.className = 'req-card';
      const statusClass = r.status === 'Accepted' ? 'accepted' : (r.status === 'Rejected' ? 'rejected' : 'pending');
      const reason = r.reason ? '<div class="req-reason">Alasan: ' + escapeHtml(r.reason) + '</div>' : '';
      const d = new Date(r.created_at);
      card.innerHTML =
        '<div class="req-head"><div><div class="req-name"></div><div class="req-url"></div><div class="req-time">' +
        String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ' • ' +
        d.getDate() + '/' + (d.getMonth() + 1) + '</div></div>' +
        '<span class="req-status ' + statusClass + '">' + r.status + '</span></div>' +
        reason +
        (r.status === 'Pending' ? '<div class="req-actions"><button class="btn accept" data-accept="' + r.id + '">Terima</button><button class="btn reject" data-reject="' + r.id + '">Tolak</button></div>' : '');
      card.querySelector('.req-name').textContent = r.nama;
      card.querySelector('.req-url').textContent = r.url;
      list.appendChild(card);
    });
    list.querySelectorAll('[data-accept]').forEach(b => b.onclick = () => updateRequest(b.getAttribute('data-accept'), 'Accepted', ''));
    list.querySelectorAll('[data-reject]').forEach(b => b.onclick = () => openReject(b.getAttribute('data-reject')));
  }

  async function updateRequest(id, status, reason) {
    await sb.from('requests').update({ status, reason }).eq('id', id);
    await loadOwnerRequests();
    toast('Request', status);
  }

  let rejectId = null;
  function openReject(id) {
    rejectId = id; $('rejectReason').value = ''; $('rejectMsg').textContent = ''; $('modalReject').classList.add('open');
  }
  $('rejectCancel').onclick = () => { $('modalReject').classList.remove('open'); rejectId = null; };
  $('rejectSubmit').onclick = async () => {
    const r = $('rejectReason').value.trim();
    if (!r) { $('rejectMsg').textContent = 'Alasan wajib.'; $('rejectMsg').classList.add('err'); return; }
    await updateRequest(rejectId, 'Rejected', r);
    $('modalReject').classList.remove('open'); rejectId = null;
  };
  $('modalReject').onclick = e => { if (e.target === $('modalReject')) { $('modalReject').classList.remove('open'); rejectId = null; } };

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ===== OWNER: SOURCE ===== */
  let owSrcImageData = null;
  $('owSrcImage').addEventListener('change', e => { owSrcImageData = e.target.files[0] || null; });
  $('owSrcSubmit').onclick = async () => {
    const name = $('owSrcName').value.trim();
    const url = $('owSrcUrl').value.trim();
    const link = $('owSrcLink').value.trim();
    const role = $('owSrcRole').value;
    const msg = $('owSrcMsg');
    msg.classList.remove('ok', 'err');
    if (!name || !url) { msg.textContent = 'Nama & URL wajib.'; msg.classList.add('err'); return; }
    let bannerUrl = '';
    if (owSrcImageData) {
      const ext = owSrcImageData.name.split('.').pop();
      const path = 'src-' + Date.now() + '.' + ext;
      const { error } = await sb.storage.from('source-banners').upload(path, owSrcImageData, { upsert: true });
      if (!error) {
        const { data: u } = sb.storage.from('source-banners').getPublicUrl(path);
        bannerUrl = u.publicUrl;
      }
    }
    const { error } = await sb.from('sources').insert({
      name, url, link, banner_url: bannerUrl,
      file_name: name.toLowerCase().replace(/\s+/g, '-') + '.html',
      required_role: role, created_by: currentUser.id
    });
    if (error) { msg.textContent = error.message; msg.classList.add('err'); return; }
    msg.textContent = 'Source ditambahkan.'; msg.classList.add('ok');
    toast('Source', name);
    $('owSrcName').value = ''; $('owSrcUrl').value = ''; $('owSrcLink').value = ''; $('owSrcRole').value = ''; $('owSrcImage').value = ''; owSrcImageData = null;
  };

  /* ===== OWNER: STAFF ===== */
  $('owStaffGenerate').onclick = async () => {
    const name = $('owStaffName').value.trim();
    const role = $('owStaffRoleName').value.trim();
    const dur = parseInt($('owStaffDur').value) || 0;
    const msg = $('owStaffMsg');
    msg.classList.remove('ok', 'err');
    if (!name || !role) { msg.textContent = 'Nama & role wajib.'; msg.classList.add('err'); return; }
    const code = randomDigits(5);
    const expiresAt = dur > 0 ? new Date(Date.now() + dur * 3600 * 1000).toISOString() : null;
    const { error } = await sb.from('staff_codes').insert({
      code, name, role, duration_hours: dur, expires_at: expiresAt, created_by: currentUser.id
    });
    if (error) { msg.textContent = error.message; msg.classList.add('err'); return; }
    await sb.from('custom_roles').insert({ name: role, created_by: currentUser.id }).then(() => {});
    msg.textContent = 'Kode ' + code + ' tersimpan.'; msg.classList.add('ok');
    toast('Staff Code', code + ' → ' + name);
    $('owStaffName').value = ''; $('owStaffRoleName').value = ''; $('owStaffDur').value = '0';
    $('owStaffCodeAuto').value = randomDigits(5);
    loadStaffCodeList();
  };

  async function loadStaffCodeList() {
    const list = $('staffCodeList'); if (!list) return;
    const { data } = await sb.from('staff_codes').select('*').order('created_at', { ascending: false });
    list.innerHTML = '';
    if (!data || !data.length) { list.innerHTML = '<div class="card"><div class="card-desc">Belum ada staff code.</div></div>'; return; }
    data.forEach(c => {
      const expired = c.expires_at && new Date(c.expires_at) < new Date();
      const card = document.createElement('div');
      card.className = 'req-card';
      card.innerHTML =
        '<div class="req-head"><div><div class="req-name">' + escapeHtml(c.code) + '</div><div class="req-url">' + escapeHtml(c.name) + '</div></div>' +
        '<span class="req-status ' + (expired ? 'rejected' : 'pending') + '">' + escapeHtml(c.role) + '</span></div>' +
        '<div class="req-meta"><span>Durasi: <b>' + (c.duration_hours || 0) + 'j</b></span>' +
        (c.expires_at ? '<span>Exp: <b>' + new Date(c.expires_at).toLocaleString() + '</b></span>' : '<span>Permanen</span>') + '</div>';
      list.appendChild(card);
    });
  }

  /* ===== OWNER: REDEEM ===== */
  $('owRedeemSubmit').onclick = async () => {
    const name = $('owRedeemName').value.trim() || 'Kode';
    const code = $('owRedeemCode').value.trim().toUpperCase();
    const reward = $('owRedeemReward').value;
    const limit = parseInt($('owRedeemLimit').value) || 0;
    const dur = parseInt($('owRedeemDur').value) || 0;
    const msg = $('owRedeemMsg');
    msg.classList.remove('ok', 'err');
    if (!code) { msg.textContent = 'Kode wajib.'; msg.classList.add('err'); return; }
    const expiresAt = dur > 0 ? new Date(Date.now() + dur * 3600 * 1000).toISOString() : null;
    const { error } = await sb.from('redeem_codes').insert({
      code, name, reward, usage_limit: limit, duration_hours: dur, expires_at: expiresAt, created_by: currentUser.id
    });
    if (error) { msg.textContent = error.message; msg.classList.add('err'); return; }
    msg.textContent = 'Tersimpan.'; msg.classList.add('ok');
    toast('Kode Redeem', code + ' → ' + reward);
    $('owRedeemName').value = ''; $('owRedeemCode').value = ''; $('owRedeemLimit').value = '0'; $('owRedeemDur').value = '0';
    loadRedeemCodeList();
  };

  async function loadRedeemCodeList() {
    const list = $('redeemCodeList'); if (!list) return;
    const { data } = await sb.from('redeem_codes').select('*').order('created_at', { ascending: false });
    list.innerHTML = '';
    if (!data || !data.length) { list.innerHTML = '<div class="card"><div class="card-desc">Belum ada kode.</div></div>'; return; }
    data.forEach(c => {
      const expired = c.expires_at && new Date(c.expires_at) < new Date();
      const limitHit = c.usage_limit > 0 && c.used_count >= c.usage_limit;
      const card = document.createElement('div');
      card.className = 'req-card';
      card.innerHTML =
        '<div class="req-head"><div><div class="req-name">' + escapeHtml(c.code) + '</div><div class="req-url">' + escapeHtml(c.name) + '</div></div>' +
        '<span class="req-status ' + (expired || limitHit ? 'rejected' : 'accepted') + '">' + escapeHtml(c.reward) + '</span></div>' +
        '<div class="req-meta"><span>Dipakai: <b>' + (c.used_count || 0) + (c.usage_limit > 0 ? '/' + c.usage_limit : '/∞') + '</b></span>' +
        (c.expires_at ? '<span>Exp: <b>' + new Date(c.expires_at).toLocaleString() + '</b></span>' : '<span>Permanen</span>') + '</div>';
      list.appendChild(card);
    });
  }

  /* ===== OWNER: DELETE SOURCE ===== */
  async function loadDeleteSourceList() {
    const list = $('deleteSourceList'); if (!list) return;
    const { data } = await sb.from('sources').select('*').eq('is_default', false).order('created_at', { ascending: false });
    list.innerHTML = '';
    if (!data || !data.length) { list.innerHTML = '<div class="card"><div class="card-desc">Belum ada source custom.</div></div>'; return; }
    data.forEach(s => {
      const card = document.createElement('div');
      card.className = 'req-card';
      card.innerHTML =
        '<div class="req-head"><div><div class="req-name"></div><div class="req-url"></div></div>' +
        '<span class="req-status ' + (s.required_role ? 'pending' : 'accepted') + '">' + (s.required_role || 'ALL') + '</span></div>' +
        '<div class="req-actions"><button class="btn-danger" data-del="' + s.id + '">Hapus</button></div>';
      card.querySelector('.req-name').textContent = s.name;
      card.querySelector('.req-url').textContent = s.url;
      list.appendChild(card);
    });
    list.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      const id = b.getAttribute('data-del');
      const { error } = await sb.from('sources').delete().eq('id', id);
      if (error) { toast('Gagal', error.message); return; }
      toast('Dihapus', id);
      loadDeleteSourceList();
      loadSources();
    });
  }

  /* ===== OWNER: NOTIF ===== */
  $('notifAddBtn').onclick = async () => {
    const title = $('notifTitle').value.trim();
    const body = $('notifText').value.trim();
    const msg = $('notifMsg');
    msg.classList.remove('ok', 'err');
    if (!title || !body) { msg.textContent = 'Judul & isi wajib.'; msg.classList.add('err'); return; }
    const { error } = await sb.from('notifications').insert({ title, body, created_by: currentUser.id });
    if (error) { msg.textContent = error.message; msg.classList.add('err'); return; }
    msg.textContent = 'Terkirim.'; msg.classList.add('ok');
    toast(title, body);
    $('notifTitle').value = ''; $('notifText').value = '';
    loadNotifOwnerList();
    loadHomeNotifs();
  };

  async function loadNotifOwnerList() {
    const list = $('notifOwnerList'); if (!list) return;
    const { data } = await sb.from('notifications').select('*').order('created_at', { ascending: false });
    list.innerHTML = '';
    if (!data || !data.length) { list.innerHTML = '<div class="card"><div class="card-desc">Belum ada notif.</div></div>'; return; }
    data.forEach(n => {
      const card = document.createElement('div');
      card.className = 'req-card';
      card.innerHTML = '<div class="req-head"><div><div class="req-name"></div><div class="req-url"></div></div></div>';
      card.querySelector('.req-name').textContent = n.title;
      card.querySelector('.req-url').textContent = n.body;
      list.appendChild(card);
    });
  }

  /* ===== OWNER: BANNER ===== */
  async function loadBannerPreview() {
    const wrap = $('bannerPreview'); if (!wrap) return;
    const { data } = await sb.from('site_config').select('*').eq('id', 1).maybeSingle();
    wrap.innerHTML = '';
    if (!data || !data.banner_url) { wrap.innerHTML = '<div class="card-desc">Belum ada banner.</div>'; return; }
    if (data.banner_type === 'video') {
      wrap.innerHTML = '<video src="' + data.banner_url + '" autoplay muted loop playsinline style="width:100%;border-radius:12px"></video>';
    } else {
      wrap.innerHTML = '<img src="' + data.banner_url + '" alt="Banner" style="width:100%;border-radius:12px">';
    }
  }

  $('bannerUpload').onclick = async () => {
    const f = $('bannerFile').files[0];
    const msg = $('bannerMsg');
    msg.classList.remove('ok', 'err');
    if (!f) { msg.textContent = 'File wajib.'; msg.classList.add('err'); return; }
    const isVideo = f.type.startsWith('video/');
    const isImage = f.type.startsWith('image/');
    if (!isVideo && !isImage) { msg.textContent = 'Harus JPG/PNG/MP4.'; msg.classList.add('err'); return; }
    msg.textContent = 'Upload...';
    const ext = f.name.split('.').pop();
    const path = 'banner-' + Date.now() + '.' + ext;
    const { error: upErr } = await sb.storage.from('banners').upload(path, f, { upsert: true });
    if (upErr) { msg.textContent = upErr.message; msg.classList.add('err'); return; }
    const { data: u } = sb.storage.from('banners').getPublicUrl(path);
    const { error: updErr } = await sb.from('site_config').update({
      banner_url: u.publicUrl,
      banner_type: isVideo ? 'video' : 'image',
      updated_at: new Date().toISOString()
    }).eq('id', 1);
    if (updErr) { msg.textContent = updErr.message; msg.classList.add('err'); return; }
    msg.textContent = 'Tersimpan.'; msg.classList.add('ok');
    toast('Banner', isVideo ? 'Video' : 'Gambar');
    loadBannerPreview(); loadSiteConfig();
  };

  /* ===== OWNER: ICON ===== */
  async function loadIconPreview() {
    const wrap = $('iconPreview'); if (!wrap) return;
    const { data } = await sb.from('site_config').select('*').eq('id', 1).maybeSingle();
    wrap.innerHTML = '';
    if (!data || !data.icon_url) { wrap.innerHTML = '<div class="card-desc">Belum ada icon.</div>'; return; }
    if (data.icon_type === 'video') {
      wrap.innerHTML = '<video src="' + data.icon_url + '" autoplay muted loop playsinline style="width:120px;height:120px;border-radius:50%;object-fit:cover"></video>';
    } else {
      wrap.innerHTML = '<img src="' + data.icon_url + '" alt="Icon" style="width:120px;height:120px;border-radius:50%;object-fit:cover">';
    }
  }

  $('iconUpload').onclick = async () => {
    const f = $('iconFile').files[0];
    const msg = $('iconMsg');
    msg.classList.remove('ok', 'err');
    if (!f) { msg.textContent = 'File wajib.'; msg.classList.add('err'); return; }
    const isVideo = f.type.startsWith('video/');
    const isImage = f.type.startsWith('image/');
    if (!isVideo && !isImage) { msg.textContent = 'Harus JPG/PNG/MP4.'; msg.classList.add('err'); return; }
    msg.textContent = 'Upload...';
    const ext = f.name.split('.').pop();
    const path = 'icon-' + Date.now() + '.' + ext;
    const { error: upErr } = await sb.storage.from('icons').upload(path, f, { upsert: true });
    if (upErr) { msg.textContent = upErr.message; msg.classList.add('err'); return; }
    const { data: u } = sb.storage.from('icons').getPublicUrl(path);
    const { error: updErr } = await sb.from('site_config').update({
      icon_url: u.publicUrl,
      icon_type: isVideo ? 'video' : 'image',
      updated_at: new Date().toISOString()
    }).eq('id', 1);
    if (updErr) { msg.textContent = updErr.message; msg.classList.add('err'); return; }
    msg.textContent = 'Tersimpan.'; msg.classList.add('ok');
    toast('Icon', isVideo ? 'Video' : 'Gambar');
    loadIconPreview(); loadSiteConfig();
  };

  /* ===== OWNER: USERS ===== */
  let userQuery = '';
  async function loadUsersList() {
    const { data } = await sb.from('profiles').select('*').order('created_at', { ascending: false });
    allProfiles = data || [];
    renderUsers();
  }

  function renderUsers() {
    const list = $('usersList'); if (!list) return;
    let filtered = allProfiles;
    if (userQuery) {
      const q = userQuery.toLowerCase();
      filtered = filtered.filter(u =>
        (u.username || '').toLowerCase().includes(q) ||
        (u.role || '').toLowerCase().includes(q)
      );
    }
    list.innerHTML = '';
    if (!filtered.length) { list.innerHTML = '<div class="card"><div class="card-desc">Tidak ada user.</div></div>'; return; }
    filtered.forEach(u => {
      const card = document.createElement('div');
      card.className = 'req-card';
      const isBlocked = u.is_blocked;
      card.innerHTML =
        '<div class="req-head"><div><div class="req-name"></div><div class="req-url"></div></div>' +
        '<span class="req-status ' + (isBlocked ? 'blocked' : 'accepted') + '">' + (isBlocked ? 'BLOCKED' : escapeHtml(u.role || 'Member')) + '</span></div>' +
        '<div class="req-meta"><span>ID: <b>' + u.id.substring(0, 8) + '</b></span>' +
        (isBlocked && u.blocked_reason ? '<span>Alasan: <b>' + escapeHtml(u.blocked_reason) + '</b></span>' : '') + '</div>' +
        '<div class="req-actions">' +
        (isBlocked
          ? '<button class="btn accept" data-unblock="' + u.id + '">Unblock</button>'
          : '<button class="btn reject" data-block="' + u.id + '">Block</button>') +
        '</div>';
      card.querySelector('.req-name').textContent = u.username || '(no name)';
      card.querySelector('.req-url').textContent = 'Role: ' + (u.role || 'Member');
      list.appendChild(card);
    });
    list.querySelectorAll('[data-block]').forEach(b => b.onclick = async () => {
      const id = b.getAttribute('data-block');
      const reason = prompt('Alasan block?', 'Diblokir owner');
      if (reason === null) return;
      const { error } = await sb.from('profiles').update({
        is_blocked: true,
        blocked_reason: reason || 'Diblokir owner',
        blocked_at: new Date().toISOString(),
        blocked_by: currentUser.id
      }).eq('id', id);
      if (error) { toast('Gagal', error.message); return; }
      toast('Diblokir', id.substring(0, 8));
      loadUsersList();
    });
    list.querySelectorAll('[data-unblock]').forEach(b => b.onclick = async () => {
      const id = b.getAttribute('data-unblock');
      const { error } = await sb.from('profiles').update({
        is_blocked: false, blocked_reason: '', blocked_at: null, blocked_by: null
      }).eq('id', id);
      if (error) { toast('Gagal', error.message); return; }
      toast('Unblock', id.substring(0, 8));
      loadUsersList();
    });
  }

  $('userSearch').addEventListener('input', e => { userQuery = e.target.value.trim(); renderUsers(); });

  /* ===== AUTH HANDLERS ===== */
  $('authLogin').onclick = async () => {
    const email = $('authEmail').value.trim();
    const pw = $('authPassword').value;
    const msg = $('authMsg');
    msg.classList.remove('ok', 'err');
    if (!email || !pw) { msg.textContent = 'Email & password wajib.'; msg.classList.add('err'); return; }
    msg.textContent = 'Login...';
    const { data, error } = await sb.auth.signInWithPassword({ email, password: pw });
    if (error) { msg.textContent = error.message; msg.classList.add('err'); return; }
    currentUser = data.user;
    await loadProfile();
    msg.textContent = 'Login sukses.'; msg.classList.add('ok');
    toast('Login', currentProfile ? currentProfile.username : data.user.email);
  };

  $('authRegister').onclick = async () => {
    const email = $('authEmail').value.trim();
    const pw = $('authPassword').value;
    const uname = $('authUsername').value.trim();
    const msg = $('authMsg');
    msg.classList.remove('ok', 'err');
    if (!email || !pw || !uname) { msg.textContent = 'Semua field wajib.'; msg.classList.add('err'); return; }
    if (pw.length < 6) { msg.textContent = 'Password min 6.'; msg.classList.add('err'); return; }
    msg.textContent = 'Daftar...';
    const { data, error } = await sb.auth.signUp({
      email, password: pw, options: { data: { username: uname } }
    });
    if (error) { msg.textContent = error.message; msg.classList.add('err'); return; }
    if (data.user) {
      currentUser = data.user;
      await loadProfile();
      msg.textContent = 'Akun dibuat.'; msg.classList.add('ok');
      toast('Akun Dibuat', uname);
    }
  };

  $('logoutBtn').onclick = async () => {
    await sb.auth.signOut();
    const { data } = await sb.auth.signInAnonymously();
    if (data) currentUser = data.user;
    currentProfile = null;
    await loadProfile();
    toast('Logout', 'Kamu telah keluar.');
  };

  /* ===== AVATAR ===== */
  $('avatarEditBtn').onclick = () => $('avatarFileInput').click();
  $('avatarFileInput').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0];
    if (!f || !currentUser) return;
    if (!f.type.match('image.*')) { toast('Gagal', 'Harus gambar.'); return; }
    const ext = f.name.split('.').pop();
    const path = currentUser.id + '/avatar-' + Date.now() + '.' + ext;
    const { error } = await sb.storage.from('avatars').upload(path, f, { upsert: true });
    if (error) { toast('Upload', error.message); return; }
    const { data } = sb.storage.from('avatars').getPublicUrl(path);
    await sb.from('profiles').update({ avatar_url: data.publicUrl }).eq('id', currentUser.id);
    currentProfile.avatar_url = data.publicUrl;
    renderUserBar(); renderProfilePage();
    toast('Foto', 'Diperbarui.');
    e.target.value = '';
  });

  /* ===== SAVE PROFILE ===== */
  $('profileSave').onclick = async () => {
    if (!currentUser || !currentProfile) return;
    const nama = $('editNama').value.trim();
    if (!nama) { toast('Gagal', 'Nama wajib.'); return; }
    const { error } = await sb.from('profiles').update({
      username: nama, bio: $('editBio').value.trim()
    }).eq('id', currentUser.id);
    if (error) { toast('Gagal', error.message); return; }
    currentProfile.username = nama;
    currentProfile.bio = $('editBio').value.trim();
    renderUserBar(); renderProfilePage();
    toast('Tersimpan', 'Profil diperbarui.');
  };

  /* ===== BOOT ===== */
  async function boot() {
    if (!initSupabase()) {
      $('loader').classList.add('hide');
      $('app').classList.add('show');
      return;
    }
    await initAuth();
    await Promise.all([loadSiteConfig(), loadHomeNotifs(), loadSources()]);
    await loadWelcomeConfig();
    runLoader();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();