import {
  LIBRARIES, ENTRIES, DEMO_CODE, SEND_INTERVAL, normalizeIdentifier, isIdentifier,
  validateCode, createAccount, changeRelation, getAccess, filterHistory, countMessages,
} from './model.js';

const STORAGE_KEY = 'ai-for-demo-v1';
const PREVIEW_ACCOUNT = 'demo@example.com';
const COWORK_URL = 'meacowork://navigate/app/agents';
const MSG = [
  { id: 'mapping', entryId: 'expert', kind: 'todo', title: '导入字段待确认', text: '7 条记录缺失单位性质，等待确认字段映射。' },
  { id: 'profile', entryId: 'member', kind: 'notice', title: '会员资料维护提醒', text: '请登录会员系统检查资料是否需要更新。' },
  { id: 'schedule', entryId: 'contestant', kind: 'notice', title: '赛事日程更新', text: '最新赛事日程已发布，请前往赛事系统查看。' },
];
const SKILLS = ['公文起草', '会议纪要', '工作总结', '活动策划', '文献导读', '学术润色', '研究选题', '成果摘要'];
const members = [
  ['统一门户', '学会服务，从这里开始', '连接六个业务系统，按身份和授权访问服务。', '', '了解业务服务'],
  ['工匠 App · 小匠 AI', '让学会服务随身可用', '学会资讯、大学生大赛信息等服务延伸至移动端。', 'mobile', '获取小匠AI'],
  ['Cowork 桌面工作台', '用一句话，查询业务数据', '面向学会工作人员，减少反复导表、筛选与统计。', 'query', '获取 Cowork'],
];
const ai = [
  ['从日常办公，到学术工作', '', '公文起草、会议纪要、文献导读等八个场景，登录后进入 Cowork。', 'office', '登录使用'],
  ['把学会服务，带到用户身边', '', '面向会员、学生、专家及企业／高校，提供移动服务。', 'mobile', '获取小匠AI'],
  ['业务数据随问随查', '让日常工作更高效', '用自然语言查询各类会员的数量与占比。示例图为虚构数据。', 'query', '获取 Cowork'],
];
const main = document.querySelector('main');
const header = document.querySelector('#site-header');
const footer = document.querySelector('#site-footer');
const dialog = document.querySelector('#portal-dialog');
const status = document.querySelector('#status');
const state = loadState();
let productTab = 0;
let aiTab = 0;
let messageTab = 'todo';
let auth = { identifier: '', code: '', error: '', outcome: '' };
let challenges = new Map();
let modalTrigger;
let statusTimer;



function loadState() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.accounts)) return saved;
  } catch {}
  return { accounts: [], activeId: '', target: '' };
}

const save = () => {
  try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
};
const current = () => state.accounts.find(account => account.id === state.activeId);
const route = () => location.hash.slice(1) || 'home';
const escapeText = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const link = (target, text, css = '') => `<a class="${css}" href="#${target}">${text}</a>`;
const button = (action, text, css = '', value = '') => `<button type="button" class="${css}" data-action="${action}" data-value="${value}">${text}</button>`;
const brand = `<img src="assets/brand.webp" alt="中国机械工程学会" width="180" height="35"><strong>AI FOR 学会</strong>`;
const messageSource = message => ENTRIES.find(entry => entry.id === message.entryId)?.system;

function go(target) {
  if (dialog.open) dialog.close();
  if (route() === target) render();
  else location.hash = target;
}

function announce(text) {
  status.textContent = text;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { status.textContent = ''; }, 4000);
}

function modal(title, body) {
  modalTrigger = document.activeElement;
  dialog.innerHTML = `<div class="dialog-header"><h2 id="dialog-title">${title}</h2><button type="button" data-action="close" aria-label="关闭">×</button></div>${body}`;
  if (!dialog.open) dialog.showModal();
}
dialog.addEventListener('close', () => modalTrigger?.focus());

