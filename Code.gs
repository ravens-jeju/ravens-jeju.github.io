/**
 * 레이븐스 구단 운영실 - 서버 (Google Apps Script)
 * @OnlyCurrentDoc  이 시트만 읽고 쓴다. 이 줄을 지우면 계정의 모든 스프레드시트 권한을 묻는다
 *
 * 처음 한 번: 위쪽 함수 목록에서 "초기설정"을 골라 실행한다. 실행 로그에 창단코드가 나온다.
 * 단장 폰을 잃어버렸을 때: "단장복구코드"를 실행한다.
 *
 * 팀 비밀번호와 기기 열쇠는 원문을 저장하지 않고 해시만 저장한다. 개인 비밀번호는 단장이 조회할 수 있게 암호로 바꿔 저장한다.
 * 권한 검사는 모두 여기(서버)에서 한다. 화면에서 버튼을 숨기는 것은 보안이 아니다.
 */
const TZ = 'Asia/Seoul';
const BAT = ['G','PA','AB','R','H','B1','B2','B3','HR','TB','RBI','SB','CS','SH','SF','BB','IB','HP','SO','DP'];
const PIT = ['G','ERA','W','L','S','HD','IP','H','HR','BB','HP','SO','R','ER'];
const UOPT = { pf: ['슬림','일반','루즈'], ps: ['일반','농군'], cb: ['찍찍이','똑딱이','밴드'], cv: ['일반','일자'], hk: ['O','X'] }, UPAD = ['좌무릎','좌힙','우무릎','우힙','없음']; /* 유니폼 맞출 때 고르는 것 */
const UNI = ['gh','ga','gp','gc','gj'], USIZE = { gh: 'st', ga: 'st', gj: 'st', gp: 'sb', gc: 'sc' };
const TABLES = {
  P: { sheet: '선수', keys: ['id','name','no','pos','pos2','hand','role','st','look','since','mst'],
       heads: ['id','이름','등번호','주포지션','부포지션','투타','직책','상태','외형','가입일','마스터'] },
  G: { sheet: '경기', keys: ['id','date','time','place','opp','kind','rs','ra','memo','addr','end','type','meet','poll','due','fee','off','ha'],
       heads: ['id','날짜','시간','장소','상대','구분','우리점수','상대점수','메모','지번','끝나는시간','유형','모이는시간','참석투표','투표마감일','연습비','취소사유','홈어웨이'] },
  A: { sheet: '참석', keys: ['id','g','p','s','at','arr','why','chk','prev','by'], heads: ['id','경기id','선수id','상태','입력시각','출석시각','사유','감독확인','바꾸기 전','대리출석한 사람'] },
  L: { sheet: '라인업', keys: ['id','json','text','at','by','pub'], heads: ['경기id','자료','읽기용','마지막 저장','저장한 사람','선수에게 보이는 자료'] },
  D: { sheet: '회비', keys: ['id','ym','p','amt','at'], heads: ['id','기간','선수id','금액','입력시각'] },
  M: { sheet: '장부', keys: ['id','date','kind','item','amt','by','del','delby','g'], heads: ['id','날짜','구분','항목','금액','작성자','삭제누른시각','삭제누른사람','연습id'] },
  B: { sheet: '타자기록', keys: ['id','season','name','no'].concat(BAT),
       heads: ['id','시즌','이름','등번호','게임수','타석','타수','득점','안타','1루타','2루타','3루타','홈런','루타','타점','도루','도루자','희타','희비','볼넷','고의4구','사구','삼진','병살'] },
  T: { sheet: '투수기록', keys: ['id','season','name','no'].concat(PIT),
       heads: ['id','시즌','이름','등번호','게임수','방어율','승','패','세','홀드','이닝','피안타','피홈런','볼넷','사구','탈삼진','실점','자책점'] },
  V: { sheet: '기기', keys: ['id','hash','p','st','ua','at','pw'], heads: ['id','열쇠해시','선수id','상태','기기','신청시각','정한비밀번호(암호)'] },
  X: { sheet: '개인비밀번호', keys: ['id','enc','at','hold'], heads: ['선수id','암호','정한시각','다시승인'] },
  C: { sheet: '설정', keys: ['id','val'], heads: ['항목','값'] },
  U: { sheet: '유니폼', keys: ['id','st','sb','sc'].concat(UNI, ['at','ht','wt','pf','ps','cb','cv','qu','hk','um']), heads: ['선수id','상의사이즈','하의사이즈','모자사이즈','홈상의','원정상의','하의','모자','점퍼','입력시각','키','몸무게','바지핏','바지스타일','모자뒤','모자챙','누빔','스파이크고리','기타'] },
  W: { sheet: '빈유니폼', keys: ['id','k','size','no','qty','keep','memo','spot'], heads: ['id','품목','사이즈','등번호','수량','보관자','메모','보관장소'] },
  F: { sheet: '연습비', keys: ['id','g','p','name','amt','st','at','by','ok','okat'], heads: ['id','연습id','선수id','납부한 사람','금액','상태','입금 표시 시각','표시한 사람','확인한 사람','확인 시각'] },
  N: { sheet: '공지투표', keys: ['id','kind','title','text','opts','multi','anon','end','pin','done','by','at','to'], heads: ['id','구분','제목','내용','보기','여러 개','공개 방식','마감일','위에 고정','끝냄','쓴 사람','쓴 시각','공지 대상'] },
  Z: { sheet: '투표답', keys: ['id','n','p','picks','at'], heads: ['id','투표id','선수id','고른 보기','시각'] },
  J: { sheet: 'MVP투표', keys: ['id','g','p','picks','at'], heads: ['id','일정id','투표한 선수id','뽑은 선수id','시각'] },
  S: { sheet: '알림기기', keys: ['id','p','ep','key','auth','off','at','err'], heads: ['기기id','선수id','받는 주소','공개키','비밀값','끈 알림','시각','마지막 오류'] },
  H: { sheet: '보낸알림', keys: ['id','at','n','c'], heads: ['알림','마지막으로 보낸 시각','보낸 기기 수','보낸 횟수'] },
  Q: { sheet: '유니폼주문', keys: ['id','p','name','k','size','no','qty','memo','st','at','ok1','at1','ok2','at2'], heads: ['id','선수id','이름','품목','사이즈','등번호','수량','메모','상태','신청일','주문한 사람','주문일','지급한 사람','지급일'] },
  E: { sheet: '장비', keys: ['id','name','qty','st','keep','date','memo','spot'], heads: ['id','이름','수량','상태','보관자','구입일','메모','보관장소'] },
  O: { sheet: '대여대장', keys: ['id','e','name','p','who','qty','out','due','back','memo','st','ok1','ok2','spot'], heads: ['id','장비id','장비','선수id','팀 밖 사람','수량','빌린날','돌려줄날','반납한날','메모','상태','대여확인자','반납확인자','반납한 곳'] },
  Y: { sheet: '비활동회원', keys: ['id','at','by'], heads: ['선수id','연락한 날','연락한 사람'] },
  I: { sheet: '연락처', keys: ['id','birth','phone','at'], heads: ['선수id','생년월일','휴대번호','입력시각'] },
  K: { sheet: '회칙', keys: ['id','no','ch','title','text','at','by'], heads: ['id','조','장 제목','제목','내용','고친시각','고친 사람'] },
  SP: { sheet: '협회선수', keys: ['id','nm','no','p','how','y','b','t'], heads: ['협회 번호','협회 이름','등번호','선수id','연결','시즌','타자 경기','투수 경기'] },
  SR: { sheet: '협회기록', keys: ['id','y','q','k','ln','g','s','at'], heads: ['id','시즌','협회 번호','종류','리그','경기별','통계','가져온 시각'] },
  SF: { sheet: '협회수비', keys: ['id','y','d','f','a','e','u','at'], heads: ['경기 번호','시즌','날짜','선수별 수비','선수별 출전','팀 실책','모르는 실책','가져온 시각'] },
  R: { sheet: '수정기록', keys: ['id','at','who','cat','text','was','now'], heads: ['id','시각','이름','분류','내용','바꾸기 전','바꾼 뒤'] }
};
const PTYPES = ['연습경기','훈련','타격 연습','수비 연습','투구 연습','체력 훈련','기타'];
const ETYPES = ['회식','회의','단합대회','기타'];
const POS = ['P','C','1B','2B','3B','SS','LF','CF','RF','DH'];

/* ---------- 편집기에서 직접 실행하는 함수 ---------- */
function 초기설정() {
  Object.keys(TABLES).forEach(t => sheet_(t));
  const props = PropertiesService.getScriptProperties();
  pushKeys_(); 알림예약();
  if (props.getProperty('PW')) { console.log('이미 창단했습니다. 단장 폰을 바꿨다면 단장복구코드를 실행하세요.'); return; }
  if (!props.getProperty('SALT')) props.setProperty('SALT', random_());
  const code = random_().slice(0, 8);
  props.setProperty('SETUP', code);
  console.log('창단코드: ' + code + '  (앱을 처음 열 때 한 번만 씁니다)');
  return code;
}
/** 15분마다 보낼 알림이 있는지 본다. 초기설정이 함께 실행한다. 두 번 실행해도 하나만 남는다 */
function 알림예약() {
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === '알림보내기')) ScriptApp.newTrigger('알림보내기').timeBased().everyMinutes(15).create();
}
function 단장복구코드() {
  const code = random_().slice(0, 8);
  CacheService.getScriptCache().put('RECOVER', code, 600);
  console.log('복구코드: ' + code + '  (10분 안에, 한 번만 쓸 수 있습니다)');
  return code;
}

