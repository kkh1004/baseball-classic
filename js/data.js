/* 베이스볼 클래식 - 게임 데이터 (팀, 선수, 카드) */
(function (BC) {
  'use strict';

  // ---------- 특성 ----------
  BC.BATTER_TRAITS = {
    POWER:   { name: '거포',     icon: '💥', desc: '장타 판정 +1 (2루타·3루타·홈런이 더 쉽게 나옵니다)' },
    CONTACT: { name: '교타자',   icon: '🎯', desc: '"잘 맞은 타구 아웃"(차이 2)이 1루타가 됩니다' },
    EYE:     { name: '선구안',   icon: '👁️', desc: '삼진 기준 -1, 볼넷 기준 -1 (공을 잘 고릅니다)' },
    SPEED:   { name: '준족',     icon: '⚡', desc: '도루 +2, 병살 안 당함, 출루 시 추가 진루에 강함' },
    CLUTCH:  { name: '해결사',   icon: '🔥', desc: '2루나 3루에 주자가 있으면 +2' },
    BUNT:    { name: '작전수행', icon: '🎌', desc: '번트가 항상 성공하고, 타석에서 +1' }
  };
  BC.PITCHER_TRAITS = {
    FIRE:    { name: '강속구',   icon: '🔥', desc: '직구를 던지면 +1' },
    BREAK:   { name: '마구',     icon: '🌀', desc: '변화구를 던지면 +1' },
    GROUND:  { name: '땅볼 유도', icon: '⛏️', desc: '1루 주자가 있을 때 범타는 모두 병살 시도' },
    STRIKE:  { name: '탈삼진',   icon: '⚔️', desc: '삼진 기준 +1' },
    CONTROL: { name: '제구력',   icon: '📐', desc: '볼넷이 범타 아웃으로 바뀝니다' },
    IRON:    { name: '철완',     icon: '🛡️', desc: '피로도 구간이 15구씩 늘어납니다' }
  };
  BC.CATCHER_TRAITS = {
    LEAD: { name: '볼 배합', icon: '🧠', desc: '상대 타자가 노림수를 맞혀도 보너스 -1' },
    ARM:  { name: '강견',    icon: '💪', desc: '상대 도루 성공 기준 +2, 주자가 있으면 투수 +1' }
  };

  // ---------- 팀 ----------
  // 선수 표기: [이름, 포지션, 손(R/L), 타격등급(1~7), VS오른손, VS왼손, 주력(1~3), 특성]
  // 투수 표기: [이름, 손, 구위(1~7), 역할(SP/RP), 특성 주사위 수(1~4), 특성]
  function B(team, i, a) { return { id: team + '-b' + i, role: 'B', team: team, img: 'assets/chars/' + team + '/b' + i + '.jpg', name: a[0], pos: a[1], hand: a[2], grade: a[3], vsR: a[4], vsL: a[5], spd: a[6], trait: a[7] || null }; }
  function P(team, i, a) { return { id: team + '-p' + i, role: 'P', team: team, img: 'assets/chars/' + team + '/p' + i + '.jpg', name: a[0], hand: a[1], grade: a[2], type: a[3], dice: a[4], trait: a[5] || null }; }
  function C(team, i, a) { return { id: team + '-c' + i, role: 'C', team: team, img: 'assets/chars/' + team + '/c' + i + '.jpg', name: a[0], trait: a[1] }; }

  function team(key, def) {
    def.key = key;
    def.batters = def.b.map(function (a, i) { return B(key, i + 1, a); });
    def.pitchers = def.p.map(function (a, i) { return P(key, i + 1, a); });
    def.catchers = def.c.map(function (a, i) { return C(key, i + 1, a); });
    delete def.b; delete def.p; delete def.c;
    return def;
  }

  BC.TEAMS = {
    dog: team('dog', {
      name: 'FANGS', kname: '팽스', animal: '강아지', color: '#d7141a', dark: '#8f0b10', light: '#ffd9da',
      logo: 'assets/logo/dog.png', bg: 'assets/bg/dog.jpg',
      ability: { key: 'GRIT', name: '끈기', desc: '2아웃 이후 모든 타자 +1' },
      b: [
        ['비숑', '2루수(4)', 'R', 4, 1, 0, 2, 'CONTACT'],
        ['비글', '중견수(8)', 'R', 5, 1, 1, 3, 'SPEED'],
        ['코기', '유격수(6)', 'R', 3, 0, 1, 2, 'BUNT'],
        ['허스키', '1루수(3)', 'R', 6, 0, 2, 1, 'POWER'],
        ['푸들', '좌익수(7)', 'L', 5, 2, 0, 2, 'EYE'],
        ['포메라니안', '2루수(4)', 'L', 3, 1, 0, 3, 'SPEED'],
        ['시바견', '우익수(9)', 'R', 5, 1, 1, 2, 'CLUTCH'],
        ['쉽독', '지명타자(DH)', 'L', 6, 1, 0, 1, 'POWER'],
        ['시츄', '3루수(5)', 'R', 5, 0, 1, 2, null],
        ['코커스패니얼', '좌익수(7)', 'L', 4, 1, 1, 2, 'CONTACT'],
        ['페키니즈', '3루수(5)', 'R', 4, 1, 1, 1, 'CLUTCH']
      ],
      p: [
        ['말라뮤트', 'R', 6, 'SP', 3, 'IRON'],
        ['골든리트리버', 'R', 5, 'SP', 2, 'CONTROL'],
        ['불독', 'R', 5, 'SP', 3, 'FIRE'],
        ['닥스훈트', 'L', 4, 'RP', 2, 'BREAK'],
        ['진돗개', 'R', 5, 'RP', 3, 'STRIKE'],
        ['슈나우저', 'R', 4, 'RP', 2, 'GROUND'],
        ['몰티즈', 'L', 4, 'RP', 2, 'CONTROL'],
        ['치와와', 'R', 5, 'RP', 2, 'FIRE'],
        ['파피용', 'L', 6, 'RP', 1, 'BREAK']
      ],
      c: [['퍼그', 'LEAD'], ['보더콜리', 'ARM']]
    }),
    cat: team('cat', {
      name: 'CLAWS', kname: '클로스', animal: '고양이', color: '#4751e7', dark: '#232a9a', light: '#dfe2ff',
      logo: 'assets/logo/cat.png', bg: 'assets/bg/cat.jpg',
      ability: { key: 'CATEYE', name: '고양이 눈', desc: '노림수를 맞히면 보너스 +3 (기본 +2)' },
      b: [
        ['터키시 앙고라', '2루수(4)', 'L', 4, 2, 0, 3, 'SPEED'],
        ['스핑크스', '유격수(6)', 'R', 4, 1, 1, 2, 'EYE'],
        ['이집션 마우', '중견수(8)', 'R', 4, 0, 1, 3, 'SPEED'],
        ['샴', '3루수(5)', 'R', 4, 1, 1, 2, 'CONTACT'],
        ['아메리칸 컬', '우익수(9)', 'L', 4, 1, 0, 2, 'CLUTCH'],
        ['랙돌', '1루수(3)', 'L', 6, 1, 0, 1, 'POWER'],
        ['먼치킨', '2루수(4)', 'R', 3, 1, 1, 3, 'BUNT'],
        ['코리안 숏', '지명타자(DH)', 'R', 6, 1, 1, 1, 'CLUTCH'],
        ['터키시 반', '좌익수(7)', 'L', 4, 2, 0, 2, 'EYE'],
        ['아메리칸 숏', '포수/1루수', 'R', 4, 0, 2, 1, 'CONTACT']
      ],
      p: [
        ['메인쿤', 'R', 6, 'SP', 2, 'IRON'],
        ['뱅갈', 'L', 5, 'SP', 3, 'BREAK'],
        ['러시안 블루', 'R', 5, 'SP', 2, 'CONTROL'],
        ['오리엔탈 숏헤어', 'R', 4, 'RP', 3, 'BREAK'],
        ['노르웨이 숲', 'R', 5, 'RP', 2, 'GROUND'],
        ['오시캣', 'L', 4, 'RP', 2, 'FIRE'],
        ['봄베이', 'R', 5, 'RP', 2, 'STRIKE'],
        ['라가머핀', 'L', 4, 'RP', 3, 'CONTROL'],
        ['아비시니안', 'R', 6, 'RP', 1, 'FIRE']
      ],
      c: [['스코티시 폴드', 'LEAD'], ['페르시안', 'ARM']]
    }),
    bear: team('bear', {
      name: 'PAWS', kname: '포스', animal: '곰', color: '#1b2440', dark: '#0b1022', light: '#dde3f5',
      logo: 'assets/logo/bear.png', bg: 'assets/bg/bear.jpg',
      ability: { key: 'MIGHT', name: '곰의 힘', desc: '모든 타자의 장타 판정 +1' },
      b: [
        ['북극곰', '1루수(3)', 'L', 6, 1, 0, 1, 'POWER'],
        ['말레이곰', '2루수(4)', 'R', 3, 1, 0, 2, 'BUNT'],
        ['반달가슴곰', '중견수(8)', 'R', 5, 1, 1, 2, 'SPEED'],
        ['회색곰', '3루수(5)', 'R', 5, 0, 2, 1, 'CLUTCH'],
        ['판다', '지명타자(DH)', 'R', 6, 1, 1, 1, 'POWER'],
        ['불곰', '좌익수(7)', 'L', 5, 2, 0, 1, 'EYE'],
        ['흑곰', '우익수(9)', 'R', 5, 1, 1, 2, 'CONTACT'],
        ['안경곰', '유격수(6)', 'R', 4, 1, 1, 3, 'SPEED'],
        ['태양곰', '2루수(4)', 'L', 5, 1, 0, 2, 'CONTACT'],
        ['코디악곰', '1루수(3)', 'R', 5, 0, 1, 1, 'POWER'],
        ['늘보곰', '좌익수(7)', 'L', 3, 1, 1, 2, 'EYE']
      ],
      p: [
        ['테디베어', 'R', 6, 'SP', 3, 'GROUND'],
        ['알래스카불곰', 'R', 6, 'SP', 2, 'FIRE'],
        ['히말라야곰', 'L', 5, 'SP', 2, 'IRON'],
        ['아메리카흑곰', 'R', 4, 'RP', 3, 'STRIKE'],
        ['캄차카곰', 'L', 5, 'RP', 2, 'BREAK'],
        ['시베리아곰', 'R', 4, 'RP', 2, 'GROUND'],
        ['백곰', 'R', 5, 'RP', 2, 'CONTROL'],
        ['큰발곰', 'R', 5, 'RP', 2, 'FIRE'],
        ['설산곰', 'L', 4, 'RP', 3, 'BREAK']
      ],
      c: [['그리즐리', 'ARM'], ['반달곰', 'LEAD']]
    }),
    bird: team('bird', {
      name: 'WINGS', kname: '윙스', animal: '새', color: '#f2741d', dark: '#a8460a', light: '#ffe4cf',
      logo: 'assets/logo/bird.png', bg: 'assets/bg/bird.jpg',
      ability: { key: 'FLIGHT', name: '날개', desc: '도루 +1, 안타 때 1루 주자가 한 베이스 더 갑니다' },
      b: [
        ['까마귀', '유격수(6)', 'R', 4, 1, 1, 2, 'CLUTCH'],
        ['물총새', '중견수(8)', 'L', 4, 2, 0, 3, 'SPEED'],
        ['수탉', '3루수(5)', 'R', 5, 1, 1, 2, 'POWER'],
        ['갈매기', '우익수(9)', 'R', 5, 1, 1, 2, 'CONTACT'],
        ['백로', '1루수(3)', 'L', 5, 1, 0, 1, 'EYE'],
        ['플라밍고', '좌익수(7)', 'R', 4, 0, 2, 2, 'CONTACT'],
        ['부엉이', '지명타자(DH)', 'R', 6, 1, 1, 1, 'POWER'],
        ['앵무새', '2루수(4)', 'L', 5, 2, 0, 2, 'EYE'],
        ['카나리아', '2루수(4)', 'R', 3, 1, 1, 3, 'BUNT'],
        ['참새', '중견수(8)', 'L', 3, 1, 0, 3, 'SPEED'],
        ['청둥오리', '1루수(3)', 'R', 5, 0, 1, 1, 'CLUTCH'],
        ['큰부리새', '지명타자(DH)', 'L', 5, 1, 0, 1, 'POWER']
      ],
      p: [
        ['공작', 'R', 5, 'SP', 3, 'BREAK'],
        ['올빼미', 'L', 5, 'SP', 3, 'CONTROL'],
        ['독수리', 'R', 6, 'SP', 2, 'FIRE'],
        ['타조', 'R', 5, 'RP', 2, 'IRON'],
        ['흰올빼미', 'L', 5, 'RP', 3, 'STRIKE'],
        ['펭귄', 'R', 5, 'RP', 2, 'GROUND'],
        ['펠리컨', 'R', 6, 'RP', 2, 'FIRE']
      ],
      c: [['원앙', 'LEAD'], ['딱따구리', 'ARM']]
    })
  };
  BC.TEAM_ORDER = ['dog', 'cat', 'bear', 'bird'];

  // ---------- 피로도 ----------
  BC.FATIGUE = {
    SP: [0, 41, 56, 71, 86],   // 단계 시작 투구수
    RP: [0, 21, 31, 41, 51]
  };
  BC.FATIGUE_PENALTY = [0, 1, 2, 3, 4];

  // ---------- 판정표 (차이 = 타자 합계 - 투수 합계) ----------
  // 특성/카드/이벤트가 기준선을 조정합니다.
  BC.BASE_TABLE = { K: -3, BB: 4, H1: 5, H2: 7, H3: 9, HR: 10 };

  // ---------- 전략 카드 ----------
  BC.STRATEGY_CARDS = {
    CHEER:  { name: '응원 함성',   side: 'off', icon: '📣', copies: 5, desc: '이번 타석 타자 +2' },
    FOCUS:  { name: '집중력',      side: 'any', icon: '🎲', copies: 5, desc: '이번 타석 내 주사위를 3개 굴려 높은 2개 사용' },
    READ:   { name: '노림수 간파', side: 'off', icon: '🔍', copies: 3, desc: '이번 타석 노림수가 자동으로 맞습니다' },
    HITRUN: { name: '히트 앤드 런', side: 'off', icon: '🏃', copies: 3, desc: '안타가 나오면 모든 주자가 한 베이스 더 진루, 병살 없음' },
    POWERP: { name: '전력 투구',   side: 'def', icon: '💢', copies: 5, desc: '이번 타석 투수 +2, 투구수 +6' },
    VISIT:  { name: '마운드 방문', side: 'def', icon: '🗣️', copies: 3, desc: '현재 투수의 투구수 -15' },
    SHIFT:  { name: '수비 시프트', side: 'def', icon: '🧤', copies: 4, desc: '이번 타석 1루타 기준 +1 (안타가 범타로)' },
    MIND:   { name: '역으로 찌르기', side: 'def', icon: '🃏', copies: 2, desc: '상대가 노림수를 맞혀도 보너스가 없습니다' }
  };

  // ---------- 이벤트 카드 (매 이닝 시작) ----------
  BC.EVENT_CARDS = [
    { key: 'CLEAR',   name: '맑은 하늘',     icon: '☀️', desc: '평범한 이닝입니다.', copies: 4 },
    { key: 'TAILWIND',name: '외야로 부는 바람', icon: '🌬️', desc: '이번 이닝 장타 판정 +1', copies: 2 },
    { key: 'HEADWIND',name: '맞바람',        icon: '🍃', desc: '이번 이닝 장타 판정 -1', copies: 1 },
    { key: 'RAIN',    name: '이슬비',        icon: '🌧️', desc: '이번 이닝 모든 투수 +1', copies: 2 },
    { key: 'HOMEFANS',name: '홈 관중의 함성', icon: '🏟️', desc: '홈팀 기세 +2', copies: 1 },
    { key: 'AWAYFANS',name: '원정 응원단',    icon: '🚩', desc: '원정팀 기세 +2', copies: 1 },
    { key: 'LUCKY',   name: '행운의 공',      icon: '🍀', desc: '양 팀 전략 카드 1장씩 받기', copies: 2 },
    { key: 'REST',    name: '그라운드 정비',  icon: '🧹', desc: '양 팀 현재 투수 투구수 -10', copies: 1 },
    { key: 'MAGIC',   name: '매직 이닝',      icon: '✨', desc: '이번 이닝 각 팀 첫 타자 +3', copies: 1 }
  ];

  // ---------- 미션 카드 ----------
  BC.MISSIONS = [
    { key: 'HR1',    name: '대포 발사',   desc: '홈런 1개 치기',            target: 1, stat: 'HR' },
    { key: 'XBH3',   name: '장타 행진',   desc: '2루타 이상 장타 3개',       target: 3, stat: 'XBH' },
    { key: 'K4',     name: '탈삼진 쇼',   desc: '삼진 4개 잡기',            target: 4, stat: 'Kp' },
    { key: 'SB1',    name: '발야구',      desc: '도루 1회 성공',            target: 1, stat: 'SB' },
    { key: 'DP1',    name: '철벽 내야',   desc: '병살 1회 잡기',            target: 1, stat: 'DPp' },
    { key: 'BIG3',   name: '빅 이닝',     desc: '한 이닝에 3점 이상 내기',    target: 1, stat: 'BIG' },
    { key: 'H3INN',  name: '안타 퍼레이드', desc: '한 이닝에 안타 3개',       target: 1, stat: 'HINN' },
    { key: 'PERFECT',name: '삼자범퇴',    desc: '수비에서 삼자범퇴 이닝 2번', target: 2, stat: 'SNO' }
  ];

  // ---------- 기세 트랙 ----------
  // 0 = 아래 별(출발), 18 = 위 별(스타 파워). 9 = ✕ 칸, 13 = 공 칸
  BC.TRACK_LEN = 18;
  BC.TRACK_X = 9;
  BC.TRACK_BALL = 13;
  BC.MOMENTUM = { H1: 1, BB: 1, H2: 2, H3: 2, HR: 3, K: 1, DP: 2, SB: 1, MISSION: 4 };

  // 보드판 좌표 (board.png 1254px 기준) - 홈(빨강) 레인 / 원정(파랑)은 x 좌우 대칭
  BC.BOARD = {
    size: 1254,
    starBottom: [628, 1003], starTop: [628, 296],
    lane: [[536, 966], [496, 919], [455, 873], [413, 827], [370, 781], [326, 736], [283, 692], [240, 650],
           [196, 609], [151, 563], [192, 516], [239, 470], [293, 420], [347, 376], [410, 350], [476, 323], [543, 302]],
    bases: { 1: [830, 708], 2: [628, 565], 3: [425, 708], 0: [628, 905] },
    mound: [628, 715],
    score: { cols: [527, 548, 569, 590, 611, 631, 652, 672, 692], rowHome: 190, rowAway: 220, R: 725, H: 751, E: 777 },
    dugout: { home: [[258, 776], [292, 808], [326, 841]], away: [[996, 776], [962, 808], [928, 841]] }
  };
})(window.BC = window.BC || {});