function nav(account) {
  const count = account ? countMessages(MSG, account) : 0;
  return `<div class="nav-inner"><a class="brand" href="#home">${brand}</a><nav aria-label="主导航">
    ${link('home', '首页', route() === 'home' ? 'selected' : '')}${link('business', '业务系统')}${link('ai', 'AI智能服务')}
    ${button('product', '工匠APP', 'nav-action', '1')}${button('product', 'Cowork', 'nav-action', '2')}${link('about', '关于平台')}
    </nav><div class="nav-account">${account ? `${link('messages', `待办通知${count ? `<span class="badge">${count}</span>` : ''}`)}${link('account', '我的账号')}${button('logout', '退出', 'text-action')}` : link('login', '统一登录', 'primary')}</div></div>`;
}

function tabs(action, items, active) {
  return `<div class="tabs" aria-label="内容切换">${items.map(([value, name]) => `<button type="button" data-action="${action}" data-value="${value}" aria-pressed="${value === active}">${name}</button>`).join('')}</div>`;
}

function entryCard(entry) {
  return `<article class="entry-card"><span class="entry-icon" aria-hidden="true">${entry.icon}</span><div><h3>${entry.system}</h3><p>${entry.name}</p></div>${button('entry', '进入系统 →', 'text-action', entry.id)}</article>`;
}

function directory(account) {
  return `<section id="business" class="section business"><h2>业务系统一站连接</h2><p class="lead">汇聚学会业务资源，按身份进入所需服务</p><div class="library-grid">${LIBRARIES.map(library => {
    const entries = ENTRIES.filter(entry => entry.library === library.id && (account || !['talent-admin', 'contest-admin', 'election'].includes(entry.id)));
    return `<section class="library ${library.id}"><h3>${link(`library/${library.id}`, library.name)}</h3>${entries.map(entryCard).join('')}</section>`;
  }).join('')}</div><p class="lead">具体服务范围以实际身份权限为准</p></section>`;
}

function productPanel(item, action, href) {
  const [title, subtitle, description, image, label] = item;
  return `<article class="product-panel"><div><h3>${title}</h3>${subtitle ? `<h3>${subtitle}</h3>` : ''}<p>${description}</p>${link(href, action || label, 'text-action')}</div>${image ? `<img src="assets/${image}.webp" alt="${title}界面示意" loading="lazy">` : ''}</article>`;
}

function coworkLink(account) {
  if (!account) return 'coming/cowork';
  return 'cowork';
}

function home(account) {
  return `<div class="hero"><img src="assets/hero.webp" alt="AI FOR 学会正式发布"></div>
    <section id="products" class="section product-area" aria-label="三端产品">
      ${tabs('product', [['0', '统一门户'], ['1', '工匠APP'], ['2', 'Cowork']], String(productTab))}
      ${productPanel(members[productTab], productTab === 0 && account ? '进入业务服务' : productTab === 2 && account ? '进入 Cowork' : '', ['business', 'coming/mobile', coworkLink(account)][productTab])}
      <p class="lead">服务学会管理人员、企业／高校、学生、会员、会士及专家</p>
    </section>
    ${directory(account)}
    <section id="ai" class="section product-area"><h2>让 AI 走进学会服务与日常工作</h2><p class="lead">了解学会智能办公、小匠 AI 和智能问数</p>
      ${tabs('ai-tab', [['0', '智能办公'], ['1', '小匠AI移动服务'], ['2', '智能问数']], String(aiTab))}
      ${productPanel(ai[aiTab], account && aiTab !== 1 ? '进入 Cowork' : '', [account ? 'cowork' : 'login', 'coming/mobile', coworkLink(account)][aiTab])}
      ${account && aiTab === 0 ? `<div class="skill-grid">${SKILLS.map((skill, index) => button('skill', skill, 'outline', String(index))).join('')}</div>` : ''}
    </section>
    <section id="about" class="section about"><h2>对外服务用户，对内提升效率</h2><p class="lead">以 AI 重塑学会运行方式，打通专家、会员、资源，共建开放共生的行业生态。</p>
      <div class="benefits">${['服务更集中', '触达更便捷', '工作更高效'].map((title, index) => `<article><span aria-hidden="true">${['◈', '▣', '✦'][index]}</span><h3>${title}</h3><p>${['统一入口连接业务系统，按角色访问服务。', '工匠 App 把学会资讯和赛事服务带到移动端。', '借助 Cowork 处理办公与学术任务。'][index]}</p></article>`).join('')}</div>
      <div class="about-cta"><strong>从一个入口，连接学会的每一种服务</strong>${link(account ? 'business' : 'login', account ? '进入业务服务' : '统一登录', 'primary')}</div>
    </section>`;
}