/* ---------- 들어오는 요청 ---------- */
function doGet() { return ContentService.createTextOutput('구단 운영실 서버가 켜져 있습니다.'); }
function doPost(e) {
  let out; forget_();
  try {
    const text = (e && e.postData && e.postData.contents) || '';
    if (text.length > 200000) bad_('보낸 내용이 너무 큽니다.');
    const q = JSON.parse(text);
    out = Object.assign({ ok: true }, handle_(String(q.a || ''), q.d || {}, String(q.t || '')));
  } catch (err) {
    if (err && err.user) out = { ok: false, err: err.message, code: err.code || '' };
    else { console.error(err && err.stack || err); out = { ok: false, err: '서버에서 처리하지 못했습니다. 잠시 뒤 다시 해주세요.' }; }
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
function handle_(a, d, token) {
  if (a === 'hello') { const c = conf_(); return { team: c.name || '', logo: c.logo || '', ready: !!prop_('PW') }; }
  if (a === 'create') return locked_(() => create_(d));
  if (a === 'names') { checkPw_(d.pw); const set = read_('X').map(x => x.id); return { names: read_('P').filter(p => p.st !== '탈퇴').map(p => ({ id: p.id, name: p.name, no: p.no, pw: set.indexOf(p.id) >= 0, m: p.role === '마스터' ? 1 : 0 })) }; }
  if (a === 'join') { const r = locked_(() => join_(d)), who = r.again; delete r.again; if (r.pending) quiet_(() => run_(true)); if (who) quiet_(() => push_([who], 'safe', { t: '다른 기기에서 들어왔습니다', b: (str_(d.ua, 40) || '새 기기') + '에서 내 이름으로 들어왔습니다. 본인이 아니면 단장에게 바로 알려주세요.', g: 'home', k: 'safe' })); return r; }

  const dev = device_(token); DEV = dev;
  const me = read_('P').find(p => p.id === dev.p && p.st !== '탈퇴');
  if (!me) bad_('등록된 선수가 아닙니다.', 'AUTH');
  if (dev.st !== '승인') return { pending: true, name: me.name };
  if (a === 'load' && read_('M').some(gone_)) { try { locked_(sweep_); } catch (err) { console.error(err && err.message); } } /* 못 지웠으면 다음에 지운다. 화면에는 어차피 보내지 않는다 */
  if (a === 'load') { const st = state_(me); st.team.logo = conf_().logo || ''; return { state: st }; } /* 로고는 커서 처음 열 때만 보낸다 */
  if (a === 'log') { /* 회비 납부 내역이 들어 있어 임원진만 본다 */
    if (!staff_(me)) bad_('임원진만 할 수 있습니다.');
    const all = read_('R').filter(x => (!d.c || x.cat === d.c) && (!d.w || x.who === d.w)).reverse(), n = Math.max(0, Math.round(Number(d.skip)) || 0);
    return { log: all.slice(n, n + 300), more: all.length > n + 300 }; /* 오래된 것도 300줄씩 이어서 볼 수 있다 */
  }
  if (a.indexOf('push.') === 0) return pushAct_(a, d, me, dev);
  if (a === 'site.get') return { recs: siteRecs_(d) };
  if (a === 'pw.view') { /* 개인 비밀번호 조회: 단장과 마스터만. 누가 누구 것을 봤는지 먼저 로그에 남기고, 못 남기면 보여주지 않는다 */
    if (!boss_(me)) bad_('단장과 마스터만 볼 수 있습니다.');
    return locked_(() => { const p = need_('P', d.p), pw = myPw_(p.id); if (p.role === '마스터') bad_('마스터 계정의 비밀번호는 조회하지 않습니다.'); if (!pw) bad_('아직 개인 비밀번호를 정하지 않았습니다.'); log_(me.name, '설정·입장', '개인 비밀번호 조회: ' + p.name); return { pw: pw }; });
  }
  const fn = Object.prototype.hasOwnProperty.call(ACTIONS, a) && ACTIONS[a];
  if (!fn) bad_('알 수 없는 요청입니다.');
  if (fn.level === 'boss' && !boss_(me)) bad_('단장만 할 수 있습니다.');
  if (fn.level === 'staff' && !staff_(me)) bad_('임원진만 할 수 있습니다.');
  locked_(() => {
    if (a.indexOf('ledger.') === 0) sweep_();
    d.me = me.id;
    const tb = { rule: ['K'], ledger: ['M'], fee: ['F'], due: ['D'], vote: ['A','L','F'], arrive: ['A'], attend: ['A','F'] }[a.split('.')[0]], keep = tb ? tb.map(read_) : null, was = snap_(a, d); /* 회칙, 장부, 투표, 출석은 로그 없이 바뀌지 않는다 */
    fn.run(d, me);
    /* 저장은 이미 끝났으므로, 기록을 남기다 생긴 오류로 저장이 실패했다고 알리지 않는다 */
    try { const t = logText(a, d, was, snap_(a, d), about_(a, d, me, was)); if (t) log_(me.name, t[0], t[1], t[2], t[3]); } catch (err) {
      console.error(err && err.stack || err);
      if (tb) { tb.forEach((t, i) => writeAll_(t, keep[i])); bad_('로그를 남기지 못해 ' + ({ K: '회칙을', A: '참석을' }[tb[0]] || '장부를') + ' 바꾸지 않았습니다. 다시 해주세요.'); }
    }
  });
  const done = { state: state_(read_('P').find(x => x.id === me.id) || me) }; /* 방금 직책이 바뀌었을 수 있다. 잠금을 푼 뒤에 모아 다른 사람이 기다리는 시간을 줄인다 */
  quiet_(() => tell_(a, d, me)); /* 저장은 끝났으므로 알림을 못 보내도 저장은 실패로 알리지 않는다 */
  return done;
}

/* ---------- 입장과 기기 승인 ---------- */
function create_(d) {
  if (prop_('PW')) bad_('이미 창단한 구단입니다.');
  guard_();
  const code = prop_('SETUP');
  if (!code || String(d.code || '').trim() !== code) { failed_(); bad_('창단코드가 맞지 않습니다.'); }
  const pw = newPw_(d.pw), my = myNew_(d.my), all = read_('P'), nm = str_(d.name, 20, true), was = all.find(x => x.name === nm && x.role !== '마스터');
  if (all.length) { all.forEach(x => { if (x.role === '단장') x.role = '선수'; x.mst = ''; }); writeAll_('P', all.filter(x => x.role !== '마스터')); writeAll_('V', []); writeAll_('X', []); writeAll_('S', []); } /* 열쇠가 새로 생겨 전의 기기와 개인 비밀번호는 쓸 수 없다 */
  const p = was ? Object.assign(was, { role: '단장', st: '활동', no: back_(d.no) }) : { id: id_('p'), name: str_(d.name, 20, true), no: back_(d.no), pos: 'P', pos2: '', hand: '우투우타', role: '단장', st: '활동', look: '0000000', since: '' };
  put_('P', p); put_('X', { id: p.id, enc: seal_(my), at: now_() });
  put_('C', { id: 'name', val: str_(d.team, 30, true) });
  if (!conf_().season) put_('C', { id: 'season', val: 'auto' });
  PropertiesService.getScriptProperties().setProperty('PW', hash_(pw)).deleteProperty('SETUP');
  return { token: newDevice_(p.id, '승인', d.ua) };
}
function join_(d) {
  checkPw_(d.pw);
  const p = read_('P').find(x => x.id === d.p && x.st !== '탈퇴');
  if (!p) bad_('명단에 없는 이름입니다. 임원진에게 등록을 부탁하세요.');
  const how = conf_().approve || 'first', before = read_('X').find(x => x.id === p.id), known = !!before && !before.hold; /* first: 승인받은 적이 있는 선수는 개인 비밀번호가 맞으면 다시 승인받지 않는다. 인터넷 기록을 지우면 열쇠가 사라지기 때문이다. 임원진과, 기기를 내보낸 선수는 승인받는다 */
  let st = !staff_(p) && (how === 'off' || (how === 'first' && known)) ? '승인' : '대기', fresh = '';
  /* 개인 비밀번호가 있으면 맞아야 하고, 없으면 지금 정한다. 처음 정한 것은 기기가 승인될 때 저장해, 남의 이름으로 먼저 정해 두는 일을 막는다 */
  if (!d.code) { const had = myPw_(p.id); if (had) { if (String(d.my || '') !== had) { failed_(); bad_('개인 비밀번호가 맞지 않습니다. 잊었으면 단장에게 물어보세요.'); } } else fresh = seal_(myNew_(d.my)); }
  if (d.code) {
    const cache = CacheService.getScriptCache(), code = cache.get('RECOVER');
    if (p.role !== '단장' || !code || String(d.code).trim() !== code) { failed_(); bad_('복구코드가 맞지 않습니다.'); }
    cache.remove('RECOVER'); st = '승인';
  }
  const mine = read_('V').filter(v => v.p === p.id && v.st === '대기');
  if (st === '대기' && mine.length >= 3) bad_('승인을 기다리는 신청이 이미 3건 있습니다. 임원진에게 알려주세요.');
  if (fresh && st === '승인') { put_('X', { id: p.id, enc: fresh, at: now_() }); fresh = ''; }
  const token = newDevice_(p.id, st, d.ua, fresh);
  log_(p.name, '설정·입장', (st === '대기' ? '입장 신청' : '새 기기로 입장') + ' (' + (str_(d.ua, 40) || '기기 모름') + ')');
  if (st === '승인') { /* 지워진 폰의 열쇠가 쌓이지 않게 한 사람에 다섯 대까지만 둔다 */
    const l = read_('V').filter(v => v.p === p.id && v.st === '승인'), old = l.slice(0, Math.max(0, l.length - 5)).map(v => v.id); if (old.length) { drop_('V', v => old.indexOf(v.id) >= 0); drop_('S', x => old.indexOf(x.id) >= 0); }
  }
  return { token: token, pending: st === '대기', again: st === '승인' && !d.code && known ? p.id : '' };
}
function newDevice_(pid, st, ua, pw) {
  const token = random_() + random_();
  put_('V', { id: id_('v'), hash: hash_(token), p: pid, st: st, ua: str_(ua, 40), at: now_(), pw: pw || '' });
  return token;
}
function device_(token) {
  if (!/^[0-9a-f]{64}$/.test(token)) bad_('다시 입장해 주세요.', 'AUTH');
  const h = hash_(token), v = read_('V').find(x => x.hash === h);
  if (!v) bad_('다시 입장해 주세요.', 'AUTH');
  return v;
}
function guard_() {
  if (Number(CacheService.getScriptCache().get('FAIL') || 0) >= 10) bad_('비밀번호를 여러 번 틀려 10분 동안 새 입장을 막았습니다.');
}
function failed_() {
  const c = CacheService.getScriptCache();
  c.put('FAIL', String(Number(c.get('FAIL') || 0) + 1), 600);
}
function checkPw_(pw) {
  if (!prop_('PW')) bad_('아직 창단 전입니다.');
  guard_();
  if (hash_(String(pw || '')) !== prop_('PW')) { failed_(); bad_('비밀번호가 맞지 않습니다.'); }
}
/* 개인 비밀번호: 단장이 조회할 수 있어야 하므로 해시가 아니라 되돌릴 수 있는 암호로 적는다. 열쇠(SALT)는 시트가 아니라 스크립트 속성에 있어 시트만 봐서는 알 수 없다 */
const stream_ = (n, len) => { let o = ''; for (let i = 0; o.length < len * 2; i++) o += hash_('pw|' + n + '|' + i); return o; };
function seal_(v) { const n = random_().slice(0, 16), k = stream_(n, v.length); return n + '.' + v.split('').map((c, i) => ('0' + (c.charCodeAt(0) ^ parseInt(k.slice(i * 2, i * 2 + 2), 16)).toString(16)).slice(-2)).join(''); }
function unseal_(t) { const a = String(t).split('.'), x = a[1] || '', k = stream_(a[0], x.length / 2); let o = ''; for (let i = 0; i < x.length; i += 2) o += String.fromCharCode(parseInt(x.slice(i, i + 2), 16) ^ parseInt(k.slice(i, i + 2), 16)); return o; }
const myPw_ = pid => { const x = read_('X').find(y => y.id === pid); return x ? unseal_(x.enc) : ''; };
function myNew_(v) { const pw = String(v || ''); if (!/^[!-~]{6,20}$/.test(pw)) bad_('개인 비밀번호는 영문, 숫자, 기호로 6자에서 20자까지 정해주세요.'); return pw; }
function newPw_(v) {
  const pw = String(v || '');
  if (pw.length < 6 || pw.length > 40) bad_('비밀번호는 6자 이상으로 정해주세요.');
  return pw;
}

/* 시작한 연습. 갑자기 나온 선수가 뒤늦게 참석으로 바꿀 수 있게, 시작한 뒤에는 투표 마감과 감독 확인을 따지지 않는다 */
const begun_ = g => g.kind === '연습' && (g.date < today_() || (g.date === today_() && (g.rs !== '' || (!!g.time && now_().slice(11) >= g.time))));
/* 끝난 연습도 7일 동안은 본인이 참석으로 바꿀 수 있다 */
const cameLate_ = g => g.kind === '연습' && !g.off && (new Date(today_() + 'T00:00:00Z') - new Date(g.date + 'T00:00:00Z')) / 864e5 <= 7;
/* 임원진이 확인하기 전의 입금 표시를 지운다 */
function feeDrop_(id) { const o = read_('F').some(x => x.id === id && x.st === '확인중'); if (o) drop_('F', x => x.id === id); return o ? 1 : 0; }

/* ---------- 할 수 있는 일과 필요한 권한 ---------- */
const ACTIONS = {
  'vote': { level: 'all', run: (d, me) => {
    const g = need_('G', d.g), p = need_('P', d.p); if (p.role === '마스터') bad_('마스터 계정은 투표하지 않습니다.'); if (g.off) bad_('취소된 일정입니다.');
    if (!staff_(me)) {
      if (p.id !== me.id) bad_('본인 참석만 바꿀 수 있습니다.');
      if (conf_().appVote === 'off') bad_('참석 투표는 밴드에서 받고 있습니다.');
      if (g.date < today_() && !(d.s === '참석' && cameLate_(g))) bad_(g.kind === '연습' ? '지난 연습은 7일 안에 참석으로만 바꿀 수 있습니다. 그 밖에는 임원진에게 말해 주세요.' : '지난 경기는 바꿀 수 없습니다.');
    }
    if (g.poll === 'off') bad_('참석 투표를 받지 않는 일정입니다.');
    const id = g.id + '|' + p.id, now = read_('A').find(x => x.id === id);
    if (!staff_(me) && now && (now.s === '지각' || now.arr)) bad_('출석을 누른 뒤에는 임원진만 바꿀 수 있습니다.');
    if (d.s === '지각' && !staff_(me)) bad_('지각은 임원진만 체크할 수 있습니다.');
    if (d.s === '지각' && g.date > today_()) bad_('지각은 일정 당일부터 체크할 수 있습니다.');
    /* 라인업이 있는 일정은 경기 전 금요일 밤 12시에 투표를 마감한다. 그 뒤에 본인 답을 바꾸면 사유를 적어야 하고, 감독(임원진)이 확인할 때까지 라인업에서 빠진다 */
    const own = p.id === me.id, late = own && match_(g) && today_() > due_(g) && !(now && now.arr) && !begun_(g); d.out = 0;
    d.late = late ? 1 : 0; if (late && !d.s) bad_('투표가 마감된 뒤에는 답을 지울 수 없습니다.');
    if (late && !str_(d.why, 40)) bad_('투표가 마감됐습니다. 긴급한 사유를 적어주세요.');
    if (own && (late || (d.s !== '참석' && d.s !== '지각'))) d.out = benchOut_(g.id, p.id) ? 1 : 0;
    const why = late || d.s === '불참' || d.s === '미정' ? str_(d.why, 40) : own && !staff_(me) && g.date < today_() && (!now || now.s !== d.s) ? '연습이 끝난 뒤 바꿈' : '';
    if (!why && !staff_(me) && (d.s === '불참' || d.s === '미정')) bad_(d.s + ' 사유를 적어주세요.'); if (d.s) one_(d.s, ['참석','지각','불참','미정']);
    d.fx = d.s === '참석' || d.s === '지각' ? 0 : feeDrop_(id); /* 참석하지 않으면 연습비도 내지 않는다 */
    if (!d.s) return drop_('A', x => x.id === id);
    put_('A', { id: id, g: g.id, p: p.id, s: one_(d.s, ['참석','지각','불참','미정']), at: now_(), arr: now && (d.s === '참석' || d.s === '지각') ? now.arr : '', by: d.s !== '참석' && d.s !== '지각' ? '' : now && now.arr ? now.by : staff_(me) && (own ? g.date < today_() : g.date <= today_()) ? me.name : '', why: why || (now && now.s === d.s ? now.why : ''),
      chk: late ? '확인필요' : '', prev: late ? (now && now.chk === '확인필요' ? now.prev : now ? now.s : '') : '' });
  } },
  'vote.ok': { level: 'staff', run: (d, me) => {
    const a = need_('A', d.g + '|' + d.p); if (a.chk !== '확인필요') bad_('확인할 것이 없습니다. 이미 확인했습니다.');
    put_('A', Object.assign(a, { chk: me.name }));
  } },
  /** 출석: 당일 0시 1분부터 본인은 정상출석, 임원진은 다른 선수의 대리출석을 누른다. 폰 시계가 아니라 서버 시각을 적고, 모이는 시간과 견줘 참석과 지각을 가른다 */
  'arrive': { level: 'all', run: (d, me) => {
    const g = need_('G', d.g), p = need_('P', d.p), t = now_(), hm = t.slice(11), min = v => Number(v.slice(0, 2)) * 60 + Number(v.slice(3)); if (p.role === '마스터') bad_('마스터 계정은 출석하지 않습니다.'); if (g.off) bad_('취소된 일정입니다.');
    if (!staff_(me) && p.id !== me.id) bad_('대리출석은 임원진만 할 수 있습니다.');
    if (g.kind === '행사') bad_('출석은 경기와 연습에서만 누릅니다.');
    if (g.date !== t.slice(0, 10)) bad_('출석은 일정 당일에만 누를 수 있습니다.');
    const id = g.id + '|' + p.id, old = read_('A').find(x => x.id === id), meet = g.meet || g.time;
    if (old && old.arr) bad_('이미 출석했습니다.');
    if (min(hm) < 1) bad_('출석은 당일 0시 1분부터 누를 수 있습니다.');
    if (p.id === me.id && conf_().appVote !== 'off' && g.poll !== 'off' && !(old && (old.s === '참석' || old.s === '지각'))) bad_('먼저 참석으로 답해 주세요.');
    if (g.time && min(hm) >= (g.end ? min(g.end) : min(g.time) + 180)) bad_('일정이 끝났습니다. 임원진이 출석 체크에서 고칠 수 있습니다.');
    put_('A', { id: id, g: g.id, p: p.id, s: meet && min(hm) > min(meet) ? '지각' : '참석', at: t, arr: hm, why: old && old.chk ? old.why : '', chk: old ? old.chk : '', prev: old ? old.prev : '', by: p.id === me.id ? '' : me.name });
  } },
  'look': { level: 'all', run: (d, me) => {
    if (d.p !== me.id) bad_('본인 캐릭터만 꾸밀 수 있습니다.');
    if (!/^[0-9]{7,8}$/.test(d.look)) bad_('꾸미기 값이 잘못됐습니다.');
    put_('P', Object.assign(need_('P', me.id), { look: d.look }));
  } },
  /** 기록 넣기: 선수는 본인 것만, 임원진은 누구 것이나. 같은 시즌의 같은 선수 줄은 바꾼다 */
  'rec.put': { level: 'all', run: (d, me) => {
    const t = d.kind === 'pit' ? 'T' : 'B', keys = d.kind === 'pit' ? PIT : BAT, season = String(d.season);
    if (!/^\d{4}$/.test(season)) bad_('시즌은 네 자리 연도로 적어주세요.');
    const rows = read_(t), ps = read_('P');
    list_(d.rows, 80).forEach(r => {
      const o = recRow_(r, keys, season);
      if (!staff_(me) && (o.name !== me.name || String(o.no) !== String(me.no))) bad_('본인 기록만 넣을 수 있습니다.');
      let i = rows.findIndex(x => x.id === o.id); if (i < 0 && ps.filter(p => p.name === o.name).length < 2) { const same = rows.filter(x => x.season === season && x.name === o.name); if (same.length === 1) i = rows.indexOf(same[0]); }
      if (i < 0) rows.push(o); else rows[i] = o;
    });
    writeAll_(t, rows);
  } },
  'attend.bulk': { level: 'staff', run: (d, me) => {
    const g = need_('G', d.g), ids = list_(d.ids, 80), ok = read_('P').filter(p => p.role !== '마스터').map(p => p.id), rows = read_('A'); if (g.off) bad_('취소된 일정입니다.');
    const s = one_(d.s, ['참석','불참','미정']);
    ids.filter(i => ok.indexOf(i) >= 0).forEach(p => {
      const id = g.id + '|' + p, row = { id: id, g: g.id, p: p, s: s, at: now_(), arr: '', by: s === '참석' && g.date < today_() ? me.name : '' }, i = rows.findIndex(x => x.id === id);
      if (i >= 0 && (rows[i].s === '지각' || rows[i].arr) && s === '참석') return; /* 밴드 명단을 다시 넣어도 지각과 도착 시각은 남긴다 */
      if (i < 0) rows.push(row); else rows[i] = row; if (s !== '참석') feeDrop_(id);
    });
    writeAll_('A', rows);
  } },
  'player.save': { level: 'staff', run: (d, me) => {
    const all = read_('P'), old = all.find(p => p.id === d.id); if (d.id === 'master' || (old && old.role === '마스터')) bad_('마스터 계정은 구단 설정에서 다룹니다.');
    let role = old ? old.role : '선수';
    if (boss_(me) && !(old && old.role === '단장')) role = one_(d.role || role, TITLES);
    if (old && old.role === '단장' && !boss_(me)) bad_('단장 정보는 단장만 고칠 수 있습니다.');
    if (old && old.mst === 'Y' && !boss_(me)) bad_('마스터의 정보는 단장과 마스터만 고칠 수 있습니다.');
    const name = str_(d.name, 20, true), no = back_(d.no), st = role === '단장' ? '활동' : one_(d.st || '활동', ['활동','휴식','탈퇴']), here = all.filter(p => p.id !== d.id && p.st !== '탈퇴' && p.role !== '마스터');
    if (st !== '탈퇴' && here.length >= 80) bad_('선수는 80명까지 등록할 수 있습니다.');
    if (st !== '탈퇴' && here.some(p => p.name === name && String(p.no) === String(no))) bad_('이름과 등번호가 같은 선수가 이미 있습니다.');
    if (old && (old.name !== name || String(old.no) !== String(no))) renameRec_(old, name, no); /* 기록은 이름과 등번호로 이어지므로 함께 바꾼다 */
    put_('P', { id: okId_(d.id), name: name, no: no, pos: one_(d.pos, POS),
      pos2: one_(d.pos2 || '', POS.concat(['','IF','OF'])), hand: str_(d.hand, 10), role: role,
      st: st, look: old ? old.look : /^[0-9]{7,8}$/.test(d.look) ? d.look : '0000000', since: d.since ? date_(d.since) : '', mst: old && st !== '탈퇴' ? old.mst || '' : '' });
    if (st === '탈퇴') { read_('G').filter(g => g.date >= today_() && g.rs === '').forEach(g => { benchOut_(g.id, d.id); drop_('A', x => x.g === g.id && x.p === d.id); }); /* 남은 일정의 참석과 라인업에서 뺀다 */
      drop_('S', v => v.p === d.id); drop_('V', v => v.p === d.id); drop_('I', x => x.id === d.id); drop_('Y', x => x.id === d.id); drop_('X', x => x.id === d.id); } /* 탈퇴하면 기기와 연락처를 지운다 */
  } },
  /* 비가 오거나 해서 열지 못한 일정은 지우지 않고 취소로 표시한다. 출석률, 경기 순번, 할 일에서 빠진다 */
  'game.off': { level: 'staff', run: d => { const n = need_('G', d.id), why = str_(d.why, 40); if (why && n.rs !== '') bad_('결과를 적은 경기는 취소로 표시할 수 없습니다. 점수를 먼저 지워주세요.'); put_('G', Object.assign(n, { off: why })); } },
  'game.save': { level: 'staff', run: d => {
    const old = read_('G').find(x => x.id === d.id), date = date_(d.date), due = old && old.due && old.date === date ? old.due : dueFor_(date, today_());
    const hm = v => /^\d{2}:\d{2}$/.test(v) ? v : '', kind = one_(d.kind, ['리그','친선','연습','행사']), pr = kind === '연습', ev = kind === '행사', type = pr ? one_(d.type || '훈련', PTYPES) : ev ? one_(d.type || '기타', ETYPES) : '';
    const match = !ev && (!pr || type === '연습경기'), time = hm(d.time), end = hm(d.end), meet = hm(d.meet); /* 상대와 점수는 경기와 연습경기에만 있다 */
    if (read_('F').some(x => x.g === d.id) && !(pr && Number(d.fee))) bad_('연습비를 낸 사람이 있어 종류를 바꾸거나 연습비를 없앨 수 없습니다. 연습비 입금을 먼저 지워주세요.');
    d.moved = old && old.rs === '' && !old.off && date >= today_() && ['date','time','meet','place'].some(k => String(old[k] || '') !== String(k === 'date' ? date : k === 'time' ? time : k === 'meet' ? meet : str_(d.place, 40))) && read_('A').some(x => x.g === old.id) ? 1 : 0; /* 답한 사람이 있는 일정이 바뀌면 모두에게 알린다 */
    d.n = 0; if (old && d.re && old.date !== date && old.rs === '') { d.n = read_('A').filter(x => x.g === old.id).length; if (d.n) drop_('A', x => x.g === old.id); } /* 날짜가 바뀌면 참석 답을 다시 받는다 */
    if (time && end && end <= time) bad_('끝나는 시간이 시작 시간보다 늦어야 합니다.');
    if (time && meet && meet > time) bad_('모이는 시간이 시작 시간보다 늦습니다.');
    put_('G', { id: okId_(d.id), date: date, due: match ? due : '', time: time, end: end, meet: meet, place: str_(d.place, 40), addr: str_(d.addr, 60), kind: kind, type: type,
      opp: match || ev || type === '기타' ? str_(d.opp, 40, ev ? type === '기타' : type !== '연습경기') : '', poll: ev && d.poll === 'off' ? 'off' : '', rs: match ? score_(d.rs) : '', ra: match ? score_(d.ra) : '', memo: str_(d.memo, 200), fee: pr && Number(d.fee) ? num_(d.fee, 1000000) : '', off: old ? old.off : '', ha: match ? one_(d.ha || '', ['','홈','어웨이']) : '' });
  } },
  'game.del': { level: 'staff', run: d => { need_('G', d.id); if (read_('F').some(x => x.g === d.id) || read_('M').some(m => m.g === d.id && !m.del)) bad_('연습비 내역이 있는 연습은 지울 수 없습니다. 연습비 입금과 출금을 먼저 지워주세요.'); drop_('G', x => x.id === d.id); drop_('A', x => x.g === d.id); drop_('L', x => x.id === d.id); drop_('J', x => x.g === d.id); } },
  /* 라인업은 고칠 때마다 저장되지만 임원진만 본다. 작성완료를 누르면 그때의 라인업이 pub 에 담겨 선수에게 보이고 알림이 간다 */
  'lineup.save': { level: 'staff', run: (d, me) => { const l = lineIn_(d), o = read_('L').find(x => x.id === d.g) || {}; put_('L', { id: d.g, json: JSON.stringify(l), text: str_(d.text, 600), at: now_(), by: me.name, pub: o.pub || '' }); } },
  'lineup.done': { level: 'staff', run: (d, me) => {
    const l = lineIn_(d), o = read_('L').find(x => x.id === d.g) || {}, was = pub_(o), g = need_('G', d.g);
    if (g.off || g.rs !== '' || g.date < today_()) bad_('다가오는 경기의 라인업만 완료할 수 있습니다.');
    if (!l.order.length) bad_('타순이 비어 있습니다. 먼저 라인업을 짜주세요.');
    if (was && JSON.stringify([was.pos, was.order]) === JSON.stringify([l.pos, l.order])) bad_('이미 완료한 라인업과 같습니다.');
    const at = now_(); put_('L', { id: d.g, json: JSON.stringify(l), text: str_(d.text, 600), at: at, by: me.name, pub: JSON.stringify({ pos: l.pos, order: l.order, at: at, by: me.name, p: me.id, n: (was ? Number(was.n) || 0 : 0) + 1 }) });
  } },
  'due.set': { level: 'staff', run: d => {
    need_('P', d.p);
    if (!/^\d{4}-(Y|H1|H2)$/.test(d.ym)) bad_('회비 기간이 잘못됐습니다.');
    const id = d.ym + '|' + d.p, y = d.ym.slice(0, 5), other = d.ym.slice(5) === 'Y' ? ['H1','H2'] : ['Y'];
    if (!d.amt) return drop_('D', x => x.id === id);
    if (read_('D').some(x => x.p === d.p && other.indexOf(x.ym.replace(y, '')) >= 0)) bad_('연회비와 반기 회비를 함께 표시할 수 없습니다. 먼저 표시한 것을 지워주세요.');
    put_('D', { id: id, ym: d.ym, p: d.p, amt: num_(d.amt, 100000000), at: now_() });
  } },
  /* 장부: 지우면 2일 동안 '삭제(대기중)'으로 남고 계산에서는 바로 빠진다. 2일이 지나면 sweep_ 가 지운다 */
  'ledger.save': { level: 'staff', run: (d, me) => {
    const old = read_('M').find(x => x.id === d.id); if (old && old.del) bad_('삭제 대기 중인 내역입니다. 되돌린 뒤에 고쳐 주세요.');
    put_('M', { id: okId_(d.id), date: date_(d.date), kind: one_(d.kind, ['수입','지출']), item: str_(d.item, 60, true), amt: num_(d.amt, 1000000000), by: me.name, del: '', delby: '', g: old ? old.g : d.g ? need_('G', d.g).id : '' });
  } },
  /** 연습비: 참석한 선수가 입금했다고 누르면 '확인중', 임원진이 확인하면 '확인'이 되고 장부 수입에 들어간다. 낸 사람과 확인한 사람의 이름을 함께 남긴다 */
  'fee.pay': { level: 'all', run: (d, me) => {
    const n = need_('G', d.g), id = n.id + '|' + me.id, a = read_('A').find(x => x.id === id); d.p = me.id;
    if (n.off) bad_('취소된 일정입니다.'); if (!Number(n.fee)) bad_('연습비가 없는 일정입니다.'); if (!a || (a.s !== '참석' && a.s !== '지각')) bad_('참석한 연습의 연습비만 낼 수 있습니다.'); if (read_('F').some(x => x.id === id)) bad_('이미 입금했다고 표시했습니다.');
    put_('F', { id: id, g: n.id, p: me.id, name: me.name, amt: Number(n.fee), st: '확인중', at: now_(), by: me.name, ok: '', okat: '' });
  } },
  'fee.ok': { level: 'staff', run: (d, me) => {
    const n = need_('G', d.g), all = read_('F'), ps = read_('P'), done = [], came = {}; let no = 0; read_('A').forEach(a => { if (a.g === n.id && (a.s === '참석' || a.s === '지각')) came[a.p] = 1; });
    list_(d.ids, 80).forEach(pid => { const p = ps.find(x => x.id === pid), id = n.id + '|' + pid; let o = all.find(x => x.id === id); if (!p || (o && o.st === '확인')) return; if (!came[pid]) { no++; return; } /* 불참한 선수에게는 연습비를 받지 않는다 */
      if (!o) { if (!Number(n.fee)) bad_('연습비가 없는 일정입니다.'); all.push(o = { id: id, g: n.id, p: pid, name: p.name, amt: Number(n.fee), at: now_(), by: me.name }); }
      o.st = '확인'; o.ok = me.name; o.okat = now_(); done.push(o); });
    if (!done.length) bad_(no ? '참석한 선수의 연습비만 확인할 수 있습니다. 갑자기 나온 선수는 출석 체크에서 먼저 참석으로 바꿔주세요.' : '확인할 연습비가 없습니다. 이미 확인했습니다.'); d.n = done.length; d.names = done.map(o => o.name); d.sum = done.reduce((t, o) => t + Number(o.amt), 0); writeAll_('F', all);
  } },
  'fee.no': { level: 'all', run: (d, me) => { const o = need_('F', d.g + '|' + d.p); if (!staff_(me) && !(o.p === me.id && o.st === '확인중')) bad_('확인하기 전의 본인 표시만 지울 수 있습니다.'); drop_('F', x => x.id === o.id); } },
  'ledger.del': { level: 'staff', run: (d, me) => { const m = need_('M', d.id); if (m.del) bad_('이미 삭제 대기 중입니다.'); put_('M', Object.assign(m, { del: now_(), delby: me.name })); } },
  'ledger.undo': { level: 'staff', run: d => { const m = need_('M', d.id); if (!m.del) bad_('삭제 대기 중인 내역이 아닙니다.'); put_('M', Object.assign(m, { del: '', delby: '' })); } },
  /** 유니폼: 사이즈는 본인도 적고, 받았는지는 임원진만 표시한다 */
  'uni.save': { level: 'all', run: (d, me) => {
    const p = need_('P', d.id), s = staff_(me), old = read_('U').find(u => u.id === p.id) || {};
    if (!s && p.id !== me.id) bad_('본인 사이즈만 적을 수 있습니다.');
    const o = { id: p.id, st: str_(d.st, 10), sb: str_(d.sb, 10), sc: str_(d.sc, 10), at: now_() };
    const body = (v, a, b, n) => { if (v == null || v === '') return ''; const x = num_(v, b); if (x < a) bad_(n + '를 확인해 주세요.'); return x; }; o.ht = body(d.ht, 100, 230, '키'); o.wt = body(d.wt, 30, 250, '몸무게');
    Object.keys(UOPT).forEach(k => { o[k] = one_(d[k] || '', [''].concat(UOPT[k])); }); o.um = str_(d.um, 60);
    const pad = String(d.qu || '').split(',').filter(Boolean); if (pad.some(x => UPAD.indexOf(x) < 0)) bad_('누빔을 확인해 주세요.'); o.qu = pad.indexOf('없음') >= 0 ? '없음' : UPAD.filter(x => pad.indexOf(x) >= 0).join(',');
    UNI.forEach(k => { o[k] = s ? (d[k] ? 'Y' : '') : old[k] || ''; });
    put_('U', o);
  } },
  'uni.items': { level: 'staff', run: d => { const l = list_(d.items, 5); put_('C', { id: 'uni', val: UNI.filter(k => l.indexOf(k) >= 0).join(',') || bad_('품목을 하나는 골라주세요.') }); } },
  'spare.save': { level: 'staff', run: d => {
    const id = okId_(d.id), all = read_('W'); if (all.length >= 200 && !all.some(w => w.id === id)) bad_('빈 유니폼은 200줄까지 적을 수 있습니다.');
    const qty = num_(d.qty, 999); if (!qty) bad_('수량은 1개 이상이어야 합니다.');
    put_('W', { id: id, k: one_(d.k, UNI), size: str_(d.size, 10), no: d.no === '' || d.no == null ? '' : num_(d.no, 999), qty: qty, keep: str_(d.keep, 20), spot: str_(d.spot, 40), memo: str_(d.memo, 100) });
  } },
  'spare.del': { level: 'staff', run: d => drop_('W', x => x.id === d.id) },
  /** 빈 유니폼을 선수에게 준다. 재고를 하나 줄이고 그 선수의 품목을 받음으로 바꾼다 */
  'spare.give': { level: 'staff', run: d => {
    const w = need_('W', d.id), p = need_('P', d.p), u = read_('U').find(x => x.id === p.id) || { id: p.id }, z = USIZE[w.k];
    if (u[w.k]) bad_('이미 받은 품목입니다.');
    u[w.k] = 'Y'; if (!u[z]) u[z] = w.size; u.at = now_(); put_('U', u);
    if (Number(w.qty) > 1) put_('W', Object.assign(w, { qty: Number(w.qty) - 1 })); else drop_('W', x => x.id === w.id);
  } },
  /* 비활동회원 체크: 임원진이 연락했다고 표시한다. 선수에게는 보내지 않는다 */
  'ghost.mark': { level: 'staff', run: (d, me) => { const p = need_('P', d.p); if (d.on) put_('Y', { id: p.id, at: today_(), by: me.name }); else drop_('Y', x => x.id === p.id); } },
  /** 공지와 투표: 임원진이 올리고 모두 읽고 답한다. 보기는 줄바꿈으로 나눠 한 칸에 적는다 */
  'post.save': { level: 'staff', run: (d, me) => {
    const all = read_('N'), old = all.find(x => x.id === d.id), kind = old ? old.kind : one_(d.kind, ['공지','투표']), poll = kind === '투표', used = poll && old && read_('Z').some(z => z.n === old.id);
    if (!old && all.length >= 300) bad_('글은 300개까지 올릴 수 있습니다. 오래된 글을 지워주세요.');
    const opts = poll ? list_(d.opts, 8).map(x => str_(x, 30).replace(/\n/g, ' ')).filter(Boolean) : [], key = opts.join('\n'), anon = poll ? one_(d.anon || '', ['','Y','P']) : '', multi = poll && d.multi ? 'Y' : '', end = d.end ? date_(d.end) : '';
    const ok = read_('P').map(p => p.id), to = poll || !d.to ? '' : d.to === '임원진' ? '임원진' : String(d.to).split(',').filter((x, i, l) => ok.indexOf(x) >= 0 && l.indexOf(x) === i).join(',') || bad_('공지 받을 선수를 골라주세요.'); /* 공지 대상: 빈칸이면 전체 */
    if (poll && opts.length < 2) bad_('보기를 2개 이상 적어주세요.'); if (new Set(opts).size !== opts.length) bad_('같은 보기가 두 번 들어 있습니다.');
    if (used && (key !== old.opts || anon !== old.anon || multi !== old.multi)) bad_('이미 답한 사람이 있어 보기, 여러 개 고르기, 공개 방식은 바꿀 수 없습니다.');
    if (end && end < today_() && !(old && old.end === end)) bad_((poll ? '마감일' : '공지 기한') + '이 지난 날짜입니다.');
    d.again = !poll && old && d.again ? 1 : 0; if (d.again) drop_('H', h => h.id === 'post|' + d.id); if (d.mute && !old) put_('H', { id: 'post|' + okId_(d.id), at: now_(), n: '', c: 9 }); /* 일정 취소와 함께 올린 공지. 취소 알림이 따로 간다 */ if (d.again) drop_('Z', z => z.n === old.id); /* 다시 알리기: 확인한 기록을 비우면 대상에게 알림이 다시 뜬다 */
    if (!poll && (!old || d.again)) put_('Z', { id: d.id + '|' + me.id, n: d.id, p: me.id, picks: '0', at: now_() }); /* 쓴 사람에게는 알리지 않는다 */
    put_('N', { to: to, id: okId_(d.id), kind: kind, title: str_(d.title, 60, true), text: str_(d.text, 1500), opts: key, multi: multi, anon: anon, end: end, pin: d.pin ? 'Y' : '', done: old && old.end === end ? old.done : '', by: old ? old.by : me.name, at: old ? old.at : now_() });
  } },
  'post.del': { level: 'staff', run: d => { need_('N', d.id); drop_('N', x => x.id === d.id); drop_('Z', z => z.n === d.id); } },
  'post.close': { level: 'staff', run: d => { const n = need_('N', d.id); if (n.done) bad_(n.kind === '투표' ? '이미 끝난 투표입니다.' : '이미 내린 공지입니다.'); put_('N', Object.assign(n, { done: 'Y' })); } },
  /* 공지를 확인했다고 적는다. 확인한 시각은 투표답 시트에 남는다 */
  'post.read': { level: 'all', run: (d, me) => { const n = need_('N', d.id), id = n.id + '|' + me.id; if (n.kind !== '공지' || !forMe_(n, me)) bad_('받은 공지가 아닙니다.'); if (!read_('Z').some(z => z.id === id)) put_('Z', { id: id, n: n.id, p: me.id, picks: '0', at: now_() }); } },
  'post.vote': { level: 'all', run: (d, me) => {
    if (me.role === '마스터') bad_('마스터 계정은 투표하지 않습니다.');
    const n = need_('N', d.id), len = n.opts.split('\n').length; if (n.kind !== '투표') bad_('투표가 아닙니다.'); if (n.done || (n.end && n.end < today_())) bad_('끝난 투표입니다.');
    const raw = list_(d.picks, 8).map(Number); if (raw.some(i => !(i >= 0 && i < len && i % 1 === 0))) bad_('없는 보기입니다.'); const picks = raw.filter((i, k) => raw.indexOf(i) === k).sort(); if (!n.multi && picks.length > 1) bad_('하나만 고를 수 있습니다.');
    d.picks = picks; const id = n.id + '|' + me.id; if (!picks.length) return drop_('Z', z => z.id === id); put_('Z', { id: id, n: n.id, p: me.id, picks: picks.join(','), at: now_() });
  } },
  /** MVP: 경기가 끝난 때부터 24시간 동안 활동 선수 한 사람이 그 경기에 참석한 선수를 두 명까지 뽑는다. 본인은 뽑을 수 없다 */
  'mvp.vote': { level: 'all', run: (d, me) => {
    const g = need_('G', d.g), picks = (Array.isArray(d.picks) ? d.picks : []).map(String).filter((x, i, l) => l.indexOf(x) === i); if (me.st !== '활동') bad_('활동 중인 선수만 투표할 수 있습니다.');
    if (!mvpOk_(g)) bad_('MVP를 뽑지 않는 일정입니다.'); if (!mvpOpen_(g)) bad_(min_(now_()) < mvpEnd_(g) ? '경기가 끝난 뒤에 뽑을 수 있습니다.' : 'MVP 투표가 마감됐습니다.');
    if (picks.length > 2) bad_('두 명까지 뽑을 수 있습니다.'); if (picks.indexOf(me.id) >= 0) bad_('본인은 뽑을 수 없습니다.');
    const came = came_(g.id); if (picks.some(p => !came[p])) bad_('그 경기에 참석한 선수만 뽑을 수 있습니다.');
    const id = g.id + '|' + me.id; if (!picks.length) return drop_('J', x => x.id === id); put_('J', { id: id, g: g.id, p: me.id, picks: picks.join(','), at: now_() });
  } },
  /** 새 유니폼 주문: 신청 → 주문중 → 지급완료. 선수는 본인 것만 신청하고, 단계는 임원진이 넘긴다 */
  'order.save': { level: 'all', run: (d, me) => {
    const p = need_('P', d.p), all = read_('Q'); if (!staff_(me) && p.id !== me.id) bad_('본인 유니폼만 신청할 수 있습니다.');
    if (!list_(d.rows, 5).length) bad_('품목을 골라주세요.'); if (all.length > 900) bad_('주문이 너무 많습니다. 지급이 끝난 주문을 지워주세요.');
    const no = d.no === '' || d.no == null ? '' : num_(d.no, 999), memo = str_(d.memo, 60);
    const add = d.rows.map(x => { const k = one_(x.k, UNI), qty = num_(x.qty, 20); if (!qty) bad_('수량은 1개 이상이어야 합니다.'); if (all.some(o => o.p === p.id && o.k === k && o.st !== '지급완료')) bad_('이미 신청한 품목이 있습니다. 먼저 신청한 것을 확인해 주세요.');
      return { id: okId_(x.id), p: p.id, name: p.name, k: k, size: str_(x.size, 10, true), no: k === 'gh' || k === 'ga' || k === 'gj' ? no : '', qty: qty, memo: memo, st: '신청', at: today_() }; });
    if (new Set(add.map(o => o.k)).size !== add.length || add.some(o => all.some(x => x.id === o.id))) bad_('같은 품목이 두 번 들어 있습니다.');
    writeAll_('Q', all.concat(add));
  } },
  'order.all': { level: 'staff', run: d => {
    const all = read_('Q'), us = read_('U'), it = (conf_().uni || 'gh,ga,gp,gc').split(','), add = [];
    read_('P').filter(p => p.st === '활동').forEach(p => { const u = us.find(x => x.id === p.id) || {}; it.forEach(k => { const z = u[USIZE[k]]; if (z && !u[k] && !all.some(o => o.p === p.id && o.k === k && o.st !== '지급완료')) add.push({ id: id_('q'), p: p.id, name: p.name, k: k, size: z, no: k === 'gh' || k === 'ga' || k === 'gj' ? p.no : '', qty: 1, memo: '', st: '신청', at: today_() }); }); });
    d.n = add.length; if (!add.length) bad_('신청할 것이 없습니다. 모두 받았거나 이미 신청했거나, 사이즈를 안 적었습니다.');
    writeAll_('Q', all.concat(add));
  } },
  'order.next': { level: 'staff', run: (d, me) => {
    const ids = list_(d.ids, 500), to = one_(d.to, ['주문중','지급완료']), all = read_('Q'), us = read_('U'), hit = all.filter(o => ids.indexOf(o.id) >= 0); if (!hit.length) bad_('이미 지워졌거나 없는 주문입니다.');
    hit.forEach(o => {
      if (o.st !== (to === '주문중' ? '신청' : '주문중')) bad_('다른 임원진이 먼저 처리했습니다. 화면을 다시 확인해 주세요.');
      o.st = to; if (to === '주문중') { o.ok1 = me.name; o.at1 = today_(); return; }
      o.ok2 = me.name; o.at2 = today_(); let u = us.find(x => x.id === o.p); if (!u) us.push(u = { id: o.p }); u[o.k] = 'Y'; if (!u[USIZE[o.k]]) u[USIZE[o.k]] = o.size; u.at = now_(); /* 지급하면 선수별 현황에도 받음으로 표시한다 */
    });
    writeAll_('Q', all); if (to === '지급완료') writeAll_('U', us);
  } },
  'order.del': { level: 'all', run: (d, me) => { const o = need_('Q', list_(d.ids, 1)[0]); if (!staff_(me) && !(o.p === me.id && o.st === '신청')) bad_('주문하기 전의 본인 신청만 취소할 수 있습니다.'); drop_('Q', x => x.id === o.id); } },
  'gear.save': { level: 'staff', run: d => {
    const id = okId_(d.id), all = read_('E'); if (all.length >= 200 && !all.some(e => e.id === id)) bad_('장비는 200가지까지 적을 수 있습니다.');
    put_('E', { id: id, name: str_(d.name, 40, true), qty: num_(d.qty, 9999), st: one_(d.st, ['좋음','수리 필요','교체 필요','요청중']), keep: str_(d.keep, 20), spot: str_(d.spot, 40), date: d.date ? date_(d.date) : '', memo: str_(d.memo, 100) });
  } },
  'gear.del': { level: 'staff', run: d => { if (read_('O').some(o => o.e === d.id && o.st !== '반납완료')) bad_('빌려 간 사람이 있는 장비입니다. 반납을 먼저 눌러주세요.'); drop_('E', x => x.id === d.id); } },
  /** 대여대장: 적으면 확인중 → 임원진이 확인하면 대여중 → 반납을 누르면 반납 확인중 → 임원진이 확인하면 반납완료. 확인한 사람의 이름을 남긴다 */
  'loan.save': { level: 'all', run: (d, me) => {
    const id = okId_(d.id), s = staff_(me), all = read_('O'), old = all.find(o => o.id === id), e = need_('E', d.e);
    if (!s && old) bad_('적은 내용은 임원진만 고칠 수 있습니다.');
    if (!s && d.p !== me.id) bad_('본인 이름으로만 빌릴 수 있습니다.');
    if (d.p) need_('P', d.p);
    const o = { id: id, e: e.id, name: e.name, p: d.p || '', who: d.p ? '' : str_(d.who, 20, true), qty: num_(d.qty, 9999), out: date_(d.out), due: d.due ? date_(d.due) : '', memo: str_(d.memo, 100), st: old ? old.st : '확인중', back: old ? old.back : '', ok1: old ? old.ok1 : '', ok2: old ? old.ok2 : '', spot: old ? old.spot : '' };
    if (!o.qty) bad_('수량은 1개 이상이어야 합니다.');
    if (o.due && o.due < o.out) bad_('돌려줄 날이 빌린 날보다 빠릅니다.');
    const left = Number(e.qty) - all.reduce((n, x) => n + (x.e === e.id && x.st !== '반납완료' && x.id !== id ? Number(x.qty) : 0), 0), open = o.st !== '반납완료';
    if (e.st === '요청중' && !old) bad_('아직 들어오지 않은 장비입니다.');
    if (open && o.qty > left) bad_('남은 수량이 ' + Math.max(0, left) + '개입니다.');
    put_('O', o);
  } },
  'loan.back': { level: 'all', run: (d, me) => {
    const o = need_('O', d.id); if (!staff_(me) && o.p !== me.id) bad_('본인이 빌린 것만 반납할 수 있습니다.');
    if (o.st !== '대여중') bad_(o.st === '확인중' ? '임원진이 대여를 확인한 뒤에 반납할 수 있습니다.' : '이미 반납을 눌렀습니다.');
    put_('O', Object.assign(o, { st: '반납확인중', back: today_(), spot: str_(d.spot, 40) }));
  } },
  'loan.ok': { level: 'staff', run: (d, me) => {
    const o = need_('O', d.id);
    if (o.st === '확인중') put_('O', Object.assign(o, { st: '대여중', ok1: me.name }));
    else if (o.st === '반납확인중') put_('O', Object.assign(o, { st: '반납완료', ok2: me.name }));
    else bad_('확인할 것이 없습니다. 이미 처리됐습니다.');
  } },
  'loan.no': { level: 'staff', run: d => { const o = need_('O', d.id); if (o.st !== '반납확인중') bad_('반납을 확인하는 중이 아닙니다.'); put_('O', Object.assign(o, { st: '대여중', back: '', spot: '' })); } },
  'loan.del': { level: 'all', run: (d, me) => { const o = need_('O', d.id); if (!staff_(me) && !(o.p === me.id && o.st === '확인중')) bad_('확인하기 전의 본인 신청만 취소할 수 있습니다.'); drop_('O', x => x.id === d.id); } },
  'rec.import': { level: 'staff', run: d => {
    const t = d.kind === 'pit' ? 'T' : 'B', keys = d.kind === 'pit' ? PIT : BAT, season = String(d.season);
    if (!/^\d{4}$/.test(season)) bad_('시즌은 네 자리 연도로 적어주세요.');
    const rows = list_(d.rows, 80).map(r => recRow_(r, keys, season));
    if (!rows.length) bad_('가져올 기록이 없습니다.');
    writeAll_(t, read_(t).filter(x => x.season !== season).concat(rows));
  } },
  /** 협회 홈페이지의 우리 팀을 정한다. 저장하기 전에 한 번 읽어 보고, 읽히지 않으면 저장하지 않는다 */
  'site.set': { level: 'boss', run: d => {
    if (!d.on) { siteSet_({ gon: 'off', gq: '[]' }); return; }
    const m = String(d.team || '').trim().match(/^(\d{1,6})$|teamSeq=(\d{1,6})/), y = today_().slice(0, 4); if (!m) bad_('협회 홈페이지의 우리 팀 주소를 붙여 넣어주세요. 주소에 teamSeq가 들어 있어야 합니다.');
    const team = m[1] || m[2], c = conf_(), x = siteTeam_(team, y); if (!x.tn) bad_('협회 홈페이지에서 이 팀을 찾지 못했습니다. 주소를 확인해 주세요.');
    if (c.gteam && c.gteam !== team) { writeAll_('SP', []); writeAll_('SR', []); writeAll_('SF', []); siteSet_({ gyrs: '', gq: '[]' }); }
    siteSet_({ gteam: team, gon: 'on', gday: today_(), gat: now_(), gerr: '', gwait: '' }); siteKeep_(y, x);
  } },
  /** 협회 선수를 우리 선수와 잇는다. p가 비면 연결을 끊고 묻지 않는다 */
  'site.link': { level: 'staff', run: d => {
    const r = need_('SP', d.id), was = r.p, p = d.p ? need_('P', d.p) : null; if (p && (p.role === '마스터' || p.st === '탈퇴')) bad_('선수를 확인해 주세요.');
    if (p && read_('SP').some(x => x.p === p.id && x.id !== r.id)) bad_(p.name + ' 선수는 이미 다른 기록과 연결되어 있습니다. 그 연결을 먼저 바꿔주세요.');
    if (was && was !== (p ? p.id : '')) { const o = read_('P').find(x => x.id === was), ys = read_('SR').filter(x => x.q === r.id && (x.k === 'B' || x.k === 'P')); if (o) [['B','B'],['P','T']].forEach(z => drop_(z[1], b => b.name === o.name && String(b.no) === String(o.no) && ys.some(x => x.k === z[0] && x.y === b.season))); } /* 잘못 이은 선수의 기록은 뺀다 */
    put_('SP', Object.assign(r, { p: p ? p.id : '', how: p ? '직접' : '제외' })); siteApply_();
  } },
  'site.year': { level: 'boss', run: d => { const y = String(d.y), q = siteQ_(), job = '목록|' + y; if (!/^20\d\d$/.test(y) || y > today_().slice(0, 4)) bad_('시즌을 확인해 주세요.'); if (conf_().gon !== 'on') bad_('먼저 협회 기록 가져오기를 켜주세요.'); if (q.indexOf(job) < 0) siteSet_({ gq: JSON.stringify(q.concat(job)) }); } },
  'site.again': { level: 'staff', run: () => siteSet_({ gerr: '', gwait: '' }) },
  'set.save': { level: 'boss', run: d => {
    put_('C', { id: 'name', val: str_(d.name, 30, true) });
    put_('C', { id: 'feeY', val: num_(d.feeY, 10000000) });
    put_('C', { id: 'feeH', val: num_(d.feeH, 10000000) });
    put_('C', { id: 'season', val: /^\d{4}$/.test(d.season) ? d.season : 'auto' }); /* auto: 새 시즌의 첫 리그 결과가 나오면 앱이 넘긴다 */
    put_('C', { id: 'appVote', val: d.appVote === 'off' ? 'off' : 'on' });
    put_('C', { id: 'approve', val: one_(d.approve || 'first', ['on','first','off']) });
    put_('C', { id: 'again', val: one_(String(d.again === undefined ? 3 : d.again), ['0','3','6','24']) });
  } },
  /** 생년월일과 휴대번호: 본인과 임원진만 적는다. 생년월일은 팀원 모두에게, 휴대번호는 본인과 임원진에게만 보낸다 */
  'info.save': { level: 'all', run: (d, me) => {
    const p = need_('P', d.id); if (!staff_(me) && p.id !== me.id) bad_('본인 정보만 적을 수 있습니다.');
    const birth = d.birth ? date_(d.birth) : '', n = String(d.phone || '').replace(/[^0-9]/g, '');
    if (birth && (birth < '1920-01-01' || birth > today_())) bad_('생년월일을 확인해 주세요.');
    if (n && !/^01[016789][0-9]{7,8}$/.test(n)) bad_('휴대번호를 확인해 주세요.');
    if (!birth && !n) return drop_('I', x => x.id === p.id);
    put_('I', { id: p.id, birth: birth, phone: n && n.slice(0, 3) + '-' + n.slice(3, -4) + '-' + n.slice(-4), at: now_() });
  } },
  'spon.save': { level: 'boss', run: d => { const n = str_(d.n, 20), o = n ? str_(d.o, 30) : ''; put_('C', { id: 'spn', val: n }); put_('C', { id: 'spo', val: o }); } },
  'logo.set': { level: 'boss', run: d => {
    const v = String(d.logo || '');
    if (v && (v.length > 48000 || !/^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+\/]+=*$/.test(v))) bad_('로고 파일을 저장할 수 없습니다. 더 작은 그림으로 해주세요.');
    put_('C', { id: 'logo', val: v });
  } },
  /* 회칙: 모두 읽고 임원진만 고친다. 조 번호는 놓인 순서대로 매긴다 */
  'rule.save': { level: 'staff', run: (d, me) => {
    const rows = rules_(), i = rows.findIndex(x => x.id === d.id), old = i < 0 ? null : rows.splice(i, 1)[0];
    if (!old && rows.length >= 100) bad_('회칙은 100개 조항까지 적을 수 있습니다.');
    const n = ruleRow_(d, okId_(d.id), me), at = Math.max(1, Math.min(rows.length + 1, Math.round(Number(d.no)) || rows.length + 1));
    if (old && old.title === n.title && old.text === n.text && old.ch === n.ch) { n.at = old.at; n.by = old.by; }
    rows.splice(at - 1, 0, n); putRules_(rows);
  } },
  'rule.del': { level: 'staff', run: d => { need_('K', d.id); putRules_(rules_().filter(x => x.id !== d.id)); } },
  'rule.all': { level: 'staff', run: (d, me) => {
    if (!Array.isArray(d.rows) || !d.rows.length || d.rows.length > 100) bad_('조항을 1개에서 100개까지 넣어 주세요.');
    putRules_(d.rows.map(x => ruleRow_(x, id_('k'), me)));
  } },
  'pw.change': { level: 'boss', run: d => { PropertiesService.getScriptProperties().setProperty('PW', hash_(newPw_(d.pw))); } },
  /* 개인 비밀번호는 본인만 바꾼다. 지금 비밀번호를 알아야 한다 */
  'my.pw': { level: 'all', run: (d, me) => { const had = myPw_(me.id), pw = myNew_(d.pw); if (had) { guard_(); if (String(d.old || '') !== had) { failed_(); bad_('지금 비밀번호가 맞지 않습니다.'); } } put_('X', { id: me.id, enc: seal_(pw), at: now_() }); } },
  /* 단장 넘기기: 앱에 들어와 있는 활동 선수에게만 넘긴다. 넘기는 사람의 개인 비밀번호를 다시 확인한다 */
  'boss.give': { level: 'boss', run: (d, me) => {
    const had = myPw_(me.id); if (!had) bad_('먼저 내 개인 비밀번호를 정해주세요.'); guard_(); if (String(d.my || '') !== had) { failed_(); bad_('개인 비밀번호가 맞지 않습니다.'); }
    const all = read_('P'), p = all.find(x => x.id === d.p), to = one_(d.role || '선수', TITLES);
    if (!p || p.st !== '활동' || p.role === '마스터') bad_('활동 중인 선수에게만 넘길 수 있습니다.'); if (p.role === '단장') bad_('이미 단장입니다.');
    if (!read_('V').some(v => v.p === p.id && v.st === '승인')) bad_('새 단장이 될 선수가 먼저 앱에 입장해 있어야 합니다.');
    all.forEach(x => { if (x.role === '단장') x.role = to; }); p.role = '단장'; p.mst = ''; writeAll_('P', all);
  } },
  /* 마스터 권한을 선수에게 주고 거둔다. 직책은 그대로 두고 단장과 같은 권한만 더한다. 단장만 한다 */
  'master.give': { level: 'boss', run: (d, me) => {
    if (me.role !== '단장') bad_('마스터는 단장만 정할 수 있습니다.');
    const p = need_('P', d.p); if (p.role === '단장' || p.role === '마스터') bad_('이미 같은 권한이 있습니다.'); if (d.on && p.st !== '활동') bad_('활동 중인 선수만 마스터로 정할 수 있습니다.');
    put_('P', Object.assign(p, { mst: d.on ? 'Y' : '' }));
  } },
  /* 마스터 계정: 선수가 아닌 관리용 계정으로 단장과 권한이 같다. 만들고 지우는 일은 단장만 한다 */
  'master.set': { level: 'boss', run: (d, me) => {
    if (me.role !== '단장') bad_('마스터 계정은 단장만 만들고 지울 수 있습니다.');
    if (!d.on) { drop_('P', x => x.id === 'master'); drop_('X', x => x.id === 'master'); drop_('V', x => x.p === 'master'); drop_('S', x => x.p === 'master'); return; }
    const pw = myNew_(d.pw); if (!read_('P').some(x => x.id === 'master')) put_('P', { id: 'master', name: '마스터', no: '', pos: 'P', pos2: '', hand: '', role: '마스터', st: '관리', look: '0000000', since: '' }); else { drop_('V', x => x.p === 'master'); drop_('S', x => x.p === 'master'); } /* 비밀번호를 바꾸면 전에 들어온 기기를 내보낸다 */
    put_('X', { id: 'master', enc: seal_(pw), at: now_() });
  } },
  'dev.ok': { level: 'staff', run: (d, me) => { const v = need_('V', d.id); overDevice_(v, me); if (v.pw && !read_('X').some(x => x.id === v.p)) put_('X', { id: v.p, enc: v.pw, at: now_() }); const x = read_('X').find(y => y.id === v.p); if (x && x.hold) put_('X', Object.assign(x, { hold: '' })); put_('V', Object.assign(v, { st: '승인', pw: '' })); } },
  'dev.del': { level: 'staff', run: (d, me) => { const v = need_('V', d.id); overDevice_(v, me); const x = v.st === '승인' && read_('X').find(y => y.id === v.p); if (x) put_('X', Object.assign(x, { hold: 'Y' })); /* 내보낸 사람은 다음에 승인받아야 들어온다 */ drop_('V', x => x.id === d.id); drop_('S', x => x.id === d.id); } }
};
const rules_ = () => read_('K').sort((a, b) => Number(a.no) - Number(b.no));
const ruleRow_ = (d, id, me) => ({ id: id, no: 0, ch: str_(d.ch, 40), title: str_(d.title, 40, true), text: str_(d.text, 3000, true), at: now_(), by: me.name });
const ruleText_ = l => l.map(x => (x.ch ? x.ch + '\n' : '') + (/^부칙/.test(x.title) ? x.title : '제' + x.no + '조(' + x.title + ')') + '\n' + x.text).join('\n\n');
function putRules_(rows) {
  rows.forEach((x, i) => { x.no = i + 1; });
  if (ruleText_(rows).length > 40000) bad_('회칙이 너무 깁니다. 모두 합쳐 4만 자까지 적을 수 있습니다.'); /* 시트 한 칸에 들어가야 기록을 남길 수 있다 */
  writeAll_('K', rows);
}
/** 선수의 이름이나 등번호를 바꾸면 그 선수의 기록 줄도 따라 바꾼다. 같은 시즌에 새 이름의 줄이 이미 있으면 그대로 둔다 */
function renameRec_(old, name, no) {
  ['B','T'].forEach(t => { const rows = read_(t); let hit = 0;
    rows.forEach(r => { const id = r.season + '|' + name + '|' + no; if (r.name === old.name && String(r.no) === String(old.no) && !rows.some(x => x.id === id)) { Object.assign(r, { id: id, name: name, no: no }); hit = 1; } });
    if (hit) writeAll_(t, rows); });
}
const match_ = g => g.kind !== '행사' && (g.kind !== '연습' || g.type === '연습경기');
/** 투표 마감일: 일정 바로 앞 금요일(그날 밤 12시까지). 그 금요일이 이미 지난 뒤에 올린 일정은 전날, 전날도 지났으면 올린 날로 한다 */
function dueFor_(date, now) {
  const ymd = t => t.toISOString().slice(0, 10), t = new Date(date + 'T00:00:00Z'), step = () => { t.setUTCDate(t.getUTCDate() - 1); return ymd(t); }, eve = step(); let fri = eve;
  while (t.getUTCDay() !== 5) fri = step();
  return fri >= now ? fri : eve >= now ? eve : date < now ? fri : now;
}
const due_ = g => g.due || dueFor_(g.date, '');
/** 화면이 보낸 라인업에서 없는 선수와 겹친 선수를 뺀다. 자리는 늘 같은 순서로 적어 두 라인업을 견줄 수 있게 한다 */
function lineIn_(d) {
  need_('G', d.g); const ok = read_('P').map(p => p.id), pos = {}, seen = {};
  POS.slice(0, 9).forEach(k => { const p = (d.pos || {})[k]; if (p && ok.indexOf(p) >= 0 && !seen[p]) { pos[k] = p; seen[p] = 1; } });
  if (list_(d.order, 20).length > 9) bad_('타순은 9명까지입니다.');
  return { pos: pos, order: d.order.filter((p, i, arr) => ok.indexOf(p) >= 0 && arr.indexOf(p) === i) };
}
/** 작성완료를 누른 라인업. 없거나 시트에서 손으로 고치다 깨졌으면 null */
function pub_(l) { try { const p = JSON.parse(l.pub || 'null'); return p && p.pos && Array.isArray(p.order) ? p : null; } catch (e) { return null; } }
/** 참석이 아닌 선수를 그 경기 라인업에서 뺀다. 짜는 중인 것과 선수에게 보이는 것 모두에서 빼고, 빠진 자리는 임원진이 채운다 */
function benchOut_(gid, pid) {
  const l = read_('L').find(x => x.id === gid); if (!l) return false;
  let j; try { j = JSON.parse(l.json); } catch (e) { return false; }
  const cut = o => { const pos = {}, order = (o.order || []).filter(x => x !== pid); Object.keys(o.pos || {}).forEach(k => { if (o.pos[k] !== pid) pos[k] = o.pos[k]; }); return Object.assign({}, o, { pos: pos, order: order }); }, has = o => JSON.stringify(cut(o)) !== JSON.stringify(Object.assign({}, o, { pos: o.pos || {}, order: o.order || [] }));
  const p = pub_(l), a = has(j), b = !!p && has(p); if (!a && !b) return false;
  put_('L', Object.assign(l, { json: JSON.stringify(cut(j)), pub: p ? JSON.stringify(cut(p)) : '', text: '(' + (read_('P').find(x => x.id === pid) || {}).name + ' 선수가 빠져 다시 짜야 합니다) ' + l.text })); return true;
}
/** MVP 투표 시간. 끝나는 시간이 없으면 시작하고 3시간 뒤, 시작 시간도 없으면 그날 밤 12시를 경기 끝으로 본다. 결과를 먼저 적으면 그때부터 열린다 */
const mvpOk_ = g => !g.off && (g.kind === '리그' || g.kind === '친선');
const mvpEnd_ = g => { const m = v => Number(v.slice(0, 2)) * 60 + Number(v.slice(3)); return min_(g.date + ' 00:00') + (g.time ? (g.end ? m(g.end) : m(g.time) + 180) : 1439); };
const mvpOpen_ = g => { const t = min_(now_()), e = mvpEnd_(g); return mvpOk_(g) && g.date <= today_() && (g.rs !== '' || t >= e) && t < e + 1440; };
const came_ = gid => { const o = {}; read_('A').forEach(a => { if (a.g === gid && (a.s === '참석' || a.s === '지각')) o[a.p] = 1; }); return o; };
/** 경기마다 투표한 사람 수와 본인 답을 보낸다. 표 수는 마감 뒤에만 보내고, 누가 누구를 뽑았는지는 임원진에게도 보내지 않는다 */
function mvp_(me) {
  const by = {}, name = {}, out = {}, t = min_(now_()); read_('P').forEach(p => { name[p.id] = p.name; }); read_('J').forEach(v => { (by[v.g] = by[v.g] || []).push(v); });
  const came = {}; read_('A').forEach(a => { if (a.s === '참석' || a.s === '지각') came[a.id] = 1; });
  read_('G').forEach(g => { const l = by[g.id]; if (!l || !mvpOk_(g)) return; const my = l.find(v => v.p === me.id), o = out[g.id] = { n: l.length, mine: my ? my.picks.split(',') : [] };
    if (t < mvpEnd_(g) + 1440) return; const c = {}; l.forEach(v => v.picks.split(',').forEach(p => { if (came[g.id + '|' + p]) c[p] = (c[p] || 0) + 1; }));
    o.res = Object.keys(c).map(p => [p, name[p] || '', c[p]]).sort((a, b) => b[2] - a[2]); });
  return out;
}
const forMe_ = (n, me) => !n.to || (n.to === '임원진' ? staff_(me) : n.to.split(',').indexOf(me.id) >= 0);
/** 글 목록. 대상을 정한 공지는 대상과 임원진에게만 보내고, 누가 확인했는지는 임원진에게만 보낸다. 무기명(Y)은 누가 골랐는지 임원진에게도 보내지 않고 수만 보낸다. 비공개(P)는 결과를 임원진에게만 보내고, 선수에게는 본인 답과 참여한 사람 수만 보낸다 */
function posts_(me) {
  const by = {}; read_('Z').forEach(z => { (by[z.n] = by[z.n] || {})[z.p] = z.picks.split(',').map(Number); });
  return read_('N').filter(n => staff_(me) || forMe_(n, me)).map(n => { const v = by[n.id] || {}, o = Object.assign({}, n, { opts: n.opts ? n.opts.split('\n') : [], votes: v });
    if (n.kind === '공지') { if (!staff_(me)) o.votes = v[me.id] ? { [me.id]: v[me.id] } : {}; return o; }
    if (n.anon === 'Y' || (n.anon === 'P' && !staff_(me))) { o.n = Object.keys(v).length; o.cnt = n.anon === 'P' ? null : o.opts.map((x, i) => Object.keys(v).filter(p => v[p].indexOf(i) >= 0).length); o.votes = v[me.id] ? { [me.id]: v[me.id] } : {}; } return o; });
}
/** 연습마다 확인한 연습비의 사람 수와 합계. 선수에게는 이 합계와 본인 것만 보낸다 */
function feeSum_(all) { const o = {}; all.forEach(x => { const t = o[x.g] = o[x.g] || { n: 0, amt: 0, wait: 0 }; if (x.st === '확인') { t.n++; t.amt += Number(x.amt) || 0; } else t.wait++; }); return o; }
function recRow_(r, keys, season) {
  const o = { season: season, name: str_(r.name, 20, true), no: r.no === '' || r.no == null ? '' : back_(r.no) };
  o.id = season + '|' + o.name + '|' + o.no;
  keys.forEach(k => { const n = Number(r[k]); if (n < 0 || n > 99999) bad_('기록 숫자를 확인해 주세요.'); o[k] = isFinite(n) ? n : 0; });
  return o;
}
/** 단장이나 임원진 이름으로 들어온 기기는 단장만 다룬다. 임원진이 단장 이름의 기기를 승인하는 일을 막는다. */
function overDevice_(v, me) {
  const p = read_('P').find(x => x.id === v.p);
  if (!boss_(me) && p && staff_(p)) bad_('단장과 임원진의 기기는 단장만 승인할 수 있습니다.');
}

/* ---------- 수정 기록 ---------- */
/** 바꾸는 줄 하나를 읽는다. 바꾸기 전과 뒤에 한 번씩 불러 차이를 적는다. */
function snap_(a, d) {
  const by = (t, id) => read_(t).find(r => r.id === String(id)) || null;
  switch (a) {
    case 'vote': case 'vote.ok': case 'arrive': return by('A', d.g + '|' + d.p);
    case 'site.link': return by('SP', d.id);
    case 'lineup.done': return by('L', d.g);
    case 'player.save': return by('P', d.id);
    case 'game.save': case 'game.del': return by('G', d.id);
    case 'due.set': return by('D', d.ym + '|' + d.p);
    case 'ledger.save': case 'ledger.del': case 'ledger.undo': return by('M', d.id);
    case 'uni.save': return by('U', d.id);
    case 'info.save': return by('I', d.id);
    case 'loan.save': case 'loan.back': case 'loan.ok': case 'loan.no': case 'loan.del': return by('O', d.id);
    case 'spare.save': case 'spare.del': case 'spare.give': return by('W', d.id);
    case 'gear.save': case 'gear.del': return by('E', d.id);
    case 'post.save': case 'post.del': case 'post.close': return by('N', d.id);
    case 'mvp.vote': return by('J', d.g + '|' + d.me);
    case 'boss.give': return read_('P').find(x => x.role === '단장') || null;
    case 'game.off': return by('G', d.id);
    case 'my.pw': return read_('X').find(x => x.id === d.me) || null;
    case 'master.set': return by('P', 'master');
    case 'fee.pay': case 'fee.no': return by('F', d.g + '|' + d.p);
    case 'order.next': case 'order.del': return { l: read_('Q').filter(o => (d.ids || []).indexOf(o.id) >= 0) };
    case 'rec.put': { const r = Array.isArray(d.rows) && d.rows.length === 1 && d.rows[0]; return r ? by(d.kind === 'pit' ? 'T' : 'B', d.season + '|' + str_(r.name, 20) + '|' + (r.no == null ? '' : r.no)) : null; }
    case 'set.save': { const c = conf_(); return { name: c.name, feeY: c.feeY, feeH: c.feeH, season: c.season || 'auto', appVote: c.appVote || 'on', approve: c.approve || 'first', again: c.again === undefined || c.again === '' ? '3' : c.again }; }
    case 'dev.ok': case 'dev.del': return by('V', d.id);
    case 'rule.save': case 'rule.del': return by('K', d.id);
    case 'rule.all': { const l = rules_(); return { n: l.length, text: ruleText_(l) }; }
    default: return null;
  }
}
function about_(a, d, me, was) {
  const G = d.g ? read_('G').find(g => g.id === d.g) || null : null;
  const all = read_('P'), pid = a.indexOf('dev.') === 0 ? was && was.p : a === 'uni.save' || a === 'info.save' ? d.id : a.indexOf('loan.') === 0 ? (d.e ? d.p : was && was.p) : d.p;
  const N = a === 'post.vote' ? read_('N').find(n => n.id === d.id) : null;
  return { me: me, n: N && { title: N.title, anon: N.anon, list: N.opts.split('\n') }, g: G, day: !!G && G.date <= today_(), p: all.find(p => p.id === pid), names: Array.isArray(d.ids) ? all.filter(p => d.ids.indexOf(p.id) >= 0).map(p => p.name) : [] };
}
const min_ = t => Date.parse(t.replace(' ', 'T') + ':00Z') / 60000, gone_ = m => !!m.del && min_(now_()) - min_(m.del) >= 2880; /* 2일 = 2880분 */
/** 삭제를 누른 지 2일이 지난 장부 줄을 지우고 기록을 남긴다. 기록을 못 남기면 지우지 않는다 */
function sweep_() {
  const all = read_('M'), out = all.filter(gone_); if (!out.length) return;
  drop_('M', gone_);
  try { out.forEach(m => { const t = logText('ledger.gone', {}, m, null, {}); log_('자동', t[0], t[1]); }); } catch (err) { writeAll_('M', all); throw err; }
}
const KEEP = ['회칙','회비·장부','출석','참석 투표']; /* 이 로그는 아무리 오래돼도 지우지 않는다 */
/** 맨 아래에 한 줄 더한다. 라인업은 짜는 동안 여러 번 저장되므로, 같은 사람이 10분 안에 이어서 고치면 시각만 바꾼다. 2만 줄이 넘으면 KEEP 이 아닌 오래된 줄부터 지운다. */
function log_(who, cat, text, was, now) {
  forget_('R'); const sh = sheet_('R'), keys = TABLES.R.keys, last = sh.getLastRow(), at = now_(), msg = str_(text, 300);
  if (last > 1) {
    const r = sh.getRange(last, 1, 1, keys.length).getDisplayValues()[0].map(v => String(v).trim());
    if (cat === '라인업' && r[2] === who && r[3] === cat && r[4] === msg && min_(at) - min_(r[1]) <= 10) { sh.getRange(last, 2, 1, 1).setValues([[at]]); return; }
  }
  if (last >= sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200);
  sh.getRange(last + 1, 1, 1, keys.length).setNumberFormat('@').setValues([[id_('r'), at, who, cat, msg, str_(was, 41000), str_(now, 41000)].map(cell_)]);
  if (last > 20000) { const all = read_('R'); writeAll_('R', all.filter((x, i) => i >= all.length - 15000 || KEEP.indexOf(x.cat) >= 0)); }
}
/* ---------- 수정 기록 문장: Code.gs 와 index.html 에 똑같이 들어 있다 ---------- */
/** a: 한 일, d: 보낸 값, was·is: 바꾸기 전과 뒤의 줄, x: { me, g: 일정, p: 대상 선수, names: 여러 선수 이름 }. [분류, 내용]을 돌려준다. */
function logText(a, d, was, is, x) {
  const LB = { name: '이름', no: '등번호', pos: '주 포지션', pos2: '부 포지션', hand: '투타', role: '직책', st: '상태', since: '가입일', date: '날짜', time: '시간', place: '장소', opp: '상대', kind: '구분', rs: '우리 점수', ra: '상대 점수', memo: '알릴 내용', addr: '지번', poll: '참석 투표', end: '끝나는 시간', meet: '모이는 시간', ha: '홈·어웨이', type: '유형', item: '내용', amt: '금액', fee: '연습비' };
  const UB = { st: '상의 사이즈', sb: '하의 사이즈', sc: '모자 사이즈', gh: '홈 상의', ga: '원정 상의', gp: '하의', gc: '모자', gj: '점퍼', pf: '바지핏', ps: '바지스타일', cb: '모자 뒤', cv: '모자챙', qu: '누빔', hk: '스파이크 고리', um: '기타' }, GB = { name: '이름', qty: '수량', st: '상태', keep: '보관자', spot: '보관장소', date: '구입일', memo: '메모' };
  const OB = { name: '장비', who: '빌린 사람', qty: '수량', out: '빌린 날', due: '돌려줄 날', back: '반납한 날', memo: '메모' }, lent = o => o.name + ' ' + o.qty + '개, ' + (x.p ? x.p.name : o.who);
  const SB = { k: '품목', size: '사이즈', no: '등번호', qty: '수량', keep: '보관자', spot: '보관장소', memo: '메모' }, spare = u => UB[u.k] + (u.size ? ' ' + u.size : '') + (String(u.no) !== '' ? ' ' + u.no + '번' : '');
  const TB = { name: '팀 이름', feeY: '연회비', feeH: '반기 회비', season: '처음 보이는 시즌', appVote: '참석 투표', approve: '새 기기 승인', again: '다시 알리기' };
  const RB = { G: '경기', PA: '타석', AB: '타수', R: '득점', H: '안타', B1: '1루타', B2: '2루타', B3: '3루타', HR: '홈런', TB: '루타', RBI: '타점', SB: '도루', CS: '도루자', SH: '희타', SF: '희비', BB: '볼넷', IB: '고의4구', HP: '사구', SO: '삼진', DP: '병살', ERA: '방어율', W: '승', L: '패', S: '세이브', HD: '홀드', IP: '이닝', ER: '자책점' };
  const PB = Object.assign({}, RB, { H: '피안타', HR: '피홈런', SO: '탈삼진', R: '실점' });
  const PN = { P: '투수', C: '포수', '1B': '1루수', '2B': '2루수', '3B': '3루수', SS: '유격수', LF: '좌익수', CF: '중견수', RF: '우익수', DH: '지명타자', IF: '내야', OF: '외야' };
  const won = n => String(Math.round(Number(String(n || 0).replace(/,/g, '')) || 0)).replace(/\B(?=(\d{3})+$)/g, ',') + '원';
  const day = s => s ? Number(s.slice(5, 7)) + '/' + Number(s.slice(8, 10)) : '';
  const game = g => day(g.date) + ' ' + (g.kind === '행사' ? g.opp || g.type : g.kind !== '연습' ? g.opp : g.type === '연습경기' ? '연습경기' + (g.opp ? ' vs ' + g.opp : '') : g.type && g.type !== '기타' ? g.type : g.opp || '연습');
  const ip = v => { const t = Math.round((Number(v) || 0) * 3); return Math.floor(t / 3) + ['', '⅓', '⅔'][t % 3]; };
  const f = (k, v) => { const s = String(v == null ? '' : v).trim(); if (k === 'IP') return ip(s); if (k === 'amt' || k === 'fee' || k === 'feeY' || k === 'feeH') return won(s); if (k === 'poll') return s === 'off' ? '받지 않음' : '받음'; if (/^g[hapcj]$/.test(k)) return s ? '받음' : '안 받음'; if (!s) return '없음'; if (k === 'pos' || k === 'pos2') return PN[s] || s; if (k === 'no') return s + '번'; if (k === 'k') return UB[s] || s; if (k === 'ERA') return Number(s).toFixed(2); if (k === 'appVote') return s === 'on' ? '앱에서 받기' : '밴드에서 받기'; if (k === 'season') return s === 'auto' ? '자동' : s; if (k === 'again') return s === '0' ? '안 함' : s === '24' ? '하루에 한 번' : s + '시간마다'; if (k === 'approve') return s === 'on' ? '항상 승인' : s === 'first' ? '처음 한 번만 승인' : '승인 없이 들어옴'; return s; };
  const diff = L => { const l = Object.keys(L).filter(k => f(k, was[k]) !== f(k, is[k])).map(k => L[k] + ' ' + f(k, was[k]) + ' → ' + f(k, is[k])); return l.slice(0, 8).join(', ') + (l.length > 8 ? ' 외 ' + (l.length - 8) + '개' : ''); };
  const some = l => l.slice(0, 5).join(', ') + (l.length > 5 ? ' 외 ' + (l.length - 5) + '명' : '');
  const out = (c, t) => t ? [c, t] : null, edit = (c, head, L) => { const t = diff(L); return out(c, t && head + ': ' + t); };
  const prac = g => g.kind === '연습' ? '연습' : g.kind === '행사' ? '행사' : g.kind + ' 경기', money = m => m.kind + ' ' + m.item + ' ' + won(m.amt) + ' (' + day(m.date) + ')';
  const kind = d.kind === 'pit' ? '투수' : '타자';
  switch (a) {
    case 'vote': { const V = x.day && x.p && x.p.id !== x.me.id ? '출석' : '참석 투표', o = was ? was.s : '답 없음', n = is ? is.s : '답 없음'; const wy = is && is.why || '', nm = x.p && x.p.id !== x.me.id ? x.p.name + ' ' : '본인 '; const lt = is && is.chk === '확인필요' ? (o === n ? game(x.g) + ': ' + nm + n + ' 사유를 바꿈' : game(x.g) + ': ' + nm + o + ' → ' + n) + ' (마감 뒤 긴급 변경, 사유: ' + wy + ')' + (d.out ? ', 라인업에서 뺌' : '') + ', 감독 확인 필요' : ''; if (lt) return out(V, x.g && (o !== n || wy !== (was && was.why || '')) && lt);
      return out(V, x.g && (o !== n ? game(x.g) + ': ' + nm + o + ' → ' + n + (wy ? ' (' + wy + ')' : '') + (d.out ? ', 라인업에서 뺌' : '') + (d.fx ? ', 연습비 입금 표시를 지움' : '') : is && is.by && !(was && was.by) ? game(x.g) + ': ' + nm + n + ' 확인' : wy && wy !== (was.why || '') ? game(x.g) + ': ' + nm + n + ' 사유를 ' + wy + '(으)로 바꿈' : '')); }
    case 'vote.ok': return out('참석 투표', x.g && was && game(x.g) + ': ' + (x.p ? x.p.name + ' ' : '') + '마감 뒤 변경(' + (was.prev || '답 없음') + ' → ' + was.s + ') 감독 확인 완료');
    case 'arrive': return out('출석', x.g && is && game(x.g) + ': ' + (is.by ? (x.p ? x.p.name : '') + ' 대리출석 ' : is.s === '지각' ? '본인 출석 ' : '본인 정상출석 ') + is.arr + (is.s === '지각' ? ' (지각)' : ''));
    case 'attend.bulk': return out('참석 투표', x.names.length && x.g && game(x.g) + ': ' + some(x.names) + ' ' + d.s + '으로 표시');
    case 'game.save': if (was && d.n) { const t = edit('일정', game(was), LB); return t && [t[0], t[1] + ', 참석 답 ' + d.n + '개를 지우고 다시 받음']; } return was ? edit('일정', game(was), LB) : out('일정', prac(is) + ' 추가: ' + game(is) + (is.time ? ' ' + is.time : ''));
    case 'game.off': return out('일정', is && game(is) + (is.off ? ' 취소로 표시 (' + is.off + ')' : ' 취소를 되돌림'));
    case 'game.del': return out('일정', was && prac(was) + ' 삭제: ' + game(was) + ' (참석, 라인업 포함)');
    case 'lineup.done': return out('라인업', x.g && game(x.g) + (was && was.pub ? ': 라인업 수정완료' : ': 라인업 작성완료'));
    case 'lineup.save': return out('라인업', x.g && game(x.g) + ((d.order || []).length || Object.keys(d.pos || {}).length ? ': 라인업 수정' : ': 라인업 비움'));
    case 'due.set': { const o = was ? '냈음' : '안 냄', n = is ? '냈음' : '안 냄'; return out('회비·장부', o !== n && x.p && d.ym.slice(0, 4) + '년 ' + { Y: '연회비', H1: '상반기 회비', H2: '하반기 회비' }[d.ym.slice(5)] + ': ' + x.p.name + ' ' + o + ' → ' + n + ' (' + won((is || was).amt) + ')'); }
    case 'fee.pay': return out('회비·장부', x.g && is && game(x.g) + ' 연습비 ' + won(is.amt) + ': 본인이 입금했다고 표시 (확인 전)');
    case 'fee.ok': return out('회비·장부', x.g && d.n && game(x.g) + ' 연습비 입금 확인: 납부 ' + d.names.join(', ') + ' (' + d.n + '명, ' + won(d.sum) + ')');
    case 'fee.no': return out('회비·장부', x.g && was && game(x.g) + ' 연습비 ' + (was.st === '확인' ? '입금 확인을 되돌림: ' : '입금 표시를 지움: ') + was.name + ' ' + won(was.amt));
    case 'ledger.save': return was ? edit('회비·장부', '장부 ' + was.item + ' (' + day(was.date) + ')', LB) : out('회비·장부', '장부 추가: ' + money(is));
    case 'ledger.del': return out('회비·장부', was && '장부 삭제 신청: ' + money(was) + ', 2일 뒤 삭제');
    case 'ledger.undo': return out('회비·장부', was && '장부 삭제 되돌림: ' + money(was));
    case 'ledger.gone': return out('회비·장부', was && '장부 삭제 끝남: ' + money(was) + ', 2일이 지나 지움');
    case 'uni.save': was = was || {}; return x.p ? edit('유니폼·장비', x.p.name + ' 유니폼', UB) : null;
    case 'uni.items': return out('유니폼·장비', '유니폼 품목을 바꿈');
    case 'loan.save': return was ? edit('대여', '대여 ' + lent(was), OB) : out('대여', '대여 신청: ' + lent(is) + (is.due ? ' (' + day(is.due) + '까지)' : ''));
    case 'loan.back': return out('대여', was && '반납 신청: ' + lent(was) + (is && is.spot ? ' (보관장소 ' + is.spot + ')' : ''));
    case 'loan.ok': return out('대여', was && is && (is.st === '반납완료' ? '반납 확인: ' : '대여 확인: ') + lent(was));
    case 'loan.no': return out('대여', was && '반납 안 됨으로 되돌림: ' + lent(was));
    case 'loan.del': return out('대여', was && '대여 기록 삭제: ' + lent(was));
    case 'post.save': { const to = o => o.kind !== '공지' ? '' : ' (대상 ' + (!o.to ? '전체' : o.to === '임원진' ? o.to : o.to.split(',').length + '명') + ')'; return was ? out('공지·투표', (was.title !== is.title || was.text !== is.text || was.end !== is.end || was.opts !== is.opts || was.pin !== is.pin || (was.to || '') !== (is.to || '') || d.again) && is.kind + ' 고침: ' + was.title + (was.title !== is.title ? ' → ' + is.title : '') + ((was.to || '') !== (is.to || '') ? to(is) : '') + (d.again ? ', 다시 알림' : '')) : out('공지·투표', is.kind + ' 올림: ' + is.title + to(is)); }
    case 'post.del': return out('공지·투표', was && was.kind + ' 삭제: ' + was.title);
    case 'post.close': return out('공지·투표', was && (was.kind === '공지' ? '공지 내림: ' : '투표 끝냄: ') + was.title);
    case 'post.vote': return out('공지·투표', x.n && '투표: ' + x.n.title + ', ' + (x.n.anon === 'Y' ? '본인 답을 냄 (무기명)' : d.picks.length ? '본인 ' + d.picks.map(i => x.n.list[i]).join(', ') : '본인 답을 지움'));
    case 'order.save': return out('유니폼 주문', x.p && '주문 신청: ' + x.p.name + ' ' + d.rows.map(o => UB[o.k] + ' ' + o.size + (Number(o.qty) > 1 ? ' ' + o.qty + '개' : '')).join(', '));
    case 'order.all': return out('유니폼 주문', d.n && '안 받은 선수 주문을 한꺼번에 신청: ' + d.n + '건');
    case 'order.next': case 'order.del': { const l = was ? was.l : [], t = l.slice(0, 6).map(o => o.name + ' ' + UB[o.k] + ' ' + o.size).join(', ') + (l.length > 6 ? ' 외 ' + (l.length - 6) + '건' : ''); return out('유니폼 주문', l.length && (a === 'order.del' ? '주문 취소: ' : d.to === '주문중' ? '주문함: ' : '지급 완료: ') + t); }
    case 'spare.save': return was ? edit('유니폼·장비', '빈 유니폼 ' + spare(was), SB) : out('유니폼·장비', '빈 유니폼 추가: ' + spare(is) + ' ' + is.qty + '개');
    case 'spare.del': return out('유니폼·장비', was && '빈 유니폼 삭제: ' + spare(was) + ' ' + was.qty + '개');
    case 'spare.give': return out('유니폼·장비', was && x.p && '빈 유니폼 ' + spare(was) + '을(를) ' + x.p.name + ' 선수에게 줌');
    case 'gear.save': return was ? edit('유니폼·장비', '장비 ' + was.name, GB) : out('유니폼·장비', '장비 추가: ' + is.name + ' ' + is.qty + '개');
    case 'gear.del': return out('유니폼·장비', was && '장비 삭제: ' + was.name + ' ' + was.qty + '개');
    case 'player.save': return was ? edit('선수·기록', was.name + ' 선수 정보', LB) : out('선수·기록', '선수 등록: ' + is.name + ' ' + is.no + '번');
    case 'ghost.mark': return out('선수·기록', x.p && x.p.name + (d.on ? ' 비활동회원 체크: 연락함' : ' 비활동회원 체크: 연락함 표시를 지움'));
    case 'rec.put': return was && is ? edit('선수·기록', d.season + ' ' + kind + ' 기록 ' + is.name, d.kind === 'pit' ? PB : RB) : out('선수·기록', d.season + ' ' + kind + ' 기록 입력: ' + some(d.rows.map(r => r.name)));
    case 'rec.import': return out('선수·기록', d.season + ' ' + kind + ' 기록을 팀 전체 표로 바꿈 (' + d.rows.length + '명)');
    case 'site.set': return out('설정·입장', d.on ? '협회 기록 가져오기를 켬' : '협회 기록 가져오기를 끔');
    case 'site.link': return out('선수·기록', is && '협회 기록 ' + is.nm + '(' + is.no + ') 연결: ' + (is.p && x.p ? x.p.name : '연결 안 함'));
    case 'site.year': return out('설정·입장', '협회 기록 ' + d.y + ' 시즌 가져오기');
    case 'set.save': return edit('설정·입장', '구단 설정', TB);
    case 'info.save': return out('선수·기록', x.p && (x.p.id !== x.me.id ? x.p.name : '본인') + ' 생년월일과 휴대번호를 ' + (was ? '고침' : '적음')); /* 값은 적지 않는다 */
    case 'logo.set': return out('설정·입장', d.logo ? '팀 로고를 바꿈' : '팀 로고를 지움');
    case 'spon.save': return out('설정·입장', d.n ? '스폰서를 바꿈: ' + d.n + (d.o ? ' (' + d.o + ')' : '') : '스폰서를 지움');
    case 'rule.save': case 'rule.del': { /* 회칙은 바꾸기 전과 뒤의 글을 통째로 남긴다 */
      const nm = o => /^부칙/.test(o.title) ? o.title : '제' + o.no + '조(' + o.title + ')', same = was && is && was.text === is.text; if (!was && !is) return null;
      if (same && was.title === is.title && String(was.no) === String(is.no) && (was.ch || '') === (is.ch || '')) return null;
      const ch = was && is && (was.ch || '') !== (is.ch || '') ? ', 장 제목 ' + (was.ch || '없음') + ' → ' + (is.ch || '없음') : '';
      return ['회칙', !was ? nm(is) + ' 추가' : !is ? nm(was) + ' 삭제' : nm(was) + ' 고침' + (nm(was) !== nm(is) ? ' → ' + nm(is) : '') + ch, same || !was ? '' : was.text, same || !is ? '' : is.text];
    }
    case 'rule.all': return was && is && was.text !== is.text ? ['회칙', '회칙 전체를 바꿈 (' + was.n + '개 조항 → ' + is.n + '개 조항)', was.text, is.text] : null;
    case 'mvp.vote': return out('공지·투표', x.g && game(x.g) + ' MVP 투표: ' + (is ? (was ? '본인 답을 바꿈' : '본인 답을 냄') : '본인 답을 지움'));
    case 'boss.give': return out('설정·입장', was && is && '단장을 ' + was.name + '에서 ' + is.name + '(으)로 바꿈');
    case 'my.pw': return out('설정·입장', '본인 개인 비밀번호를 ' + (was ? '바꿈' : '정함'));
    case 'master.give': return x.p && out('설정·입장', x.p.name + (d.on ? ' 선수를 마스터로 정함' : ' 선수의 마스터 권한을 거둠'));
    case 'master.set': return out('설정·입장', d.on ? '마스터 계정 ' + (was ? '비밀번호를 바꿈' : '만듦') : '마스터 계정을 지움');
    case 'pw.change': return out('설정·입장', '팀 비밀번호를 바꿈');
    case 'dev.ok': return out('설정·입장', x.p && x.p.name + ' 입장 승인 (' + was.ua + ')');
    case 'dev.del': return out('설정·입장', x.p && x.p.name + (was.st === '대기' ? ' 입장 신청 거절 (' : ' 기기 내보냄 (') + was.ua + ')');
    default: return null;
  }
}
/* ---------- 수정 기록 문장 끝 ---------- */

/* ---------- 화면에 보낼 자료 (권한에 맞게 거른다) ---------- */
function state_(me) {
  const s = staff_(me), c = conf_(), att = {}, lineups = {}, dues = {}, fees = read_('F');
  const subs = read_('S'), sub = DEV && subs.find(x => x.id === DEV.id);
  const arr = {}, why = {}, chk = {}, prev = {}, by = {}; /* 사유는 임원진과 본인에게만 보낸다 */
  read_('A').forEach(a => { att[a.id] = a.s; if (a.arr) arr[a.id] = a.arr; if (a.by) by[a.id] = a.by; if (a.why && (s || a.p === me.id)) why[a.id] = a.why; if (a.chk) { chk[a.id] = a.chk; if (s || a.p === me.id) prev[a.id] = a.prev; } });
  /* 경기 전에는 짜는 중인 라인업을 임원진에게만 보낸다. 선수에게는 작성완료를 누른 것만 보내고, 끝난 경기는 마지막으로 저장한 것을 보낸다 */
  const gm = {}; read_('G').forEach(x => { gm[x.id] = x; });
  read_('L').forEach(l => { try { const j = JSON.parse(l.json), p = pub_(l), x = gm[l.id], open = !!x && x.rs === '' && x.date >= today_(); if (s) lineups[l.id] = { pos: j.pos || {}, order: j.order || [], at: l.at || '', by: l.by || '', pub: p || undefined }; else if (!open) lineups[l.id] = { pos: j.pos || {}, order: j.order || [] }; else if (p) lineups[l.id] = { pos: p.pos, order: p.order, pub: p }; } catch (e) { /* 시트에서 손으로 고치다 깨진 줄은 건너뛴다 */ } });
  /* 누가 회비를 냈는지는 임원진에게만 보낸다. 선수에게는 기간별 합계만 보낸다 */
  const dueSum = {};
  read_('D').forEach(d => { const n = Number(d.amt.replace(/,/g, '')) || 0; dueSum[d.ym] = (dueSum[d.ym] || 0) + n; if (s) dues[d.id] = n; });
  const nums = (rows, keys) => rows.map(r => { keys.forEach(k => { r[k] = Number(String(r[k]).replace(/,/g, '')) || 0; }); return r; });
  return {
    push: { key: prop_('VPUB') || '', on: !!sub, off: sub ? sub.off : '', ep: sub ? sub.ep.slice(-16) : '' }, pushers: s ? subs.map(x => x.p).filter((x, i, l) => l.indexOf(x) === i) : [],
    me: { id: me.id, role: me.role, pw: read_('X').some(x => x.id === me.id) }, pwset: boss_(me) ? read_('X').reduce((o, x) => { o[x.id] = x.at; return o; }, {}) : {},
    team: { name: c.name || '', feeY: Number(c.feeY) || 0, feeH: Number(c.feeH) || 0, uni: c.uni || 'gh,ga,gp,gc', season: c.season || 'auto', appVote: c.appVote || 'on', approve: c.approve || 'first', again: c.again === undefined || c.again === '' ? 3 : Number(c.again), spn: c.spn === undefined ? SPONSOR[0] : c.spn, spo: c.spn === undefined ? SPONSOR[1] : c.spo || '' },
    players: read_('P').filter(p => s || (p.st !== '탈퇴' && p.role !== '마스터')), games: read_('G'), att: att, arr: arr, why: why, chk: chk, prev: prev, by: by, lineups: lineups, dues: dues, dueSum: dueSum,
    info: read_('I').map(x => ({ id: x.id, birth: x.birth, phone: s || x.id === me.id ? x.phone : '' })), uni: read_('U').filter(u => s || u.id === me.id), spare: nums(read_('W'), ['qty']), loans: nums(read_('O'), ['qty']), ghost: s ? read_('Y') : [], posts: posts_(me), mvp: mvp_(me), fees: nums(fees.filter(x => s || x.p === me.id), ['amt']), feeSum: feeSum_(fees), orders: nums(read_('Q').filter(o => s || o.p === me.id), ['qty']), gear: nums(read_('E'), ['qty']),
    site: siteState_(c), sitel: siteLinks_(), fld: siteField_(), sitep: s ? read_('SP') : [], rules: rules_(), ledger: nums(read_('M').filter(m => !gone_(m)), ['amt']), bat: nums(read_('B'), BAT), pit: nums(read_('T'), PIT),
    devices: s ? read_('V').map(v => ({ id: v.id, p: v.p, st: v.st, ua: v.ua, at: v.at })) : []
  };
}

/* ---------- 협회 홈페이지 기록 가져오기 ----------
   제주시야구소프트볼협회(jejuba.kr)의 우리 팀 기록을 하루 한 번 읽는다. 로그인 없이 보이는 쪽만 읽고, 아무것도 보내거나 바꾸지 않는다.
   팀 목록(타자, 투수)을 먼저 보고, 숫자가 바뀐 선수의 쪽과 새로 끝난 경기의 기록지만 더 읽는다. 한 쪽을 읽고 1초 넘게 쉰다.
   이름은 "김OO"처럼 가려져 있어 등번호와 성으로 우리 선수와 잇는다. */
const SITE = 'https://www.jejuba.kr';
const SITEB = '타율,타수,득점,안타,2루타,3루타,홈런,타점,도루,도루실패,볼넷,사구,삼진,병살타,루타,희생번트,희생플라이,고의4구,장타율,출루율,도루성공률,출루율+장타율,대타타율,장타,땅볼,뜬공,땅볼/뜬공,볼넷/삼진,순수장타율,추정득점,GPA,멀티히트'.split(',');
const SITEP = '평균자책점,타자수,이닝,피안타,홈런,볼넷,사구,삼진,실점,자책점,피안타율,투구수,땅볼,뜬공,땅볼/뜬공,병살타,2루타,3루타,희생번트,희생플라이,고의4구,폭투,보크,이닝당출루허용률,퀄리티스타트'.split(',');
const SITEBAD = '땅볼,뜬공,땅볼/뜬공,병살타,2루타,3루타,희생플라이'.split(','); /* 투수 기본기록 탭의 경기별 줄에서 값이 틀리게 나오는 항목. 비워 둔다 */
const SITEBAT = { 경기:'G', 타석:'PA', 타수:'AB', 득점:'R', 안타:'H', '1루타':'B1', '2루타':'B2', '3루타':'B3', 홈런:'HR', 루타:'TB', 타점:'RBI', 도루:'SB', 도루실패:'CS', 희생번트:'SH', 희생플라이:'SF', 볼넷:'BB', 고의4구:'IB', 사구:'HP', 삼진:'SO', 병살:'DP' };
const SITEPIT = { 경기:'G', 승리:'W', 패배:'L', 세이브:'S', 홀드:'HD', 이닝:'IP', 피안타:'H', 피홈런:'HR', 볼넷:'BB', 사구:'HP', 삼진:'SO', 실점:'R', 자책점:'ER' };

const siteText_ = s => s.replace(/<div class="[^"]*-desc"[\s\S]*?<\/div>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const siteHead_ = s => s.replace(/[▲▼]/g, ' ').replace(/\s+/g, ' ').replace(/\s[A-Za-z0-9.%\/_-]+\s?\([A-Za-z][\s\S]*$/, '').replace(/^(\S+) \1$/, '$1').replace('(G홈런)', '').replace(/\s/g, '');
/** 쪽에 있는 표를 [{at: 자리, h: 제목칸, r: 줄[칸]}]로 바꾼다 */
function siteTables_(html) {
  const out = [], re = /<table[\s\S]*?<\/table>/g; let m;
  while ((m = re.exec(html))) { const rows = (m[0].match(/<tr[\s\S]*?<\/tr>/g) || []).map(r => (r.match(/<t[hd][^>]*>[\s\S]*?<\/t[hd]>/g) || []).map(siteText_)); if (rows.length) out.push({ at: m.index, h: rows[0].map(siteHead_), r: rows.slice(1), src: m[0] }); }
  return out;
}
/** 고르는 칸의 보기: [{v: 값, c: 리그 종류, t: 글, on: 골라져 있음}] */
function siteOpts_(html, name) {
  const m = html.match(new RegExp('<select[^>]*(?:name|id)="' + name + '"[^>]*>([\\s\\S]*?)</select>'));
  return m ? [...m[1].matchAll(/<option([^>]*)>([^<]*)/g)].map(x => ({ v: (x[1].match(/value="([^"]*)"/) || [])[1] || '', c: (x[1].match(/league-category="([^"]*)"/) || [])[1] || '', t: siteText_(x[2]), on: /selected/.test(x[1]) })).filter(x => /^\d+$/.test(x.v)) : [];
}
/** 팀 선수 목록: [{id, nm: 김OO, no, v: {항목: 값}}]. 표를 찾지 못하면 null */
function siteList_(html) {
  const t = siteTables_(html), i = t.findIndex(x => x.h.length === 2 && x.h[1] === '선수명'), a = t[i], b = t[i + 1]; if (!a || !b || a.r.length !== b.r.length) return null;
  const ids = [...a.src.matchAll(/data-player-seq="(\d+)"[^>]*>\s*([^<]*)</g)]; if (ids.length !== a.r.length) return a.r.length <= 1 && !ids.length ? [] : null;
  return ids.map((m, k) => { const n = siteText_(m[2]).match(/^(.*?)\s*\(([^)]*)\)$/) || ['', siteText_(m[2]), ''], v = {}; b.h.forEach((c, j) => { v[c] = b.r[k][j]; }); return { id: m[1], nm: n[1], no: n[2], v: v }; });
}
/** 선수 쪽의 경기별 줄: [{ln: 리그, r: [날짜, 상대, 선발·구원, 승패, 값|값|...]}]. 기본기록 탭과 경기별기록 탭에 함께 쓴다 */
function siteGames_(html, cols, bad) {
  const t = siteTables_(html), hd = [...html.matchAll(/(?:\d{4}년\s+([^<]+?)\s+성적|최근\s+([^<]+?)\s+\d*\s*경기)\s*</g)], out = []; /* 표 바로 앞의 제목에 리그 이름이 있다 */
  t.forEach((a, i) => {
    const b = t[i + 1], k = a.h.indexOf('상대팀') >= 0 ? a.h.indexOf('상대팀') : a.h.indexOf('상대'); if (k !== 1 || !b || a.r.length !== b.r.length) return;
    const s = a.h.indexOf('구분'), w = a.h.indexOf('결과'), l = hd.filter(x => x.index < a.at).pop(), at = cols.map(c => { const j = b.h.indexOf(c); return j < 0 && c === '병살타' ? b.h.indexOf('병살') : j; });
    a.r.forEach((x, j) => { if (/^\d\d\.\d\d$/.test(x[0] || '') && b.r[j].length === b.h.length) out.push({ ln: l ? siteText_(l[1] || l[2]) : '', r: [x[0], x[1], s < 0 ? '' : x[s] || '', w < 0 ? '' : (x[w] || '').replace('-', ''), cols.map((c, n) => at[n] < 0 || (bad && bad.indexOf(c) >= 0) ? '' : b.r[j][at[n]]).join('|')] }); });
  });
  return out;
}
/** 경기통계기록 탭: [{t: 이닝별, c: 항목, r: [[이름, 값|값|...]]}]. 상대팀별과 월별은 앱이 경기별 줄에서 바로 계산하므로 뺀다 */
function siteStats_(html) {
  const t = siteTables_(html), ti = [...html.matchAll(/<div class="[^"]*p-content-sub-title[^"]*"[^>]*>([\s\S]*?)<\/div>/g)], out = [];
  t.forEach((a, i) => {
    const b = t[i + 1]; if (a.h.length !== 1 || a.h[0] !== '구분' || !b || a.r.length !== b.r.length) return; const n = ti.filter(x => x.index < a.at).pop(), name = n ? siteText_(n[1]) : ''; if (!name || name === '상대팀별' || name === '월별') return;
    const use = b.h.map((c, j) => c === '멀티히트' ? -1 : j).filter(j => j >= 0), r = a.r.map((x, j) => b.r[j].length === b.h.length && x[0] && x[0] !== '회' ? [x[0], use.map(z => b.r[j][z]).join('|')] : null).filter(Boolean); /* 멀티히트는 이 탭에서 틀린 값이 나온다. 이름이 "회"뿐인 줄은 타석 없이 나간 경기다 */
    if (r.length) out.push({ t: name, c: use.map(z => b.h[z]), r: r });
  });
  return out;
}
/** "26.2"(목록)와 "26 2/3"(선수 쪽)을 아웃 수로 바꾼다 */
const siteOuts_ = v => { const s = String(v == null ? '' : v).trim(); if (/^\d+\.\d$/.test(s)) return Number(s.split('.')[0]) * 3 + Number(s.split('.')[1]); return s.split(' ').reduce((t, x) => t + (/^\d\/3$/.test(x) ? Number(x[0]) : 3 * (Number(x) || 0)), 0); };

