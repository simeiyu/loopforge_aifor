export const LIBRARIES = [
  { id: 'talent', name: '人才库', description: '会员服务、专家资源与组织治理' },
  { id: 'review', name: '评审库', description: '标准服务、赛事报名与赛事管理' },
  { id: 'training', name: '教培库', description: '学习、评价及增材制造资源' },
];

export const ENTRIES = [
  { id: 'member', library: 'talent', system: '会员系统', name: '会员端', icon: '👥', sso: true },
  { id: 'expert', library: 'talent', system: '人才库', name: '专家端', icon: '👤', sso: true },
  { id: 'talent-admin', library: 'talent', system: '人才库', name: '管理员端', icon: '⚙️' },
  { id: 'election', library: 'talent', system: '换届系统', name: '换届服务', icon: '🗳️' },
  { id: 'contestant', library: 'review', system: '大学生大赛', name: '参赛者端', icon: '🏆', sso: true },
  { id: 'contest-admin', library: 'review', system: '大学生大赛', name: '赛事管理端', icon: '🎖️' },
  { id: 'standard', library: 'review', system: '标准系统', name: '标准服务', icon: '📋' },
  { id: 'additive', library: 'training', system: '增材制造系统', name: '教培服务', icon: '🧊' },
];

export const DEMO_CODE = '246810';
export const CODE_LIFETIME = 300_000;
export const SEND_INTERVAL = 60_000;
export const MAX_ATTEMPTS = 5;

export const normalizeIdentifier = value => value.trim().toLowerCase();
export const isIdentifier = value => /^(1\d{10}|[^\s@]+@[^\s@]+\.[^\s@]+)$/.test(value);
export const maskPhone = value => /^1\d{10}$/.test(value) ? `${value.slice(0, 3)}****${value.slice(-4)}` : '—';

export const validateCode = (challenge, identifier, code, now) => {
  if (!challenge || challenge.identifier !== identifier) return '请先为当前手机号或邮箱获取验证码。';
  if (challenge.attempts >= MAX_ATTEMPTS) return '尝试次数已达上限，请重新获取验证码。';
  if (now >= challenge.sentAt + CODE_LIFETIME) return '验证码已过期，请重新获取。';
  return code === DEMO_CODE ? '' : '验证码错误，请核对后重试。';
};

export const createAccount = (state, identifier, grants = []) => {
  const existing = state.accounts.find(account => account.identifier === identifier);
  if (existing) return { account: existing, isNew: false };
  const account = { id: globalThis.crypto.randomUUID(), identifier, grants, relations: {}, history: [], read: [] };
  state.accounts.push(account);
  return { account, isNew: true };
};

export const changeRelation = (account, entry, action, timestamp) => {
  if (!account.grants.includes(entry.id)) return false;
  const current = account.relations[entry.id];
  if ((action === 'bind' && current?.active) || (action === 'unbind' && !current?.active)) return false;
  const username = current?.username ?? `演示-${entry.id}`;
  account.relations[entry.id] = { active: action === 'bind', username, phone: maskPhone(account.identifier) };
  account.history.unshift({ entryId: entry.id, system: entry.system, port: entry.name, username, action, timestamp });
  return true;
};

export const getAccess = (account, entry) => {
  if (!account) return 'login';
  if (!account.grants.includes(entry.id)) return 'denied';
  return account.relations[entry.id]?.active && entry.sso ? 'sso' : 'business-login';
};

export const filterHistory = (account, system, action) => account.history.filter(record =>
  (!system || record.system === system) && (!action || record.action === action));

export const countMessages = (messages, account) => messages.filter(message =>
  account.grants.includes(message.entryId) && (message.kind === 'todo' || !account.read.includes(message.id))).length;