function authPage(isRegister) {
  const heading = isRegister ? '注册统一账号' : '统一账号登录';
  return `<section class="auth-layout"><div class="auth-card"><img class="auth-art" src="assets/login.webp" alt="中国机械工程学会：连接机械工程智慧，赋能学会数字化工作"><div class="auth-form">
    <p class="welcome">${isRegister ? '欢迎注册！' : '欢迎登录！'}</p><h1>${heading}</h1>
    ${auth.outcome && isRegister ? `<p role="status" class="success">${auth.outcome}</p>${link('login', '前往登录', 'primary')}` : `<p class="auth-tab">验证码${isRegister ? '注册' : '登录'}</p>
    <form id="auth-form" novalidate><label for="identifier">手机号／邮箱</label><input id="identifier" name="identifier" autocomplete="username" value="${escapeText(auth.identifier)}" placeholder="请输入手机号或邮箱" required>
    <label for="code">验证码</label><div class="code-row"><input id="code" name="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6" value="${escapeText(auth.code)}" placeholder="请输入六位验证码" required>${button('send', '获取验证码', 'outline')}</div>
    <p class="error" role="alert">${escapeText(auth.error)}</p><button class="primary full" type="submit">${isRegister ? '注册' : '登录'}</button></form>
    <p class="demo-hint">演示环境，不会发送短信或邮件。请使用测试标识。${!isRegister ? button('demo', '填入演示账号', 'text-action') : ''}</p>`}
    <div class="auth-links">${link('home', '返回官网首页')}${link(isRegister ? 'login' : 'register', isRegister ? '返回登录' : '立即注册')}</div>
  </div></div></section>`;
}

function accountPage(account) {
  const available = ENTRIES.filter(entry => account.grants.includes(entry.id) || account.relations[entry.id]);
  return `<section class="inner"><h1>我的账号</h1><div class="box"><dl class="summary"><dt>登录标识</dt><dd>${escapeText(account.identifier)}</dd><dt>账号状态</dt><dd>有效</dd></dl></div>
    <h2>业务账号关联</h2><p>${link('history', '绑定与解绑记录 →', 'text-action')}</p>${available.length ? `<div class="table-wrap"><table><thead><tr><th>业务系统</th><th>业务端</th><th>业务账号</th><th>手机号</th><th>状态</th><th>操作</th></tr></thead><tbody>${available.map(entry => {
      const relation = account.relations[entry.id];
      return `<tr><td>${entry.system}</td><td>${entry.name}</td><td>${relation?.active ? escapeText(relation.username) : '—'}</td><td>${relation?.active ? relation.phone : '—'}</td><td>${relation?.active ? '已关联' : relation ? '已解绑' : '待首次登录'}</td><td>${relation?.active ? button('confirm-unbind', '解除关联', 'text-action', entry.id) : button('entry', '前往业务登录', 'text-action', entry.id)}</td></tr>`;
    }).join('')}</tbody></table></div>` : '<p class="box empty">暂无业务账号关联</p>'}
    <p class="demo-hint">仅用于演示：${button('business-register', '模拟业务注册与自动开户', 'text-action')}</p></section>`;
}