/** 경기 목록: [{s: 경기 번호, d: 날짜, c: 리그 종류}]. 표를 찾지 못하면 null */
function siteBoxes_(html) {
  const t = siteTables_(html).find(x => x.h[0] === '경기일시'); if (!t) return null;
  return (t.src.match(/<tr[\s\S]*?<\/tr>/g) || []).map(r => ({ s: (r.match(/gameScheduleSeq=(\d+)/) || [])[1], d: (siteText_(r).match(/\d{4}-\d\d-\d\d/) || [])[0], c: (r.match(/leagueCategory=(\w+)/) || [])[1] || 'NORMAL' })).filter(x => x.s && x.d);
}
/** 경기 기록지 한 장에서 우리 수비와 출전을 센다: {f: [[협회 번호, 자리, 처리한 타구, 실책]], a: [[협회 번호, 자리, 선발이면 1]], e: 팀 실책, u: 누구 것인지 모르는 실책}. 기록지 모양이 다르면 null.
    상대 타자의 칸에 "유땅"(유격수 땅볼), "3실"(3루수 실책)처럼 누가 처리했는지 자리로 적혀 있다. 그 이닝에 그 자리를 누가 봤는지는 우리 타순표의 교체와 투수표의 이닝으로 가린다.
    교체한 때가 분명하지 않은 타구는 아무에게도 넣지 않는다. mine 은 우리 선수의 협회 번호 */
const SITEPOS = { 투: 'P', 포: 'C', 1: '1B', 2: '2B', 3: '3B', 유: 'SS', 좌: 'LF', 중: 'CF', 우: 'RF' };
function siteBox_(html, mine) {
  const t = siteTables_(html), flat = s => String(s).replace(/\s/g, ''), ls = t.find(x => x.h[0] === '팀명' && x.h.indexOf('R') > 0 && x.h.indexOf('E') > 0); if (!ls) return null;
  const rows = b => (b.src.match(/<tr[\s\S]*?<\/tr>/g) || []).slice(1).map(r => ({ id: (r.match(/data-player-seq="(\d+)"/) || [])[1] || '', c: (r.match(/<t[hd][^>]*>[\s\S]*?<\/t[hd]>/g) || []).map(siteText_) })).filter(r => r.id);
  const bat = t.filter(x => x.h.indexOf('타석') > 0 && x.h.indexOf('타율') > 0).map(x => ({ n: flat(x.h[0]), r: rows(x) })), hits = b => b.r.filter(r => mine.indexOf(r.id) >= 0).length, us = bat.filter(hits).sort((a, b) => hits(b) - hits(a))[0], op = bat.find(b => b !== us);
  if (!us || !op) return { f: [], a: [], e: 0, u: 0 }; /* 몰수 경기처럼 기록이 없는 경기 */
  const nm = n => ls.r.findIndex(r => flat(r[0]) === n), me = nm(us.n) >= 0 ? nm(us.n) : nm(op.n) >= 0 ? 1 - nm(op.n) : bat.indexOf(us) /* 지난해 기록지는 점수표와 타순표의 우리 팀 이름이 다르다 */, first = me === 0, e = Number((ls.r[me] || [])[ls.h.indexOf('E')]) || 0, at = {}, slot = {}, add = {};
  us.r.forEach(r => { r.k = r.c[2]; r.pa = r.c.slice(3, -7).map((c, i) => c ? i + 1 : 0).filter(Boolean); (slot[r.c[0]] = slot[r.c[0]] || []).push(r); });
  Object.keys(slot).forEach(s => slot[s].forEach((r, i, l) => {
    const L = r.pa[r.pa.length - 1] || 0, moved = l.some(x => x !== r && x.id === r.id), other = us.r.some(x => x !== r && x.k === r.k && x.c[0] !== r.c[0]); let a = 1, b = 99;
    if (i) { a = moved || other || !L ? 100 : r.pa[0] + (first ? 0 : 1); } /* 교체로 들어온 선수: 처음 타석에 선 이닝부터는 분명하다 */
    if (i < l.length - 1) b = moved ? 1 : Math.max(i ? 0 : 1, first ? L - 1 : L); /* 나간 선수: 마지막 타석 앞까지는 분명하다 */
    if (other && !i) b = 1; /* 같은 자리가 다른 타순에도 있으면 경기 중에 자리를 옮긴 것이다 */
    if (r.k !== 'P' && a <= b) (at[r.k] = at[r.k] || []).push([r.id, a, b]);
  }));
  const pt = t.find(x => flat(x.h[0]) === us.n && x.h.indexOf('투구수') > 0), ip = pt ? pt.h.indexOf('이닝') : -1; let o = 0; const ps = pt ? rows(pt).map(r => { const n = siteOuts_(r.c[ip + r.c.length - pt.h.length]), x = [r.id, o, o + n]; o += n; return x; }) : [];
  const who = (k, i) => { const l = k === 'P' ? ps.filter((x, j) => x[1] <= 3 * (i - 1) && (x[2] >= 3 * i || j === ps.length - 1) && !ps.some(y => y !== x && y[1] === y[2] && y[1] === 3 * (i - 1))) : (at[k] || []).filter(x => x[1] <= i && i <= x[2]); return l.length === 1 ? l[0][0] : ''; };
  op.r.forEach(r => r.c.slice(3, -7).forEach((c, i) => c.split(/[ ,]+/).forEach(w => { const m = w.match(/^([투포123유좌중우])(땅|비|직|라|파|병|삼중|희비|희번|희타|번|인플|실)$/); if (!m) return; const k = SITEPOS[m[1]], p = who(k, i + 1); if (!p) return; const x = add[p + '|' + k] = add[p + '|' + k] || [p, k, 0, 0]; x[m[2] === '실' ? 3 : 2]++; })));
  /* 출전: 타순의 첫 줄이 선발이고, 그 밑은 교체나 자리 이동이다. 투수는 투수표를 본다 */
  const a = [], put = (id, k, s) => { if (!a.some(x => x[0] === id && x[1] === k)) a.push([id, k, s]); }; us.r.forEach(r => { if (r.k !== 'P' || !ps.length) put(r.id, r.k, slot[r.c[0]][0] === r ? 1 : 0); }); ps.forEach((x, i) => put(x[0], 'P', i ? 0 : 1));
  const f = Object.keys(add).map(x => add[x]); return { f: f, a: a, e: e, u: Math.max(0, e - f.reduce((n, x) => n + x[3], 0)) };
}
/** 아직 읽지 않은 경기를 맡아 둔다. 협회가 고칠 수 있어 일주일 안의 경기는 하루 한 번 다시 읽는다 */
function siteTodo_(job, l, day) {
  const have = read_('SF'), q = siteQ_().filter(j => j !== job);
  l.filter(x => x.d < day).forEach(x => { const r = have.find(z => z.id === x.s), j = ['경기', x.d.slice(0, 4), x.s, x.d, x.c].join('|'); if ((!r || (Date.parse(day) - Date.parse(x.d) <= 7 * 864e5 && r.at.slice(0, 10) < day)) && q.indexOf(j) < 0) q.push(j); });
  siteSet_({ gq: JSON.stringify(q), gat: now_(), gerr: '', gwait: '', gfail: '' });
}
/** 앱에 보낼 수비와 출전: {시즌: {e: 팀 실책, u: 누구 것인지 모르는 실책, d: [읽은 경기 날짜], t: [[선수id, 출전, 선발]], l: [[선수id, 자리, 처리한 타구, 실책, 선발, 교체]]}} */
function siteField_() {
  const own = {}, out = {}, open = v => { try { const l = JSON.parse(v); return Array.isArray(l) ? l : []; } catch (err) { return []; } }; /* 시트에서 손으로 고치다 깨진 칸은 비운 것으로 본다 */ read_('SP').forEach(x => { if (x.p) own[x.id] = x.p; });
  read_('SF').forEach(r => {
    const o = out[r.y] = out[r.y] || { e: 0, u: 0, d: [], m: {}, t: {} }, at = (p, k) => o.m[p + '|' + k] = o.m[p + '|' + k] || [p, k, 0, 0, 0, 0], g = {}; o.e += Number(r.e) || 0; o.u += Number(r.u) || 0; if (r.a !== '[]') o.d.push(r.d);
    open(r.f).forEach(x => { const p = own[x[0]]; if (!p) { o.u += x[3]; return; } const z = at(p, x[1]); z[2] += x[2]; z[3] += x[3]; });
    open(r.a).forEach(x => { const p = own[x[0]]; if (!p) return; at(p, x[1])[x[2] ? 4 : 5]++; g[p] = g[p] || x[2]; });
    Object.keys(g).forEach(p => { const z = o.t[p] = o.t[p] || [p, 0, 0]; z[1]++; if (g[p]) z[2]++; });
  });
  const vals = m => Object.keys(m).map(k => m[k]); Object.keys(out).forEach(y => { const o = out[y]; out[y] = { e: o.e, u: o.u, d: o.d.sort(), t: vals(o.t), l: vals(o.m) }; }); return out;
}