function historyRows(account, system = '', action = '') {
  const records = filterHistory(account, system, action);
  if (!records.length) return `<p class="box empty">${account.history.length ? '没有符合条件的记录' : '暂无绑定与解绑记录'}</p>`;
  return `<div class="table-wrap"><table><thead><tr><th>操作时间（北京时间）</th><th>业务系统</th><th>业务端</th><th>业务账号</th><th>操作</th></tr></thead><tbody>${records.map(record => `<tr><td>${new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', dateStyle: 'short', timeStyle: 'medium' }).format(record.timestamp)}</td><td>${record.system}</td><td>${record.port}</td><td>${escapeText(record.username)}</td><td>${record.action === 'bind' ? '绑定' : '解绑'}</td></tr>`).join('')}</tbody></table></div>`;
}

function historyPage(account) {
  const systems = [...new Set(ENTRIES.map(entry => entry.system))];
  return `<section class="inner"><p>${link('account', '← 返回我的账号')}</p><h1>绑定与解绑记录</h1><form id="history-filter" class="filters"><label>业务系统<select name="system"><option value="">全部系统</option>${systems.map(system => `<option>${system}</option>`).join('')}</select></label><label>操作类型<select name="action"><option value="">全部操作</option><option value="bind">绑定</option><option value="unbind">解绑</option></select></label></form><div id="history-results" aria-live="polite">${historyRows(account)}</div></section>`;
}

function messages(account, library = '') {
  const mine = MSG.filter(message => account.grants.includes(message.entryId) && (!library || ENTRIES.find(entry => entry.id === message.entryId)?.library === library));
  const shown = mine.filter(message => message.kind === messageTab);
  return `<section class="inner"><h${library ? '2' : '1'}>待办通知</h${library ? '2' : '1'}>${tabs('msg-tab', [['todo', `待办 ${mine.filter(item => item.kind === 'todo').length}`], ['notice', `通知 ${mine.filter(item => item.kind === 'notice' && !account.read.includes(item.id)).length}`]], messageTab)}
    <div class="message-list">${shown.length ? shown.map(message => `<article><div><h3>${message.title}${message.kind === 'notice' ? ` <small>${account.read.includes(message.id) ? '已读' : '未读'}</small>` : ''}</h3><p>${messageSource(message)} · ${message.text}</p></div>${button('details', '查看详情', 'outline', message.id)}</article>`).join('') : `<p class="box empty">暂无${messageTab === 'todo' ? '待办' : '通知'}</p>`}</div></section>`;
}

function libraryPage(account, slug) {
  const library = LIBRARIES.find(item => item.id === slug);
  if (!library) return missing('找不到该业务库');
  return `<section class="inner ${library.id}"><div class="library-banner"><h1>${library.name}</h1><p>${library.description}</p></div><div class="library-entries">${ENTRIES.filter(entry => entry.library === slug).map(entryCard).join('')}</div></section>${account ? messages(account, slug) : ''}`;
}

function missing(title, message = '') {
  return `<section class="inner"><h1>${title}</h1><p>${message}</p>${link('home', '返回门户首页', 'outline')}</section>`;
}

function render() {
  const page = route();
  const account = current();
  const isAuth = ['login', 'register'].includes(page);
  header.hidden = isAuth;
  header.innerHTML = isAuth ? '' : nav(account);
  footer.innerHTML = `<div class="footer-inner"><a class="brand" href="#home">${brand}</a><p>中国机械工程学会 · 统一服务门户</p><p>本页面为 V1.4 交互原型，不处理真实业务。</p></div>`;
  if (isAuth) main.innerHTML = authPage(page === 'register');
  else if (['home', 'products', 'business', 'ai', 'about'].includes(page)) main.innerHTML = home(account);
  else if (page === 'account' && account) main.innerHTML = accountPage(account);
  else if (page === 'history' && account) main.innerHTML = historyPage(account);
  else if (page === 'messages' && account) main.innerHTML = messages(account);
  else if (page.startsWith('library/')) main.innerHTML = libraryPage(account, page.split('/')[1]);
  else if (page.startsWith('coming/')) {
    const service = { mobile: '小匠 AI 移动服务', cowork: 'Cowork 获取服务', contestant: '大学生大赛参赛者端' }[page.split('/')[1]];
    main.innerHTML = missing('建设中', service ? `${service}尚未开放。` : '该服务尚未开放。');
  }
  else if (page === 'cowork' && account) main.innerHTML = account.identifier === PREVIEW_ACCOUNT
    ? `<section class="inner"><h1>Cowork 桌面工作台</h1><p>需要已安装客户端。</p><a class="primary" href="${COWORK_URL}">打开 Cowork</a></section>` : missing('暂无访问权限', '当前演示账号未开通 Cowork。');
  else if (['account', 'history', 'messages', 'cowork'].includes(page)) {
    state.target = page;
    save();
    go('login');
  } else main.innerHTML = missing('页面不存在');
  if (isAuth) updateCountdown();
}

function updateCountdown() {
  const sender = main.querySelector('[data-action="send"]');
  if (!sender) return;
  const challenge = challenges.get(normalizeIdentifier(main.querySelector('#identifier').value));
  const seconds = challenge ? Math.max(0, Math.ceil((challenge.sentAt + SEND_INTERVAL - Date.now()) / 1000)) : 0;
  sender.disabled = seconds > 0;
  sender.textContent = seconds ? `${seconds} 秒后重发` : '获取验证码';
}

function sendCode() {
  collectAuth();
  const identifier = normalizeIdentifier(auth.identifier);
  if (!isIdentifier(identifier)) return authError('请输入有效的手机号或邮箱。');
  const prior = challenges.get(identifier);
  if (prior && Date.now() < prior.sentAt + SEND_INTERVAL) return;
  challenges.set(identifier, { identifier, sentAt: Date.now(), attempts: 0 });
  auth.code = '';
  authError('');
  main.querySelector('#code').value = '';
  main.querySelector('#code').focus();
  updateCountdown();
  announce(`演示验证码：${DEMO_CODE}，5 分钟内有效。`);
}

function collectAuth() {
  const data = new FormData(main.querySelector('#auth-form'));
  auth.identifier = String(data.get('identifier'));
  auth.code = String(data.get('code'));
}

function authError(text) {
  auth.error = text;
  main.querySelector('.error').textContent = text;
}

function submitAuth(isRegister) {
  collectAuth();
  const identifier = normalizeIdentifier(auth.identifier);
  if (!isIdentifier(identifier)) return authError('请输入有效的手机号或邮箱。');
  const challenge = challenges.get(identifier);
  const problem = validateCode(challenge, identifier, auth.code.trim(), Date.now());
  if (problem) {
    if (challenge) challenge.attempts += 1;
    return authError(problem);
  }
  challenges.delete(identifier);
  auth = { identifier, code: '', error: '', outcome: '' };
  main.querySelector('#code').value = '';
  if (isRegister) {
    const { isNew } = createAccount(state, identifier);
    save();
    auth.outcome = isNew ? '注册成功' : '账号已注册';
    render();
    return;
  }
  if (identifier === PREVIEW_ACCOUNT) {
    const { account } = createAccount(state, identifier, ['member', 'expert', 'contestant']);
    account.grants = ['member', 'expert', 'contestant'];
  }
  const account = state.accounts.find(item => item.identifier === identifier);
  if (!account) return authError('该标识尚未注册，请先注册统一账号。');
  state.activeId = account.id;
  const target = state.target;
  state.target = '';
  save();
  if (target.startsWith('entry/')) {
    go('business');
    setTimeout(() => accessEntry(target.split('/')[1]), 50);
  } else go(target || 'home');
}

function accessEntry(id) {
  const entry = ENTRIES.find(item => item.id === id);
  if (!entry) return;
  const access = getAccess(current(), entry);
  if (access === 'login') {
    state.target = `entry/${id}`;
    save();
    go('login');
  } else if (access === 'denied') {
    modal('暂无访问权限', `<p>当前账号未获「${entry.system} · ${entry.name}」授权。</p><div class="dialog-actions">${button('close', '返回门户', 'outline')}</div>`);
  } else if (access === 'sso' && id !== 'contestant') {
    modal('单点登录演示', `<p>已校验目标业务端和有效关联。正式地址及 SSO 会话尚未接入。</p><div class="dialog-actions">${button('close', '关闭', 'outline')}</div>`);
  } else if (access === 'sso') go('coming/contestant');
  else modal('业务系统登录演示', `<p>${entry.system} · ${entry.name}</p><p>此处模拟业务系统认证成功并静默关联，不收集业务密码。</p><div class="dialog-actions">${button('close', '取消', 'outline')}${button('bind', '模拟登录成功', 'primary', entry.id)}</div>`);
}

function relationship(id, action) {
  const account = current();
  const entry = ENTRIES.find(item => item.id === id);
  if (!account || !entry) return;
  if (changeRelation(account, entry, action, Date.now())) {
    save();
    announce(action === 'bind' ? '业务登录成功，已关联演示账号。' : '已解除关联。');
  }
  dialog.close();
  render();
}

function scrollToPage() {
  const page = route();
  if (['products', 'business', 'ai', 'about'].includes(page)) document.getElementById(page)?.scrollIntoView();
  else window.scrollTo(0, 0);
}

const actions = {
  product: value => {
    productTab = Number(value);
    if (!main.querySelector('#products')) go('products');
    else { render(); document.getElementById('products').scrollIntoView(); main.querySelector(`[data-action="product"][data-value="${value}"]`)?.focus({ preventScroll: true }); }
  },
  'ai-tab': value => { aiTab = Number(value); render(); main.querySelector(`[data-action="ai-tab"][data-value="${value}"]`)?.focus({ preventScroll: true }); },
  'msg-tab': value => { messageTab = value; render(); main.querySelector(`[data-action="msg-tab"][data-value="${value}"]`)?.focus(); },
  close: () => dialog.close(),
  send: sendCode,
  demo: () => { main.querySelector('#identifier').value = PREVIEW_ACCOUNT; sendCode(); },
  entry: accessEntry,
  bind: value => relationship(value, 'bind'),
  unbind: value => relationship(value, 'unbind'),
  'confirm-unbind': value => {
    const entry = ENTRIES.find(item => item.id === value);
    if (entry && current()?.relations[value]?.active) modal('确认解除关联', `<p>解除「${entry.system} · ${entry.name}」的关联？该端不再免登录，其他独立端不受影响。</p><div class="dialog-actions">${button('close', '取消', 'outline')}${button('unbind', '确认解除', 'primary', value)}</div>`);
  },
  logout: () => { state.activeId = ''; state.target = ''; challenges = new Map(); auth = { identifier: '', code: '', error: '', outcome: '' }; save(); go('home'); },
  details: value => {
    const account = current();
    const message = MSG.find(item => item.id === value);
    if (!message || !account?.grants.includes(message.entryId)) return;
    if (message.kind === 'notice' && !account.read.includes(value)) { account.read.push(value); save(); header.innerHTML = nav(account); }
    modal(message.title, `<p>${messageSource(message)}</p><p>状态：${message.kind === 'todo' ? '待处理' : '已读'}</p><p>${message.text}</p><div class="dialog-actions">${button('entry', '前往所属系统', 'primary', message.entryId)}</div>`);
    if (message.kind === 'notice') dialog.addEventListener('close', render, { once: true });
  },
  skill: value => {
    if (current()?.identifier !== PREVIEW_ACCOUNT) return modal('暂无访问权限', '<p>当前账号未开通 Cowork。</p>');
    modal(SKILLS[Number(value)], '<p>正式技能 ID 尚未配置；原型不使用虚构的生产技能 ID。</p><div class="dialog-actions">' + link('cowork', '前往 Cowork', 'primary') + '</div>');
  },
  'business-register': () => modal('模拟业务注册', '<p>模拟会员端上报可信注册事件，重复上报不新增记录。</p><div class="dialog-actions">' + button('auto-bind', '模拟注册回传', 'primary') + '</div>'),
  'auto-bind': () => {
    const account = current();
    if (!account) return;
    if (!account.grants.includes('member')) account.grants.push('member');
    if (!account.relations.member) relationship('member', 'bind');
    else { save(); dialog.close(); announce('重复注册回传未新增关联记录。'); }
  },
};

document.addEventListener('click', event => {
  const control = event.target.closest('[data-action]');
  if (control && Object.hasOwn(actions, control.dataset.action)) actions[control.dataset.action](control.dataset.value);
  else if (dialog.open && event.target.closest('a[href^="#"]')) dialog.close();
});
main.addEventListener('submit', event => {
  event.preventDefault();
  if (event.target.id === 'auth-form') submitAuth(route() === 'register');
});
main.addEventListener('input', event => { if (event.target.id === 'identifier') updateCountdown(); });
main.addEventListener('change', event => {
  const form = event.target.closest('#history-filter');
  const account = current();
  if (!form || !account) return;
  const data = new FormData(form);
  main.querySelector('#history-results').innerHTML = historyRows(account, data.get('system'), data.get('action'));
});
window.addEventListener('hashchange', () => { if (route() === 'register') auth.outcome = ''; render(); scrollToPage(); });
setInterval(updateCountdown, 1000);
render();
scrollToPage();