let SITEAT = 0;
function siteGet_(path) {
  const w = SITEAT + 1100 - Date.now(); if (w > 0) Utilities.sleep(w);
  let r; try { r = UrlFetchApp.fetch(SITE + path, { muteHttpExceptions: true }); } catch (err) { SITEAT = Date.now(); bad_('협회 홈페이지에 연결하지 못했습니다.'); }
  SITEAT = Date.now(); if (r.getResponseCode() !== 200) bad_('협회 홈페이지가 응답하지 않았습니다. (' + r.getResponseCode() + ')');
  return r.getContentText('UTF-8').replace(/<!--[\s\S]*?-->/g, '');
}
/** 한 해의 팀 목록. 리그가 여러 개면 모두 읽어 더한다. {tn: 팀 이름, b: {선수: {nm, no, raw, n: 합계}}, p: {...}} */
function siteTeam_(team, y) {
  const out = { tn: '', b: {}, p: {} };
  ['b','p'].forEach(k => {
    const u = '/teamPage/scheduleRecord/get' + (k === 'b' ? 'Batter' : 'Pitcher') + 'Record.hs?teamSeq=' + team + '&searchYear=' + y, h0 = siteGet_(u), tops = siteOpts_(h0, 'searchTopLeagueSeq'), map = k === 'b' ? SITEBAT : SITEPIT, tn = h0.match(/<title>\s*([\s\S]*?)\s+(?:타자|투수)\s/); if (tn) out.tn = siteText_(tn[1]);
    const take = (html, url) => {
      const pages = Math.min(5, Math.max.apply(null, [1].concat([...html.matchAll(/getPage\((\d+)\)/g)].map(m => Number(m[1]))))), seen = {};
      for (let n = 1; n <= pages; n++) { const l = siteList_(n === 1 ? html : siteGet_(url + '&num=' + n)); if (!l) bad_('협회 홈페이지의 표 모양이 바뀌어 읽지 못했습니다.');
        l.forEach(x => { if (seen[x.id]) return; seen[x.id] = 1; const o = out[k][x.id] || (out[k][x.id] = { nm: x.nm, no: x.no, raw: '', n: {} }); o.nm = x.nm; o.no = x.no; o.raw += Object.keys(x.v).map(c => x.v[c]).join('|') + ';'; o.oa = o.raw.split(';').length === 2 ? x.v['피안타율'] || '' : '';
          Object.keys(map).forEach(c => { const f = map[c]; o.n[f] = (o.n[f] || 0) + (f === 'IP' ? siteOuts_(x.v[c]) : parseFloat(x.v[c]) || 0); }); }); }
    };
    if (!siteList_(h0)) bad_('협회 홈페이지의 표 모양이 바뀌어 읽지 못했습니다.');
    const pick = l => l.find(x => x.on) || l[0], t0 = pick(tops);
    tops.forEach(t => { const ut = u + '&searchTopLeagueSeq=' + t.v + '&leagueCategory=' + t.c, h1 = t === t0 ? h0 : siteGet_(ut), lows = siteOpts_(h1, 'searchLowerLeagueSeq'), l0 = pick(lows); if (!lows.length) return take(h1, ut); lows.forEach(l => { const ul = ut + '&searchLowerLeagueSeq=' + l.v; take(l === l0 ? h1 : siteGet_(ul), ul); }); });
  });
  Object.keys(out.p).forEach(i => { const n = out.p[i].n; n.ERA = n.IP ? Math.round(n.ER * 21 / n.IP * 100) / 100 : 0; n.IP = Math.round(n.IP / 3 * 1000) / 1000; });
  return out;
}
/** 선수 한 명의 한 해 상세 기록: {리그 이름: {g: 경기별 줄, s: 통계}} */
function siteOne_(y, q, k) {
  const u = rt => '/player/getPlayerDetail.hs?playerSeq=' + q + '&playerType=' + (k === 'p' ? 'pitcher' : 'batter') + '&recordType=' + rt + '&searchYear=' + y, cols = k === 'p' ? SITEP : SITEB, out = {}, box = n => out[n] || (out[n] = { g: [], s: [] });
  ['game','stats'].forEach(rt => { const h0 = siteGet_(u(rt)), ls = siteOpts_(h0, 'search_league'), l0 = ls.find(x => x.on) || ls[0];
    ls.forEach(l => { const h = l === l0 ? h0 : siteGet_(u(rt) + '&searchLeagueSeq=' + l.v + '&leagueCategory=' + l.c); if (rt === 'game') box(l.t).g = siteGames_(h, cols).map(x => x.r); else box(l.t).s = siteStats_(h); }); });
  /* 경기별기록 탭에는 빠진 경기가 있다. 기본기록 탭의 최근 10경기에서 채운다 */
  const cnt = {}; siteGames_(siteGet_(u('basic')), cols, k === 'p' ? SITEBAD : null).forEach(x => { const b = box(x.ln), key = x.ln + x.r[0] + x.r[1]; cnt[key] = (cnt[key] || 0) + 1; if (b.g.filter(r => r[0] === x.r[0] && r[1] === x.r[1]).length < cnt[key]) b.g.push(x.r); });
  return out;
}
/* 맡아 둔 일: "2026|623|p"(선수), "목록|2025", "경기목록|2026", "경기|2026|677|2026-03-01|NORMAL"(기록지) */
const siteQ_ = () => { try { const l = JSON.parse(conf_().gq || '[]'); return Array.isArray(l) ? l : []; } catch (err) { return []; } };
const siteSet_ = o => Object.keys(o).forEach(k => put_('C', { id: k, val: o[k] }));
/** 등번호와 성이 같은 우리 선수가 한 명뿐이면 잇는다. 이름이 가려져 있지 않으면 이름 전체를 본다 */
function siteMatch_(x, ps, sp) {
  const same = (a, b) => String(a) !== '' && String(b) !== '' && Number(a) === Number(b), like = n => /[O○*]/.test(x.nm) ? n.slice(0, 1) === x.nm.slice(0, 1) : n === x.nm;
  const l = ps.filter(p => p.role !== '마스터' && p.st !== '탈퇴' && same(p.no, x.no) && like(p.name) && !sp.some(z => z.p === p.id)), ex = l.filter(p => String(p.no) === String(x.no)), twin = sp.filter(z => z.id !== x.id && same(z.no, x.no) && z.nm === x.nm);
  const r = twin.some(z => String(z.no) === String(x.no)) ? [] : ex.length || twin.length ? ex : l; return r.length === 1 ? r[0].id : ''; /* 0번과 00번이 함께 있으면 똑같이 적은 번호만 잇는다 */
}
/** 팀 목록을 저장하고, 숫자가 바뀐 선수를 맡아 둔다 */
function siteKeep_(y, x) {
  const sp = read_('SP'), sr = read_('SR'), ps = read_('P'), q = siteQ_(), id = k => Object.keys(x[k]);
  id('b').concat(id('p')).filter((v, i, l) => l.indexOf(v) === i).forEach(v => {
    const b = x.b[v], p = x.p[v], o = b || p; let r = sp.find(z => z.id === v); if (!r) { r = { id: v, nm: '', no: '', p: '', how: '', y: '', b: '', t: '' }; sp.push(r); }
    if (r.y <= y) Object.assign(r, { nm: o.nm, no: o.no, y: y, b: b ? b.n.G : '', t: p ? p.n.G : '' });
  });
  sp.forEach(r => { if (!r.p && r.how !== '제외') { r.p = siteMatch_(r, ps, sp); if (r.p) r.how = '자동'; } });
  ['b','p'].forEach(k => id(k).forEach(v => { const K = k === 'b' ? 'B' : 'P', rid = y + '|' + v + '|' + K, i = sr.findIndex(z => z.id === rid), o = x[k][v], job = y + '|' + v + '|' + k, row = { id: rid, y: y, q: v, k: K, ln: '', g: JSON.stringify(Object.assign({ OA: o.oa }, o.n)), s: o.raw, at: now_() };
    if (i < 0 || sr[i].s !== o.raw || !sr.some(z => z.y === y && z.q === v && z.k === k)) { if (q.indexOf(job) < 0) q.push(job); } if (i < 0) sr.push(row); else sr[i] = row; }));
  if (q.indexOf('경기목록|' + y) < 0) q.push('경기목록|' + y);
  writeAll_('SP', sp); writeAll_('SR', sr); siteSet_({ gq: JSON.stringify(q), gtn: x.tn, gyrs: (conf_().gyrs || '').split(',').concat(y).filter((v, i, l) => v && l.indexOf(v) === i).sort().join(',') }); siteApply_();
}
/** 이어진 선수의 시즌 합계를 기록실(타자기록, 투수기록)에 넣는다 */
function siteApply_() {
  const sp = read_('SP').filter(x => x.p), ps = read_('P'), sr = read_('SR');
  [['B','B',BAT],['P','T',PIT]].forEach(a => { const rows = read_(a[1]); let hit = 0;
    sr.filter(r => r.k === a[0]).forEach(r => { const l = sp.find(x => x.id === r.q), p = l && ps.find(x => x.id === l.p); if (!p) return; const o = recRow_(Object.assign(JSON.parse(r.g), { name: p.name, no: p.no }), a[2], r.y), i = rows.findIndex(x => x.id === o.id);
      if (i >= 0 && a[2].every(k => Number(rows[i][k]) === Number(o[k]))) return; hit = 1; if (i < 0) rows.push(o); else rows[i] = o; });
    if (hit) writeAll_(a[1], rows); });
}
/** 상세 기록을 저장한다. 협회 쪽에서 사라진 오래된 경기 줄은 전에 받아 둔 것을 지킨다 */
function siteSave_(job, x) {
  const [y, q, k] = job.split('|'), sr = read_('SR');
  Object.keys(x).forEach(ln => { const id = job + '|' + ln, i = sr.findIndex(r => r.id === id); let g = x[ln].g; if (i >= 0) try { g = g.concat(JSON.parse(sr[i].g).filter(o => !g.some(r => r[0] === o[0]))); } catch (err) { /* 시트에서 손으로 고치다 깨진 줄은 버린다 */ }
    g.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0); put_('SR', { id: id, y: y, q: q, k: k, ln: ln, g: JSON.stringify(g), s: JSON.stringify(x[ln].s), at: now_() }); });
  siteSet_({ gq: JSON.stringify(siteQ_().filter(j => j !== job)), gat: now_(), gerr: '', gfail: '' });
}
/** 15분마다 불린다. 아침 6시가 지나면 하루 한 번 팀 목록을 보고, 맡아 둔 선수를 2분 동안 읽는다. 남으면 다음 번에 이어서 한다 */
function site_() {
  const c = conf_(), now = now_(), day = now.slice(0, 10), lock = CacheService.getScriptCache(); if (c.gon !== 'on' || !c.gteam || (c.gwait && c.gwait > now) || lock.get('SITE')) return 0;
  lock.put('SITE', '1', 330); const t0 = Date.now(); let n = 0;
  try {
    if ((c.gday || '') < day && now.slice(11) >= '06:00') { const x = siteTeam_(c.gteam, day.slice(0, 4)); locked_(() => { siteKeep_(day.slice(0, 4), x); siteSet_({ gday: day, gat: now, gerr: '', gwait: '', gfail: '' }); }); n++; }
    for (let q = siteQ_(); q.length && Date.now() - t0 < 120000; q = siteQ_()) {
      const job = q[0], a = job.split('|');
      if (a[0] === '목록') { const x = siteTeam_(c.gteam, a[1]); locked_(() => { siteSet_({ gq: JSON.stringify(siteQ_().filter(j => j !== job)) }); siteKeep_(a[1], x); siteSet_({ gat: now_(), gerr: '', gwait: '', gfail: '' }); }); }
      else if (a[0] === '경기목록') { const l = siteBoxes_(siteGet_('/teamPage/scheduleRecord/getGameRecord.hs?teamSeq=' + c.gteam + '&num=1&searchStartGameDate=' + a[1] + '-01-01&searchEndGameDate=' + a[1] + '-12-31&rowSize=100')); if (!l) bad_('협회 홈페이지의 경기 목록 모양이 바뀌어 읽지 못했습니다.'); locked_(() => siteTodo_(job, l, day)); }
      else if (a[0] === '경기') { const x = siteBox_(siteGet_('/schedule/getGameRecord.hs?leagueCategory=' + a[4] + '&gameScheduleSeq=' + a[2]), read_('SP').map(r => r.id)); if (!x) bad_('협회 홈페이지의 경기 기록지 모양이 바뀌어 읽지 못했습니다.'); locked_(() => { put_('SF', { id: a[2], y: a[1], d: a[3], f: JSON.stringify(x.f), a: JSON.stringify(x.a), e: x.e, u: x.u, at: now_() }); siteSet_({ gq: JSON.stringify(siteQ_().filter(j => j !== job)), gat: now_(), gerr: '', gfail: '' }); }); }
      else { const x = siteOne_(a[0], a[1], a[2]); locked_(() => siteSave_(job, x)); }
      forget_(); n++;
    }
  } catch (err) { /* 안 되면 3시간 뒤에 다시 한다. 자꾸 두드리지 않는다 */
    const t = new Date(Date.now() + 3 * 36e5); locked_(() => siteSet_({ gfail: (Number(conf_().gfail) || 0) + 1, gerr: String(err && err.message || err).slice(0, 200), gwait: Utilities.formatDate(t, TZ, 'yyyy-MM-dd HH:mm') })); console.error('협회 기록', err && err.stack || err);
  }
  lock.remove('SITE'); return n;
}
/** 한 선수의 상세 기록을 앱에 보낸다. 팀원이면 누구나 본다 */
function siteRecs_(d) {
  const q = read_('SP').filter(x => x.p && x.p === String(d.p)).map(x => x.id), open = t => { try { return JSON.parse(t); } catch (err) { return []; } };
  return read_('SR').filter(r => q.indexOf(r.q) >= 0).map(r => r.k === 'b' || r.k === 'p' ? { y: r.y, k: r.k, ln: r.ln, g: open(r.g), s: open(r.s) } : { y: r.y, k: r.k, n: open(r.g) });
}
const siteState_ = c => c.gteam ? { on: c.gon === 'on', team: c.gteam, tn: c.gtn || '', at: c.gat || '', err: c.gerr || '', left: siteQ_().length, yrs: (c.gyrs || '').split(',').filter(Boolean) } : null;
/** 상세 기록이 있는 선수: {선수id: 'bp'}. b는 타자, p는 투수 */
const siteLinks_ = () => read_('SP').reduce((o, x) => { if (x.p) o[x.p] = (x.b ? 'b' : '') + (x.t ? 'p' : ''); return o; }, {});

/* ---------- 폰 알림 ----------
   웹 푸시 표준(RFC 8291, 8292)으로 이 서버가 바로 보낸다. 따로 가입하는 서비스가 없다.
   내용은 받는 폰만 풀 수 있게 암호로 바꿔 보낸다. */
let DEV = null; /* 지금 요청을 보낸 기기 */
const SPONSOR = ['오늘은좋은날', '대표자 김현세']; /* 처음 값. 단장이 앱에서 바꾸거나 비우면 그 값을 쓴다 */
const PTYPE = ['notice','vote','line','mvp','game','fee','staff'];
const PHOST = /^https:\/\/(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)\/\S{8,900}$/; /* 아무 주소로나 보내지 않는다 */
function quiet_(fn) { try { fn(); } catch (err) { console.error('알림', err && err.stack || err); } }
const staffIds_ = boss => read_('P').filter(p => p.st !== '탈퇴' && (boss ? boss_(p) : staff_(p))).map(p => p.id);
/** 이 기기의 알림을 켜고, 끄고, 시험한다 */
function pushAct_(a, d, me, dev) {
  if (a === 'push.on') {
    const x = d.sub || {}, k = x.keys || {}, off = list_(d.off || [], 9).filter(t => PTYPE.indexOf(t) >= 0).join(',');
    if (!PHOST.test(String(x.endpoint || ''))) bad_('이 브라우저의 알림은 보낼 수 없습니다. 크롬이나 사파리로 열어주세요.');
    if (!onCurve_(unb64_(k.p256dh)) || unb64_(k.auth).length !== 16) bad_('알림 정보가 올바르지 않습니다. 알림을 껐다가 다시 켜주세요.');
    if (/^https:\/\/[a-z0-9.\/_-]{4,120}$/i.test(String(d.url || ''))) PropertiesService.getScriptProperties().setProperty('APPURL', d.url);
    locked_(() => { drop_('S', s => s.ep === x.endpoint && s.id !== dev.id); put_('S', { id: dev.id, p: me.id, ep: x.endpoint, key: k.p256dh, auth: k.auth, off: off, at: now_(), err: '' }); });
  } else if (a === 'push.off') locked_(() => drop_('S', s => s.id === dev.id));
  else if (a === 'push.test') {
    const mine = read_('S').filter(s => s.id === dev.id); if (!mine.length) bad_('먼저 알림을 켜주세요.');
    const r = send_(mine, { t: '시험 알림', b: me.name + ' 선수, 알림이 잘 옵니다.', g: 'home', k: 'test' }); if (!r.sent) bad_('알림을 보내지 못했습니다. (' + (r.err || '오류') + ') 알림을 껐다가 다시 켜주세요.');
  } else bad_('알 수 없는 요청입니다.');
  return { state: state_(me) };
}
/** 저장한 일 때문에 새로 알릴 것이 생겼으면 바로 보낸다 */
function tell_(a, d) {
  if (a === 'game.save' && d.moved) { const g = need_('G', d.id); push_(read_('P').filter(p => p.st === '활동').map(p => p.id), 'game', { t: '일정이 바뀌었습니다', b: gname_(g) + (g.time ? ' ' + g.time : '') + (g.meet ? ', ' + g.meet + '까지 모임' : '') + (g.place ? ', ' + g.place : ''), g: 'vote:' + g.id, k: 'chg|' + g.id }); }
  if (a === 'game.off' && !d.why) { const g = need_('G', d.id), id = 'off|' + g.id + '|' + g.date; if (read_('H').some(h => h.id === id)) { locked_(() => drop_('H', h => h.id === id)); push_(read_('P').filter(p => p.st === '활동').map(p => p.id), 'game', { t: '취소를 되돌렸습니다', b: gname_(g) + (g.time ? ' ' + g.time : '') + ' 예정대로 합니다.', g: 'vote:' + g.id, k: id }); } return; }
  if (['post.save','loan.save','loan.back','game.off','lineup.done'].indexOf(a) >= 0 || (a === 'vote' && d.late)) run_(true);
}
const gday_ = g => { const t = new Date(g.date + 'T00:00:00Z'); return (t.getUTCMonth() + 1) + '/' + t.getUTCDate() + '(' + '일월화수목금토'[t.getUTCDay()] + ')'; };
const gname_ = g => gday_(g) + ' ' + (g.kind === '행사' ? g.opp || g.type : g.kind !== '연습' ? g.opp + '전' : g.type === '연습경기' ? '연습경기' + (g.opp ? ' ' + g.opp + '전' : '') : g.type && g.type !== '기타' ? g.type : g.opp || '연습');
/** 15분마다 실행된다 */
function 알림보내기() { forget_(); try { run_(false); } finally { quiet_(site_); } }
/** 지금 보낼 알림을 골라 보낸다. 아직 안 한 사람에게만 가고, 하면 저절로 멈춘다.
    예약 실행은 아침 8시부터 밤 10시까지, 방금 저장한 일은 아침 7시부터 밤 10시까지 보낸다. 그 밖의 시간에 생긴 일은 다음 날 아침 8시에 보낸다. 일정 취소만 언제든 보낸다 */
function run_(soon) {
  const now = now_(), day = now.slice(0, 10), hm = now.slice(11), open = hm >= (soon ? '07:00' : '08:00') && hm < '22:00', c = conf_().again, gap = (c === undefined || c === '' ? 3 : Number(c)) * 60;
  /* 먼저 적고 보낸다. 두 번 보내는 것보다 한 번 빠지는 쪽이 낫다 */
  const jobs = locked_(() => { const sent = {}; read_('H').forEach(h => { sent[h.id] = h; }); const l = jobs_(day, hm, now).filter(j => { const h = sent[j.id]; if (!open && !j.any) return false; return !h || (gap > 0 && Number(h.c) < j.max && min_(now) - min_(h.at) >= Math.max(gap, j.gap || 0) - 5); });
    if (l.length) { const all = read_('H'); l.forEach(j => { const h = all.find(x => x.id === j.id); j.c = h ? Number(h.c) + 1 : 1; if (h) { h.at = now; h.c = j.c; } else all.push({ id: j.id, at: now, n: '', c: 1 }); }); writeAll_('H', all.length > 600 ? all.slice(-400) : all); } return l; });
  const n = {}; jobs.forEach(j => quiet_(() => { n[j.id] = push_(j.to, j.type, Object.assign(j.msg, j.c > 1 ? { t: '다시 알림: ' + j.msg.t } : {})).sent; }));
  if (jobs.length) locked_(() => writeAll_('H', read_('H').map(h => n[h.id] === undefined ? h : Object.assign(h, { n: n[h.id] })))); return jobs.length;
}
/** 지금 시점에 알릴 일의 목록. to: 아직 안 한 사람, max: 다시 알리는 것까지 더한 횟수, gap: 이 알림만의 최소 간격(분), any: 밤에도 보냄 */
function jobs_(day, hm, now) {
  const out = [], ps = read_('P'), nm = {}, on = ps.filter(p => p.st === '활동').map(p => p.id), att = {}, ask = conf_().appVote !== 'off'; ps.forEach(p => { nm[p.id] = p.name; });
  const step = (s, n) => { const t = new Date(s + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }, tmr = step(day, 1), G = read_('G'), byId = {}; G.forEach(g => { byId[g.id] = g; });
  const job = (id, to, type, o, t, b, g) => { if (to.length) out.push(Object.assign({ id: id, to: to, type: type, max: 1, msg: { t: t, b: b, g: g, k: id } }, o)); };
  read_('A').forEach(a => { att[a.id] = a.s; const g = byId[a.g]; if (a.chk === '확인필요' && g && !g.off && g.date >= day) job('late|' + a.id, staffIds_().filter(i => i !== a.p), 'staff', { max: 3 }, '마감 뒤 참석 변경', nm[a.p] + ' ' + (a.prev || '답 없음') + ' → ' + a.s + ', ' + gname_(g) + '. 확인해 주세요.', 'chk'); });
  const mv = {}; read_('J').forEach(v => { mv[v.id] = 1; }); const paid = {}, wait = {}; read_('F').forEach(f => { paid[f.id] = 1; if (f.st === '확인중') wait[f.g] = (wait[f.g] || 0) + 1; });
  G.forEach(g => {
    const n = gname_(g), t = g.time ? ' ' + g.time : '', key = g.id + '|' + g.date, st = p => att[g.id + '|' + p], came = p => st(p) === '참석' || st(p) === '지각';
    if (g.off) { if (g.date >= day) job('off|' + key, on, 'game', { any: 1 }, '일정 취소', n + t + '. 이유: ' + g.off, 'vote:' + g.id); return; }
    if (g.rs === '' && g.date >= day) {
      if (ask && g.poll !== 'off') { const m = match_(g), last = m ? due_(g) : step(g.date, -1), none = on.filter(p => !st(p)); /* 경기는 투표 마감 전날 저녁부터 마감까지, 연습과 행사는 전날 낮부터 */
        if (m && ((last === tmr && hm >= '19:00') || last === day)) job('vote|' + key, none, 'vote', { max: 8 }, '참석을 답해 주세요', n + t + '. ' + (last === day ? '오늘' : '내일') + ' 밤 12시에 마감합니다.', 'vote:' + g.id);
        if (!m && last === day && hm >= '12:00') job('vote|' + key, none, 'vote', { max: 4 }, '참석을 답해 주세요', n + t + '. 내일입니다.', 'vote:' + g.id); }
      if (g.date === tmr && hm >= '19:00') job('eve|' + key, g.poll === 'off' ? on : on.filter(came), 'game', {}, g.kind === '행사' ? '내일 행사가 있습니다' : g.kind === '연습' ? '내일 연습이 있습니다' : '내일 경기가 있습니다', n + t + (g.meet ? ', ' + g.meet + '까지 모임' : '') + (g.place ? ', ' + g.place : ''), 'vote:' + g.id);
    }
    if (mvpOk_(g) && mvpOpen_(g) && ps.filter(p => came(p.id)).length > 1) { const e = new Date((mvpEnd_(g) + 1440) * 60000).toISOString(); job('mvp|' + key, on.filter(p => !mv[g.id + '|' + p]), 'mvp', { max: 8 }, 'MVP를 뽑아 주세요', n + '. ' + (e.slice(0, 10) === day ? '오늘 ' : '내일 ') + e.slice(11, 16) + '까지 두 명을 고릅니다.', 'mvp:' + g.id); }
    if (Number(g.fee) && g.date < day && g.date >= step(day, -7) && hm >= '12:00') job('fee|' + g.id, on.filter(p => came(p) && !paid[g.id + '|' + p]), 'fee', { max: 3, gap: 1440 }, '연습비를 입금해 주세요', n + ' 연습비 ' + String(Number(g.fee)).replace(/\B(?=(\d{3})+$)/g, ',') + '원', 'fee:' + g.id);
    if (wait[g.id] && hm >= '12:00') job('feeok|' + g.id, staffIds_(), 'staff', { max: 3, gap: 1440 }, '연습비 입금을 확인해 주세요', n + ', ' + wait[g.id] + '명이 입금했다고 눌렀습니다.', 'fee:' + g.id);
  });
  /* 라인업: 작성완료나 수정완료를 누를 때마다 한 번. 참석하는 선수와 라인업에 든 선수에게 가고, 누른 사람에게는 가지 않는다. 밤에 눌렀으면 다음 날 아침에 가고, 경기 날에는 언제든 간다 */
  const hs = read_('H').map(h => h.id); read_('L').forEach(l => {
    const p = pub_(l), g = byId[l.id]; if (!p || !g || g.off || g.rs !== '' || g.date < day) return; const k = 'line|' + g.id + '|', id = k + p.n, before = hs.some(h => h.indexOf(k) === 0 && h !== id), inl = p.order.concat(Object.keys(p.pos).map(x => p.pos[x]));
    job(id, on.filter(i => i !== p.p && (g.poll === 'off' || ['참석','지각'].indexOf(att[g.id + '|' + i]) >= 0 || inl.indexOf(i) >= 0)), 'line', g.date === day ? { any: 1 } : {}, before ? '라인업이 수정되었습니다' : '라인업이 작성되었습니다', gname_(g) + (g.time ? ' ' + g.time : '') + '. 내 타순과 자리를 확인해 주세요.', 'line:' + g.id); });
  /* 협회 기록을 못 가져왔을 때: 홈페이지 모양이 바뀐 것은 바로, 접속이 안 된 것은 3시간 뒤에 다시 해도 안 되면 단장에게 하루 한 번 알린다 */
  const sc = conf_(); if (sc.gon === 'on' && sc.gerr && (Number(sc.gfail) >= 2 || /모양/.test(sc.gerr))) job('site|' + day, staffIds_(true), 'staff', {}, '협회 기록을 가져오지 못했습니다', sc.gerr + ' 앱에서 확인해 주세요.', 'site');
  const read = {}; read_('Z').forEach(z => { read[z.id] = 1; });
  read_('N').forEach(n => { if (n.done || (n.end && n.end < day)) return; const poll = n.kind === '투표', left = (poll ? ps.filter(p => p.st === '활동') : ps.filter(p => p.st !== '탈퇴' && forMe_(n, p))).map(p => p.id).filter(p => !read[n.id + '|' + p]);
    if (min_(now) - min_(n.at) < 2880) job('post|' + n.id, left, 'notice', { max: 3 }, poll ? '새 투표' : '새 공지', n.title, 'post:' + n.id); /* 이틀이 지난 글은 더 알리지 않는다 */
    if (poll && n.end === day && n.at.slice(0, 10) < day && hm >= '09:00') job('pollend|' + n.id, left, 'notice', { max: 4 }, '오늘 마감하는 투표', n.title, 'post:' + n.id); });
  read_('V').filter(v => v.st === '대기').forEach(v => { const p = ps.find(x => x.id === v.p); if (p && p.st !== '탈퇴') job('join|' + v.id, staffIds_(staff_(p)), 'staff', { max: 3 }, '입장 신청', p.name + ' 선수가 입장을 신청했습니다. 본인인지 확인하고 승인해 주세요.', 'dev'); });
  read_('O').forEach(o => { if (o.st === '확인중' || o.st === '반납확인중') job('loan|' + o.id + '|' + o.st, staffIds_(), 'staff', { max: 3 }, o.st === '확인중' ? '장비 대여를 확인해 주세요' : '장비 반납을 확인해 주세요', (nm[o.p] || o.who) + ', ' + o.name + ' ' + o.qty + '개', 'gear'); });
  return out;
}
/** 선수들의 기기 가운데 그 종류를 켜 둔 기기로 보낸다 */
function push_(ids, type, msg) { const to = {}; ids.forEach(i => { to[i] = 1; }); return send_(read_('S').filter(s => to[s.p] && s.off.split(',').indexOf(type) < 0), msg); }
function send_(subs, msg) {
  const r = { sent: 0, err: '' }; if (!subs.length || !prop_('VKEY')) return r;
  const body = utf8_(JSON.stringify({ t: str_(msg.t, 60), b: str_(msg.b, 180), g: msg.g || '', k: msg.k || '' })), res = UrlFetchApp.fetchAll(subs.map(s => ({ url: s.ep, method: 'post', contentType: 'application/octet-stream', muteHttpExceptions: true, payload: signed_(encrypt_(body, unb64_(s.key), unb64_(s.auth))),
    headers: { Authorization: vapid_(s.ep), TTL: '43200', Urgency: 'high', 'Content-Encoding': 'aes128gcm' } })));
  const gone = {}, bad = {}; res.forEach((x, i) => { const c = x.getResponseCode(); if (c >= 200 && c < 300) r.sent++; else { r.err = String(c); if (c === 404 || c === 410) gone[subs[i].id] = 1; else { bad[subs[i].id] = c + ' ' + str_(x.getContentText(), 80); console.error('알림 거절', c, str_(x.getContentText(), 200)); } } });
  if (Object.keys(gone).length || Object.keys(bad).length) locked_(() => { const all = read_('S'); writeAll_('S', all.filter(s => !gone[s.id]).map(s => bad[s.id] ? Object.assign(s, { err: now_() + ' ' + bad[s.id] }) : s)); }); /* 404, 410: 알림을 껐거나 앱을 지운 폰 */
  return r;
}
/* ----- 암호 계산. Apps Script 에는 타원곡선과 AES 가 없어 직접 계산한다. RFC 8291 의 예제와 같은 값이 나오는지 시험했다 ----- */
const N_ = h => BigInt('0x' + h), Z0 = BigInt(0), Z1 = BigInt(1), Z2 = BigInt(2), Z3 = BigInt(3), Z4 = BigInt(4), Z8 = BigInt(8);
const CP = N_('ffffffff00000001000000000000000000000000ffffffffffffffffffffffff'), CN = N_('ffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'), CB = N_('5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b');
const CG = [N_('6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), N_('4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')];
const mod_ = (a, m) => { const r = a % m; return r < Z0 ? r + m : r; };
function inv_(a, m) { let x = mod_(a, m), y = m, u = Z1, v = Z0; while (x > Z1) { const q = y / x, t = y - q * x; y = x; x = t; const w = v - q * u; v = u; u = w; } return mod_(u, m); }
const hex_ = b => b.map(x => ('0' + (x & 255).toString(16)).slice(-2)).join(''), big_ = b => N_(hex_(b) || '0');
const b32_ = n => { const h = ('0'.repeat(64) + n.toString(16)).slice(-64), o = []; for (let i = 0; i < 64; i += 2) o.push(parseInt(h.slice(i, i + 2), 16)); return o; };
function dbl_(P) { const X = P[0], Y = P[1], Z = P[2]; if (!Z || !Y) return [Z1, Z1, Z0]; const d = mod_(Z * Z, CP), g = mod_(Y * Y, CP), b = mod_(X * g, CP), a = mod_(Z3 * (X - d) * (X + d), CP), x = mod_(a * a - Z8 * b, CP); return [x, mod_(a * (Z4 * b - x) - Z8 * g * g, CP), mod_(Z2 * Y * Z, CP)]; }
function add_(P, Q) { if (!P[2]) return Q; if (!Q[2]) return P; const a = mod_(P[2] * P[2], CP), b = mod_(Q[2] * Q[2], CP), u = mod_(P[0] * b, CP), v = mod_(Q[0] * a, CP), s = mod_(P[1] * Q[2] * b, CP), t = mod_(Q[1] * P[2] * a, CP), h = mod_(v - u, CP), r = mod_(t - s, CP);
  if (!h) return r ? [Z1, Z1, Z0] : dbl_(P); const h2 = mod_(h * h, CP), h3 = mod_(h2 * h, CP), w = mod_(u * h2, CP), x = mod_(r * r - h3 - Z2 * w, CP); return [x, mod_(r * (w - x) - s * h3, CP), mod_(h * P[2] * Q[2], CP)]; }
function mul_(k, pt) { let R = [Z1, Z1, Z0], Q = [pt[0], pt[1], Z1]; for (let n = k; n > Z0; n /= Z2) { if (n % Z2) R = add_(R, Q); Q = dbl_(Q); } const z = inv_(R[2], CP), z2 = mod_(z * z, CP); return [mod_(R[0] * z2, CP), mod_(R[1] * z2 * z, CP)]; }
const raw_ = pt => [4].concat(b32_(pt[0]), b32_(pt[1])), pt_ = b => [big_(b.slice(1, 33)), big_(b.slice(33, 65))];
function onCurve_(b) { if (b.length !== 65 || b[0] !== 4) return false; const p = pt_(b); return p[0] < CP && p[1] < CP && mod_(p[1] * p[1] - (p[0] * p[0] * p[0] - Z3 * p[0] + CB), CP) === Z0; }
const signed_ = b => b.map(x => x > 127 ? x - 256 : x), un_ = b => b.map(x => x & 255); /* Apps Script 의 바이트는 -128~127 이다 */
const utf8_ = s => { const o = [], t = unescape(encodeURIComponent(s)); for (let i = 0; i < t.length; i++) o.push(t.charCodeAt(i)); return o; };
const hmac_ = (key, data) => un_(Utilities.computeHmacSha256Signature(signed_(data), signed_(key))), sha_ = data => un_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, signed_(data)));
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function b64_(b) { let o = ''; for (let i = 0; i < b.length; i += 3) { const n = b[i] << 16 | (b[i + 1] || 0) << 8 | (b[i + 2] || 0); o += B64[n >> 18] + B64[n >> 12 & 63] + (i + 1 < b.length ? B64[n >> 6 & 63] : '') + (i + 2 < b.length ? B64[n & 63] : ''); } return o; }
function unb64_(s) { const o = []; let n = 0, k = 0; String(s || '').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_').split('').forEach(c => { const v = B64.indexOf(c); if (v < 0) return; n = (n << 6 | v) & 0xffffff; k += 6; if (k >= 8) { k -= 8; o.push(n >> k & 255); } }); return o; }
const rand_ = n => { let o = []; while (o.length < n) o = o.concat(sha_(utf8_(random_() + random_() + (prop_('SALT') || '')))); return o.slice(0, n); };
const key_ = () => { for (;;) { const k = big_(rand_(32)); if (k > Z0 && k < CN) return k; } };
/** 서버의 알림 열쇠. 한 번만 만들고 스크립트 속성에 둔다 */
function pushKeys_() { const p = PropertiesService.getScriptProperties(); if (p.getProperty('VKEY')) return; const k = key_(); p.setProperty('VKEY', b64_(b32_(k))).setProperty('VPUB', b64_(raw_(mul_(k, CG)))); }
function sign_(text) { const d = big_(unb64_(prop_('VKEY'))), e = big_(sha_(utf8_(text))); for (;;) { const k = key_(), r = mul_(k, CG)[0] % CN, s = r ? mod_(inv_(k, CN) * (e + r * d), CN) : Z0; if (r && s) return b32_(r).concat(b32_(s)); } }
/** 보내는 서버를 증명하는 서명. 받는 서비스마다 5시간 동안 다시 쓴다 */
function vapid_(ep) {
  const aud = ep.match(/^https:\/\/[^\/]+/)[0], c = CacheService.getScriptCache(), id = 'VT' + aud; let t = c.get(id);
  if (!t) { const h = b64_(utf8_(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))) + '.' + b64_(utf8_(JSON.stringify({ aud: aud, exp: Math.floor(Date.now() / 1000) + 43200, sub: prop_('APPURL') || 'https://script.google.com/' }))); t = h + '.' + b64_(sign_(h)); c.put(id, t, 18000); }
  return 'vapid t=' + t + ', k=' + prop_('VPUB');
}
/** RFC 8291: 받는 폰의 공개키(ua)와 비밀값(auth)으로 글을 암호로 바꾼다. salt 와 k 는 시험할 때만 넣는다 */
function encrypt_(text, ua, auth, salt, k) {
  salt = salt || rand_(16); k = k || key_(); const as = raw_(mul_(k, CG)), info = s => utf8_(s + '\0'), secret = b32_(mul_(k, pt_(ua))[0]);
  const ikm = hmac_(hmac_(auth, secret), info('WebPush: info').concat(ua, as, [1])), prk = hmac_(salt, ikm), cek = hmac_(prk, info('Content-Encoding: aes128gcm').concat([1])).slice(0, 16), iv = hmac_(prk, info('Content-Encoding: nonce').concat([1])).slice(0, 12);
  return salt.concat([0, 0, 16, 0, 65], as, gcm_(cek, iv, text.concat([2])));
}
const SBOX = (() => { const s = []; let p = 1, q = 1; do { p = p ^ (p << 1 & 255) ^ (p & 128 ? 27 : 0); q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 128) q ^= 9; const r = n => (q << n | q >> 8 - n) & 255; s[p] = q ^ r(1) ^ r(2) ^ r(3) ^ r(4) ^ 99; } while (p !== 1); s[0] = 99; return s; })();
function aes_(key) { /* AES-128 한 블록 */
  const w = key.slice(); for (let i = 16, c = 1; i < 176; i += 4) { let t = w.slice(i - 4, i); if (i % 16 === 0) { t = [SBOX[t[1]] ^ c, SBOX[t[2]], SBOX[t[3]], SBOX[t[0]]]; c = c << 1 ^ (c & 128 ? 283 : 0); } for (let j = 0; j < 4; j++) w.push(w[i - 16 + j] ^ t[j]); }
  const x2 = a => (a << 1 ^ (a & 128 ? 27 : 0)) & 255;
  return b => { let s = b.map((v, i) => v ^ w[i]); for (let r = 1; r <= 10; r++) { const t = []; for (let i = 0; i < 16; i++) t[i] = SBOX[s[(i + (i % 4) * 4) % 16]]; if (r < 10) for (let c = 0; c < 16; c += 4) { const a = t.slice(c, c + 4), e = a[0] ^ a[1] ^ a[2] ^ a[3]; for (let j = 0; j < 4; j++) t[c + j] = a[j] ^ e ^ x2(a[j] ^ a[(j + 1) % 4]); } s = t.map((v, i) => v ^ w[r * 16 + i]); } return s; };
}
function gcm_(key, iv, text) {
  const E = aes_(key), R = N_('e1000000000000000000000000000000'), H = big_(E(new Array(16).fill(0))), ctr = n => iv.concat([n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255]);
  const mulH = x => { let z = Z0, v = H; const b = ('0'.repeat(128) + x.toString(2)).slice(-128); for (let i = 0; i < 128; i++) { if (b[i] === '1') z ^= v; v = v % Z2 ? v / Z2 ^ R : v / Z2; } return z; };
  const out = []; for (let i = 0; i < text.length; i += 16) { const k = E(ctr(i / 16 + 2)); for (let j = i; j < Math.min(i + 16, text.length); j++) out.push(text[j] ^ k[j - i]); }
  let y = Z0; for (let i = 0; i < out.length; i += 16) { const b = out.slice(i, i + 16); while (b.length < 16) b.push(0); y = mulH(y ^ big_(b)); } y = mulH(y ^ BigInt(text.length * 8));
  const t = E(ctr(1)); return out.concat(b16_(y).map((v, i) => v ^ t[i]));
}
const b16_ = n => b32_(n).slice(16);

/* ---------- 시트 읽고 쓰기 ---------- */
function sheet_(t) {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), def = TABLES[t];
  let sh = ss.getSheetByName(def.sheet);
  if (!sh) {
    sh = ss.insertSheet(def.sheet);
    sh.getRange(1, 1, sh.getMaxRows(), def.keys.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, def.keys.length).setValues([def.heads]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
/* 한 요청 안에서는 같은 시트를 한 번만 읽는다. 쓰면 그 시트를, 잠금을 얻으면 모두 잊고 다시 읽는다 */
const MEMO = {};
function forget_(t) { if (t) delete MEMO[t]; else Object.keys(MEMO).forEach(k => { delete MEMO[k]; }); }
function rows_(t) { return MEMO[t] || (MEMO[t] = sheet_(t).getDataRange().getDisplayValues()); }
function read_(t) {
  const keys = TABLES[t].keys, v = rows_(t);
  return v.slice(1).filter(r => r[0]).map(r => { const o = {}; keys.forEach((k, i) => { o[k] = String(r[i] == null ? '' : r[i]).trim(); }); return o; });
}
/** =, +, -, @ 로 시작하는 글이 수식으로 실행되지 않게 앞에 빈칸을 둔다. 읽을 때 빈칸은 사라진다. */
function cell_(v) { const s = String(v == null ? '' : v); return /^[=+\-@]/.test(s) ? ' ' + s : s; }
function put_(t, o) {
  const sh = sheet_(t), keys = TABLES[t].keys, ids = rows_(t).map(r => String(r[0]).trim());
  let row = ids.indexOf(String(o.id), 1) + 1;
  if (row < 2) row = sh.getLastRow() + 1;
  if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 100);
  sh.getRange(row, 1, 1, keys.length).setNumberFormat('@').setValues([keys.map(k => cell_(o[k]))]);
  forget_(t);
}
function writeAll_(t, rows) {
  const sh = sheet_(t), keys = TABLES[t].keys, last = sh.getLastRow(); forget_(t);
  /* 새 줄을 먼저 쓰고 남는 줄을 지운다. 먼저 지우면 쓰는 중에 읽은 사람에게 빈 표가 보이고, 도중에 멈추면 자료가 사라진다 */
  if (rows.length + 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), rows.length);
  if (rows.length) sh.getRange(2, 1, rows.length, keys.length).setNumberFormat('@').setValues(rows.map(o => keys.map(k => cell_(o[k]))));
  if (last > rows.length + 1) sh.getRange(rows.length + 2, 1, last - rows.length - 1, keys.length).clearContent();
}
function drop_(t, test) { const rows = read_(t), keep = rows.filter(r => !test(r)); if (keep.length !== rows.length) writeAll_(t, keep); }
function conf_() { const o = {}; read_('C').forEach(r => { o[r.id] = r.val; }); return o; }
function locked_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) bad_('여러 명이 동시에 쓰고 있습니다. 다시 눌러주세요.');
  forget_(); /* 기다리는 동안 다른 사람이 바꾼 것을 다시 읽는다 */
  try { return fn(); } finally { SpreadsheetApp.flush(); lock.releaseLock(); }
}

/* ---------- 값 검사 ---------- */
function bad_(msg, code) { const e = new Error(msg); e.user = true; e.code = code; throw e; }
const STAFF = ['단장','감독','코치','총무','주장'], TITLES = ['감독','코치','총무','주장','선수']; /* 임원진. 단장만 할 수 있는 일은 level: 'boss' 로 따로 막는다 */
/* 마스터: 단장과 권한이 같다. 단장이 선수에게 주거나(mst), 선수가 아닌 관리용 계정(role)을 만든다 */
function master_(p) { return p.role === '마스터' || p.mst === 'Y'; }
function staff_(p) { return STAFF.indexOf(p.role) >= 0 || master_(p); }
function boss_(p) { return p.role === '단장' || master_(p); }
function need_(t, id) { const r = read_(t).find(x => x.id === String(id)); if (!r) bad_('이미 지워졌거나 없는 항목입니다.'); return r; }
function str_(v, max, must) { const s = String(v == null ? '' : v).replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, max); if (must && !s) bad_('빈칸을 채워주세요.'); return s; }
/** 등번호. 00번처럼 0으로 시작하는 번호는 적은 그대로 둔다 */
function back_(v) { return /^0\d{1,2}$/.test(String(v == null ? '' : v).trim()) ? String(v).trim() : num_(v, 999); }
function num_(v, max) { const n = Math.round(Number(String(v == null ? '' : v).replace(/,/g, ''))); if (!isFinite(n) || n < 0 || n > max) bad_('숫자를 확인해 주세요.'); return n; }
function score_(v) { return v === '' || v == null ? '' : num_(v, 99); }
function one_(v, arr) { if (arr.indexOf(v) < 0) bad_('고를 수 없는 값입니다.'); return v; }
function list_(v, max) { if (!Array.isArray(v) || v.length > max) bad_('목록이 너무 깁니다.'); return v; }
function date_(v) { if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) bad_('날짜를 확인해 주세요.'); return v; }
function okId_(v) { if (!/^[a-z0-9]{4,20}$/.test(v)) bad_('잘못된 번호입니다.'); return v; }
function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k); }
function id_(c) { return c + random_().slice(0, 10); }
function random_() { return Utilities.getUuid().replace(/-/g, ''); }
function hash_(s) { return Utilities.computeHmacSha256Signature(s, prop_('SALT')).map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function today_() { return now_().slice(0, 10); }
