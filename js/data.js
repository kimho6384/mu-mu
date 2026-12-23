// Game Static Data Tables: Factions, NPCs, Quests, Martial Arts, Creatures, Zones, Config
  const FACTIONS = {
    JEONGPA: {
      key: 'JEONGPA', name: '정파 · 무림맹', shortName: '정파', guildTitle: '『무림맹 수련생』',
      baseMapName: '무림맹 연무장', themeColor: '#74c0fc', auraColor: 'rgba(116, 192, 252, 0.55)',
      robeColor: '#2b5876', trimColor: '#e5c687', bladeColor: '#e7f5ff', runeColor: '#4dabf7',
      skills: ['정파초식', '회전강기', '파사일격', '검기외방', '호신검진'],
      realms: ['삼류 (三流)', '이류 (二流)', '일류 (一流)', '절정 (絕頂)', '초절정 (超絕頂)', '화경 (化境)', '현경 (玄境)', '생사경 (生死境)'],
      quests: [
        { title: '초입 수련: 회색안개숲의 발걸음', desc: '연무장 외곽 숲에서 들토끼와 산사슴을 사냥해 기초 기혈을 다지십시오.', targetKills: 5 },
        { title: '내공 축적: 야성의 시험', desc: '숲 깊은 곳의 뿔사슴과 회색 늑대를 토벌하고 내공 심법을 익히십시오.', targetKills: 12 },
        { title: '강호 출사: 흉수 토벌령', desc: '수련장을 위협하는 흉포한 흑늑대 우두머리를 격파해 일류 무사로 거듭나십시오.', targetKills: 20 }
      ]
    },
    SAPA: {
      key: 'SAPA', name: '사파 · 흑호채', shortName: '사파', guildTitle: '『흑호채 행동대』',
      baseMapName: '흑호채 산채', themeColor: '#ffa94d', auraColor: 'rgba(255, 169, 77, 0.55)',
      robeColor: '#5c3a21', trimColor: '#d97706', bladeColor: '#fff4e6', runeColor: '#fd7e14',
      skills: ['사파초식', '광풍난무', '급소강타', '음독혈기', '살기영역'],
      realms: ['삼류 (三流)', '이류 (二流)', '일류 (一流)', '절정 (絕頂)', '초절정 (超絕頂)', '화경 (化境)', '현경 (玄境)', '생사경 (生死境)'],
      quests: [
        { title: '약육강식: 산채의 생존법', desc: '산채 아래 숲에서 들토끼와 사슴을 사냥해 굶주림과 기초 무공을 채우십시오.', targetKills: 5 },
        { title: '혈기 단련: 늑대 무리 습격', desc: '회색 늑대 무리를 사냥하여 실전 살기와 비급서를 빼앗으십시오.', targetKills: 12 },
        { title: '흑도 쟁패: 산채의 지배자', desc: '거대 흑늑대 우두머리를 쓰러뜨리고 흑호채의 실권을 장악하십시오.', targetKills: 20 }
      ]
    },
    CHEONMA: {
      key: 'CHEONMA', name: '천마신교', shortName: '마교', guildTitle: '『천마신교 신도』',
      baseMapName: '혈풍 협곡', themeColor: '#ff8787', auraColor: 'rgba(255, 107, 107, 0.6)',
      robeColor: '#4a1218', trimColor: '#fcc419', bladeColor: '#ffe3e3', runeColor: '#ff4d4d',
      skills: ['마도초식', '흑염선풍', '천마강타', '마기외방', '천마결계'],
      realms: ['삼류 (三流)', '이류 (二流)', '일류 (一流)', '절정 (絕頂)', '초절정 (超絕頂)', '화경 · 극마(極魔)', '현경 · 탈마(脫魔)', '생사경 · 천마(天魔)'],
      quests: [
        { title: '마도 입문: 혈기의 시초', desc: '혈풍 협곡 외곽 숲에서 들토끼와 사슴을 사냥해 기초 마공을 운용하십시오.', targetKills: 5 },
        { title: '천마심법: 포식자의 본능', desc: '회색 늑대들을 도륙하고 내공과 마공 비급을 흡수하십시오.', targetKills: 12 },
        { title: '마존 시련: 탈마의 문턱', desc: '흉폭한 흑늑대 우두머리를 베어 천마무학의 진수를 깨우치십시오.', targetKills: 20 }
      ]
    }
  };

  const GUIDE_NPCS = {
    JEONGPA: {
      name: '무림맹주',
      title: '정파 · 무림맹주 (武林盟主)',
      roleTag: '정파 스승 · 직속 사부',
      x: 0, y: -96, radius: 20,
      intro: '어허, 네가 이번에 무림맹의 문하로 들어온 신입 제자로구나.\n내 그대의 눈빛에서 바른 심성과 흔들리지 않는 기개를 보았노라.\n오늘부터 내가 직접 그대에게 정파 무학의 기초와 강호에서 살아남는 법을 전수하마.',
      stepDialogs: [
        '무릇 무인의 기본은 발놀림이니라. 먼저 연무장을 거닐며 보법과 경공(Space)을 익혀 보거라.',
        '몸놀림이 제법 가볍구나! 이제 곁에 있는 목인장이나 허공을 향해 기본 3연격(좌클릭 / J)을 펼쳐 보아라.',
        '초식이 바르다! 이제 단일 필살 일격(Q)과 근접·정면 강타(E)를 한 번씩 시전해 보거라. (F와 V는 화경 경지에서 해금되느니라)',
        '모든 기초 무공의 틀을 잡았구나. 이제 외곽 숲으로 나가 야수 3마리를 토벌한 뒤, 내게 돌아와 [G] 키로 보고하거라!'
      ],
      completeText: '훌륭하다! 이제 그대는 어엿한 무림맹의 정식 제자니라.\n내 특별히 수련도와 금창약, 그리고 정파의 신병을 내릴 것이니, 앞으로도 정의의 도를 지켜 강호를 수호하거라!'
    },
    SAPA: {
      name: '사흑련주',
      title: '사파 · 사흑련주 (邪黑聯主)',
      roleTag: '사파 스승 · 사흑련 지배자',
      x: 0, y: -96, radius: 20,
      intro: '크하하! 사흑련의 제자가 되겠다고 제 발로 기어 들어왔나?\n좋다, 약육강식의 흑도에서는 빈말보다 칼끝과 주먹이 먼저다.\n내 직속 제자로 살아남고 싶다면, 당장 내 앞에서 기초 보법과 살기부터 증명해 보여라!',
      stepDialogs: [
        '굼뜬 놈은 제일 먼저 뒈지는 법! 당장 움직여서 경공(Space)으로 기습 회피부터 보여 봐라!',
        '발은 좀 놀리는군. 이번엔 곁의 목인장이든 뭐든 좌클릭(또는 J)으로 기본 3연격을 꽂아 넣어라!',
        '그 정도 힘으론 어림없다! 단일 급소 일격(Q)과 정면 근접 강타(E)로 전장을 휩쓸어 봐라! (F·V는 화경에서 해금된다)',
        '쓸만한 놈이군! 이제 산채 아래 숲으로 나가 야수 3마리를 도륙하고 돌아와 [G] 키로 보고해라!'
      ],
      completeText: '크하하, 마음에 드는 놈이다! 이제부터 넌 내 사흑련의 정식 행동대다.\n이 수련도와 단약, 그리고 전리품 무기를 챙겨 흑도의 패도를 세상에 떨쳐 보아라!'
    },
    CHEONMA: {
      name: '천마신교 교주',
      title: '천마신교 · 교주 (天魔神敎 敎主)',
      roleTag: '마교 스승 · 지존 천마',
      x: 0, y: -96, radius: 20,
      intro: '고개를 들어라, 어린 마도여.\n천마의 뜻을 잇기 위해 신교의 문을 두드린 그대의 각오는 가상하다.\n허나 마도(魔道)의 길은 오직 압도적인 힘으로만 증명되는 법. 본좌가 친히 그대에게 첫 가르침을 내리겠다.',
      stepDialogs: [
        '마도의 발걸음은 망설임이 없어야 한다. 먼저 이동과 경공 신법(Space)으로 본좌 앞에서 몸을 풀어 보아라.',
        '이제 손에 쥔 병기를 휘두를 차례다. 좌클릭(또는 J)으로 기본 3연격을 펼쳐 천마의 첫 초식을 새겨라.',
        '마기가 조금씩 깨어나고 있구나. 단일 필살기(Q)와 정면 근접 타격(E)을 시전해 보아라! (F·V는 화경 경지에서 해금된다)',
        '기초 마공이 완성되었다. 협곡 외곽으로 나가 야수 3마리를 베어 피로 증명한 뒤, 본좌에게 [G] 키로 보고하라!'
      ],
      completeText: '가상하다, 제자여! 그대의 몸에 천마의 기운이 흐르기 시작했구나.\n본좌가 하사하는 수련도와 단약, 그리고 마교의 병기를 받아 이제 진정한 마존의 길로 나아가라!'
    }
  };

  const TUTORIAL_QUESTS = [
    {
      id: 'MOVE_DASH',
      title: '입문 수련 ①: 보법과 경공',
      desc: 'WASD(방향키/조이스틱)로 이동한 뒤, Space(경공)를 1회 사용하십시오.',
      hint: '💡 조작법: WASD / 방향키로 이동 · Space(또는 우하단)로 경공 도약!'
    },
    {
      id: 'BASIC_ATTACK',
      title: '입문 수련 ②: 기본 3연격',
      desc: '좌클릭(또는 J키)으로 기본 공격을 3회 펼쳐 목인장이나 허공을 타격하십시오.',
      hint: '💡 조작법: 마우스 좌클릭 / J키로 3연격 콤보! (목인장을 때려볼 수도 있습니다)'
    },
    {
      id: 'SKILL_QE',
      title: '입문 수련 ③: 단일·근접 무공',
      desc: 'Q키(단일 타겟 필살기)와 E키(정면·근접 강타)를 각각 1회 이상 시전하십시오.',
      hint: '💡 스킬: Q(단일 적 집중 타격) · E(정면·근접 일섬)! (F·V는 화경 경지에서 해금됩니다)'
    },
    {
      id: 'FIRST_HUNT',
      title: '입문 수련 ④: 첫 실전과 보고',
      desc: '외곽 숲의 야수 3마리를 토벌한 뒤, 스승에게 돌아가 G키(또는 클릭)로 보고하십시오.',
      hint: '💡 실전: 숲의 들토끼·사슴 3마리를 처치하고 스승 앞에서 [G] 키로 보고하세요!'
    }
  ];

  const REALM_UNLOCK_FEATURES = [
    '기본 초식 · 순수 물리 타격 (검기 미발현)',
    '내력 운용 · 강풍 궤적, 내력 회복 +25%',
    '일류 검풍 · 피해감소 12%, 수상비(이속 +12%)',
    '검기 응축 · 무기에 푸르스름한 검기 맺힘 (사거리 +18%)',
    '완벽한 푸른 검기 외방 · 방어 관통(+20%)',
    '검강(劍罡) 개방 · 고밀도 강기 폭발, 쿨타임 -15%',
    '어검술 & 어검 비행 · 의지로 검을 조종하며 공중 비행',
    '초목개병(草木皆兵) · 나뭇가지 하나로도 무형강기 무기화'
  ];

  const SIMBEOP_ROADMAP = {
    JEONGPA: [
      { minRealm: 0, name: '청명심법 (淸明心法)' },
      { minRealm: 7, name: '자연공 (自然功)' }
    ],
    SAPA: [
      { minRealm: 0, name: '흑풍심법 (黑風心法)' },
      { minRealm: 7, name: '자연공 (自然功)' }
    ],
    CHEONMA: [
      { minRealm: 0, name: '소마공 (小魔功)' },
      { minRealm: 7, name: '자연공 (自然功)' }
    ]
  };

  const BOBEOP_ROADMAP = {
    JEONGPA: [
      { minRealm: 0, name: '기초 보법' },
      { minRealm: 1, name: '매화보' },
      { minRealm: 3, name: '제운종' },
      { minRealm: 5, name: '능파미보' }
    ],
    SAPA: [
      { minRealm: 0, name: '질주보' },
      { minRealm: 1, name: '사행보' },
      { minRealm: 3, name: '무영보' },
      { minRealm: 5, name: '혈영보' }
    ],
    CHEONMA: [
      { minRealm: 0, name: '마보' },
      { minRealm: 1, name: '귀영보' },
      { minRealm: 3, name: '마천비상' },
      { minRealm: 5, name: '천마군림보' }
    ]
  };

  const MARTIAL_ARTS = {
    JEONGPA: [
      // 정파 - 기초 무공 (각 1종)
      { id: 'jp_s_0', iconId: 'jp_yukap', kind: '검법', name: '육합검법', simbeop: '청명심법 (淸明心法)', tier: '초입', reqRealm: 0, atkMult: 1.05, arcMult: 1.04, fxStyle: 'basic', fxColor: '#74c0fc', skills: ['육합일격', '육합파산참', '육합일섬기', '육합호신진'], desc: '사방을 방어하며 반격하는 정파의 정통 기초 검법.' },
      // 정파 - 상승 검법 (3종, 1:1 내공심법 · 고유 에셋)
      { id: 'jp_s_3', iconId: 'jp_maehwa', kind: '검법', name: '이십사수매화검 (二十四手梅花劍)', simbeop: '자하신공 (紫霞神功)', tier: '상승', reqRealm: 3, atkMult: 1.42, arcMult: 1.24, fxStyle: 'maehwa', fxColor: '#ff6b9d', trueColor: '#ff6b9d', skills: ['만화일섬', '자하낙화참', '매화검우', '자하매화진'], desc: '만발한 매화 검영에 보랏빛 자하진기를 실어 적의 호신강기를 뚫고 연환 타격하는 쾌검.' },
      { id: 'jp_s_4', iconId: 'jp_s_4', kind: '검법', name: '태극혜검 (太極慧劍)', simbeop: '태극현공 (太極玄功)', tier: '상승', reqRealm: 3, atkMult: 1.48, arcMult: 1.28, fxStyle: 'taegeuk', fxColor: '#a5f3fc', trueColor: '#a5f3fc', skills: ['태극일섬', '음양합벽참', '태극음양파', '태극팔괘진'], desc: '강유(剛柔)와 음양의 이치를 검끝에 담아 적의 공세를 흘려보내며 후딜레이 없이 반격하는 묘검.' },
      { id: 'jp_s_5', iconId: 'jp_s_5', kind: '검법', name: '만검귀종 (萬劍歸宗)', simbeop: '순양무극공 (純陽無極功)', tier: '상승', reqRealm: 3, atkMult: 1.54, arcMult: 1.32, fxStyle: 'taegeuk', fxColor: '#fde047', trueColor: '#fde047', skills: ['만검일섬', '천검강림참', '순양만검기', '만검절대영역'], desc: '순양의 진기로 허공에 무수한 기검(氣劍)을 응축해 전장을 일소하는 정파 최상승 검결.' },
      // 정파 - 기초 도법 (1종)
      { id: 'jp_b_0', iconId: 'jp_palgwae', kind: '도법', name: '팔괘도법', simbeop: '청명심법 (淸明心法)', tier: '초입', reqRealm: 0, atkMult: 1.08, arcMult: 1.15, fxStyle: 'blade_basic', fxColor: '#fbbf24', skills: ['팔괘일격', '팔괘진산벽', '팔괘도강파', '팔괘수호진'], desc: '팔방의 이치를 담아 크고 묵직하게 베어 내리는 정파 기초 도법.' },
      // 정파 - 상승 도법 (3종, 1:1 내공심법 · 고유 에셋)
      { id: 'jp_b_3', iconId: 'jp_b_3', kind: '도법', name: '춘추청룡도 (春秋靑龍刀)', simbeop: '청룡진기 (靑龍眞氣)', tier: '상승', reqRealm: 3, atkMult: 1.44, arcMult: 1.30, fxStyle: 'dragon', fxColor: '#38bdf8', trueColor: '#38bdf8', skills: ['청룡일격', '청룡단악참', '청룡반월강', '청룡수호진'], desc: '청룡의 진기를 도신에 감아 거대한 반월 도기(刀氣)로 일직선상의 적을 양단하는 정통 패도.' },
      { id: 'jp_b_4', iconId: 'jp_b_4', kind: '도법', name: '금강항마도 (金剛降魔刀)', simbeop: '금강불괴공 (金剛不壞功)', tier: '상승', reqRealm: 3, atkMult: 1.50, arcMult: 1.34, fxStyle: 'dragon', fxColor: '#eab308', trueColor: '#eab308', skills: ['금강일격', '항마폭쇄참', '금강관통파', '금강불괴진'], desc: '불멸의 금강 호신강기로 경직을 무시하고 파사(破邪)의 일격을 꽂아 넣는 강맹한 도법.' },
      { id: 'jp_b_5', iconId: 'jp_b_5', kind: '도법', name: '개천벽지도 (開天闢地刀)', simbeop: '무극천도공 (無極天道功)', tier: '상승', reqRealm: 3, atkMult: 1.58, arcMult: 1.38, fxStyle: 'dragon', fxColor: '#fde047', trueColor: '#fde047', skills: ['개천일격', '벽지파산참', '황금개천강', '무극천도진'], desc: '무극의 천도(天道) 진기를 응축해 하늘과 대지를 동시에 가르는 황금 도강을 내리꽂는 절학.' }
    ],
    SAPA: [
      // 사파 - 기초 검법 (1종)
      { id: 'sp_s_0', iconId: 'sp_heukho', kind: '검법', name: '흑사검법', simbeop: '흑풍심법 (黑風心法)', tier: '초입', reqRealm: 0, atkMult: 1.05, arcMult: 1.02, fxStyle: 'basic', fxColor: '#b197fc', skills: ['흑사급소격', '흑사연격참', '흑사독기파', '흑사살기진'], desc: '급소를 노려 빠르게 찌르는 사파의 변칙 기초 검법.' },
      // 사파 - 상승 검법 (3종, 1:1 내공심법 · 고유 에셋)
      { id: 'sp_s_3', iconId: 'sp_s_3', kind: '검법', name: '구음백골검 (九陰白骨劍)', simbeop: '구음절맥공 (九陰絕脈功)', tier: '상승', reqRealm: 3, isPoison: true, atkMult: 1.44, arcMult: 1.22, fxStyle: 'mukhyang', fxColor: '#c084fc', trueColor: '#c084fc', skills: ['구음절맥격', '백골쇄신참', '구음음독파', '구음절맥진'], desc: '뼈를 얼리는 구음 한기와 음독 검기로 적에게 지속 독 피해를 입히는 음검.' },
      { id: 'sp_s_4', iconId: 'sp_s_4', kind: '검법', name: '혈영탈명검 (血影奪命劍)', simbeop: '혈마흡성공 (血魔吸星功)', tier: '상승', reqRealm: 3, atkMult: 1.50, arcMult: 1.26, fxStyle: 'mukhyang', fxColor: '#f43f5e', trueColor: '#f43f5e', skills: ['혈영탈명격', '흡혈쇄골참', '혈영검기파', '혈영흡성진'], desc: '붉은 혈영(血影)을 남겨 적의 정기를 빨아들이고 출혈 상태에서 기혈을 흡수하는 마성 쾌검.' },
      { id: 'sp_s_5', iconId: 'sp_s_5', kind: '검법', name: '멸혼무영검 (滅魂無影劍)', simbeop: '만독무형공 (萬毒無形功)', tier: '상승', reqRealm: 3, isPoison: true, atkMult: 1.56, arcMult: 1.30, fxStyle: 'mukhyang', fxColor: '#34d399', trueColor: '#34d399', skills: ['만독암살격', '독아절명참', '만독무형파', '만독무형진'], desc: '소리도 그림자도 없이 만독의 기운을 실어 적에게 치명적인 맹독 지속 피해를 입히는 암살 절학.' },
      // 사파 - 기초 도법 (1종)
      { id: 'sp_b_0', iconId: 'sp_gwangpung', kind: '도법', name: '흑호도법', simbeop: '흑풍심법 (黑風心法)', tier: '초입', reqRealm: 0, atkMult: 1.08, arcMult: 1.15, fxStyle: 'blade_basic', fxColor: '#fb923c', skills: ['흑호폭격', '흑호내려찍기', '흑호도강파', '흑호수호진'], desc: '거칠고 묵직하게 찍어 누르는 사파 실전 기초 도법.' },
      // 사파 - 상승 도법 (3종, 1:1 내공심법 · 고유 에셋)
      { id: 'sp_b_3', iconId: 'sp_b_3', kind: '도법', name: '혈풍아비도 (血風阿鼻刀)', simbeop: '혈풍광기공 (血風狂氣功)', tier: '상승', reqRealm: 3, isPoison: true, atkMult: 1.46, arcMult: 1.30, fxStyle: 'poison_blade', fxColor: '#ef4444', trueColor: '#ef4444', skills: ['혈풍강타', '혈기폭발참', '혈풍쇄도강', '혈풍아비진'], desc: '광기 어린 혈풍을 일으켜 사방의 적에게 끊임없는 출혈·혈독 지속 피해를 선사하는 난전 도법.' },
      { id: 'sp_b_4', iconId: 'sp_b_4', kind: '도법', name: '수라역혈도 (修羅逆血刀)', simbeop: '수라전투경 (修羅戰鬪經)', tier: '상승', reqRealm: 3, atkMult: 1.52, arcMult: 1.34, fxStyle: 'poison_blade', fxColor: '#f97316', trueColor: '#f97316', skills: ['수라필살', '역혈강타참', '수라혈월파', '수라투전진'], desc: '혈맥을 역류시켜 폭발적인 투기(鬪氣)를 끌어내고 타격마다 적의 내력을 태워버리는 수라 도법.' },
      { id: 'sp_b_5', iconId: 'sp_b_5', kind: '도법', name: '패왕멸세도 (霸王滅世刀)', simbeop: '패왕진천공 (霸王震天功)', tier: '상승', reqRealm: 3, atkMult: 1.60, arcMult: 1.38, fxStyle: 'poison_blade', fxColor: '#fbbf24', trueColor: '#fbbf24', skills: ['패왕일격', '진천분쇄참', '멸세혈풍도강', '패왕진천진'], desc: '진천(震天)의 패기로 체력이 낮을수록 위력이 폭증하며 전방 모든 적을 일격에 분쇄하는 패왕 절학.' }
    ],
    CHEONMA: [
      // 천마신교 - 기초 검법 (1종)
      { id: 'cm_s_0', iconId: 'cm_mahyeol', kind: '검법', name: '혈마검법', simbeop: '소마공 (小魔功)', tier: '초입', reqRealm: 0, atkMult: 1.06, arcMult: 1.04, fxStyle: 'blood_dragon', fxColor: '#dc2626', skills: ['혈마단격', '혈마폭발참', '혈마연쇄파', '혈마영역진'], desc: '적을 벨 때마다 붉은 마기가 솟구치는 천마신교 기초 검법.' },
      // 천마신교 - 상승 검법 (3종, 1:1 내공심법 · 고유 에셋)
      { id: 'cm_s_3', iconId: 'cm_s_3', kind: '검법', name: '천마강림검 (天魔降臨劍)', simbeop: '천마위압공 (天魔威壓功)', tier: '상승', reqRealm: 3, atkMult: 1.46, arcMult: 1.24, fxStyle: 'blood_dragon', fxColor: '#ff4d4d', trueColor: '#ff4d4d', skills: ['천마단격', '천마강림참', '흑천검우파', '천마위압진'], desc: '천마의 위압으로 적을 무릎 꿇리고 하늘에서 검은 검기를 쏟아내어 광역 제압하는 신교 검결.' },
      { id: 'cm_s_4', iconId: 'cm_s_4', kind: '검법', name: '만마흡성검 (萬魔吸星劍)', simbeop: '만마귀종공 (萬魔歸宗功)', tier: '상승', reqRealm: 3, atkMult: 1.52, arcMult: 1.28, fxStyle: 'blood_dragon', fxColor: '#c084fc', trueColor: '#c084fc', skills: ['만마일섬', '만마흡성참', '칠흑검강파', '만마귀종진'], desc: '만마의 기운을 검강에 응축해 소용돌이를 일으키며 적의 내력과 투사체를 집어삼키는 마검.' },
      { id: 'cm_s_5', iconId: 'cm_s_5', kind: '검법', name: '천마멸세검 (天魔滅世劍)', simbeop: '대천마신공 (大天魔神功)', tier: '상승', reqRealm: 3, atkMult: 1.58, arcMult: 1.32, fxStyle: 'blood_dragon', fxColor: '#fde047', trueColor: '#fde047', skills: ['천마멸격', '멸세일검참', '천마멸세기', '대천마영역'], desc: '대천마신공의 극의로 순수한 파괴의 일검을 펼쳐 화면 전체를 가르는 천마신교 최강 검학.' },
      // 천마신교 - 기초 도법 (1종)
      { id: 'cm_b_0', iconId: 'cm_sura', kind: '도법', name: '흑혈도법', simbeop: '소마공 (小魔功)', tier: '초입', reqRealm: 0, atkMult: 1.08, arcMult: 1.14, fxStyle: 'blade_basic', fxColor: '#ff922b', skills: ['흑혈일격', '흑혈돌진참', '흑혈도강파', '흑혈결계'], desc: '전진하며 묵직하게 베어 가르는 천마신교 기초 도법.' },
      // 천마신교 - 상승 도법 (3종, 1:1 내공심법 · 고유 에셋)
      { id: 'cm_b_3', iconId: 'cm_b_3', kind: '도법', name: '혈해무변도 (血海無邊刀)', simbeop: '혈해마공 (血海魔功)', tier: '상승', reqRealm: 3, atkMult: 1.48, arcMult: 1.30, fxStyle: 'thunder_blade', fxColor: '#dc2626', trueColor: '#dc2626', skills: ['혈해단격', '혈해붕괴참', '혈해광란파', '혈해무변진'], desc: '끝없는 혈해의 마기를 도에 실어 땅을 내리찍고 붉고 검은 마기의 해일을 방출하는 도법.' },
      { id: 'cm_b_4', iconId: 'cm_b_4', kind: '도법', name: '뇌전파왕도 (雷電破王刀)', simbeop: '흑뇌신공 (黑雷神功)', tier: '상승', reqRealm: 3, atkMult: 1.54, arcMult: 1.34, fxStyle: 'thunder_blade', fxColor: '#c084fc', trueColor: '#c084fc', skills: ['흑뇌일격', '흑뇌파강참', '흑뇌전격파', '천마뇌옥진'], desc: '칠흑의 흑뇌(黑雷)를 휘감아 적의 방어 판정을 찢고 전격처럼 폭발시키는 파괴 도법.' },
      { id: 'cm_b_5', iconId: 'cm_b_5', kind: '도법', name: '천마군림도 (天魔君臨刀)', simbeop: '천마군림공 (天魔君臨功)', tier: '상승', reqRealm: 3, atkMult: 1.62, arcMult: 1.38, fxStyle: 'thunder_blade', fxColor: '#fde047', trueColor: '#fde047', skills: ['군림일격', '천지양단참', '멸세마도강', '천마현신영역'], desc: '천마의 현신이 강림해 대지와 하늘을 동시에 양단하는 천마신교 지존 도법.' }
    ]
  };

  const RARITIES = {
    COMMON: { key: 'COMMON', label: '하급', color: '#e2e8f0', mult: 1.0, glow: 'rgba(226,232,240,0.4)' },
    RARE:   { key: 'RARE',   label: '중급', color: '#4dabf7', mult: 1.45, glow: 'rgba(77,171,247,0.65)' },
    EPIC:   { key: 'EPIC',   label: '상급', color: '#cc5de8', mult: 2.0, glow: 'rgba(204,93,232,0.75)' },
    LEGEND: { key: 'LEGEND', label: '절세', color: '#fcc419', mult: 2.85, glow: 'rgba(252,196,25,0.9)' }
  };

  const WILD_CREATURES = {
    RABBIT: { name: '회색 들토끼', tier: 1, hp: 280, speed: 95, radius: 11, dmg: 6, exp: 16, aggroRange: 110, leashRange: 340, attackRange: 42, windup: 0.45, recover: 0.85, scale: 0.44 },
    DEER:   { name: '뿔 산사슴', tier: 2, hp: 580, speed: 125, radius: 17, dmg: 13, exp: 28, aggroRange: 165, leashRange: 400, attackRange: 56, windup: 0.52, recover: 0.78, scale: 0.72 },
    WOLF:   { name: '회색 산늑대', tier: 3, hp: 1150, speed: 152, radius: 18, dmg: 22, exp: 48, aggroRange: 230, leashRange: 450, attackRange: 64, windup: 0.48, recover: 0.68, scale: 0.74 },
    ALPHA_WOLF: { name: '흉포한 흑늑대왕', tier: 4, hp: 2600, speed: 132, radius: 25, dmg: 32, exp: 135, aggroRange: 260, leashRange: 500, attackRange: 84, windup: 0.68, recover: 0.85, scale: 0.96 },
    MINI_BOSS: { name: '적풍 · 혈검사범 [미니보스]', tier: 5, isBoss: true, hp: 7500, speed: 148, radius: 24, dmg: 44, exp: 300, aggroRange: 320, leashRange: 600, attackRange: 96, windup: 0.62, recover: 0.72, scale: 1.0, projColor: '#ff6b6b' },
    CROSSBOWMAN: { name: '혈풍 암기수', tier: 3, ranged: true, hp: 2400, speed: 118, radius: 17, dmg: 26, exp: 75, aggroRange: 320, leashRange: 520, attackRange: 270, windup: 0.65, recover: 1.15, scale: 0.96, projColor: '#ff922b', tint: 'rgba(255, 110, 50, 0.25)' },
    BLOOD_WARRIOR: { name: '혈도 무사', tier: 4, spriteKey: 'BLOOD_WARRIOR', hp: 5200, speed: 155, radius: 22, dmg: 38, exp: 135, aggroRange: 270, leashRange: 520, attackRange: 78, windup: 0.56, recover: 0.74, scale: 0.88, tint: 'rgba(220, 40, 40, 0.28)' },
    CANYON_BOSS: { name: '혈풍채주 · 독고혈 [보스]', tier: 6, isBoss: true, hp: 18000, speed: 154, radius: 28, dmg: 56, exp: 600, aggroRange: 360, leashRange: 660, attackRange: 108, windup: 0.58, recover: 0.68, scale: 1.12, projColor: '#ff4d4d', tint: 'rgba(255, 140, 0, 0.22)' },
    DEMON_GUARD: { name: '혈마 수호령', tier: 5, spriteKey: 'DEMON_GUARD', hp: 10500, speed: 142, radius: 24, dmg: 48, exp: 220, aggroRange: 300, leashRange: 540, attackRange: 86, windup: 0.58, recover: 0.72, scale: 0.96, tint: 'rgba(160, 50, 220, 0.3)' },
    DARK_SHAMAN: { name: '흑마 술사', tier: 5, ranged: true, hp: 6800, speed: 112, radius: 19, dmg: 46, exp: 200, aggroRange: 350, leashRange: 540, attackRange: 310, windup: 0.62, recover: 1.10, scale: 1.0, projColor: '#c084fc', tint: 'rgba(180, 60, 255, 0.28)' },
    SANCTUM_BOSS: { name: '만마제존 · 혈천마 [비경 보스]', tier: 7, isBoss: true, hp: 42000, speed: 160, radius: 32, dmg: 74, exp: 1300, aggroRange: 400, leashRange: 720, attackRange: 118, windup: 0.52, recover: 0.62, scale: 1.24, projColor: '#d946ef', tint: 'rgba(190, 20, 220, 0.25)' }
  };

  const ZONES = {
    FIELD: {
      key: 'FIELD',
      name: '회색안개숲',
      recRealm: 0,
      recLabel: '삼류 ~ 이류 권장',
      desc: '들토끼 · 사슴 · 산늑대 · 미니보스 적풍',
      expMult: 1.0,
      silverMult: 1.0,
      bgColor: '#182114',
      groundTile: 'FOREST_GRASS',
      patchTile: 'FOREST_DIRT',
      courtTile: null,
      tint: null,
      spawnCounts: { RABBIT: 36, DEER: 30, WOLF: 28, ALPHA_WOLF: 14, MINI_BOSS: 1 }
    },
    CANYON: {
      key: 'CANYON',
      name: '혈풍 협곡',
      recRealm: 2,
      recLabel: '일류 ~ 초절정 권장',
      desc: '혈풍 암기수(원거리) · 혈도 무사 · 보스 독고혈',
      expMult: 2.2,
      silverMult: 1.8,
      bgColor: '#2e1911',
      groundTile: 'CANYON_GROUND',
      patchTile: 'CANYON_DIRT',
      courtTile: 'CANYON_DIRT',
      tint: 'rgba(140, 48, 18, 0.06)',
      spawnCounts: { WOLF: 18, CROSSBOWMAN: 24, BLOOD_WARRIOR: 24, CANYON_BOSS: 1 }
    },
    SANCTUM: {
      key: 'SANCTUM',
      name: '만마혈굴 (비경)',
      recRealm: 5,
      recLabel: '화경 ~ 생사경 권장',
      desc: '흑마 술사(원거리) · 혈마 수호령 · 비경 보스 혈천마',
      expMult: 4.0,
      silverMult: 3.0,
      bgColor: '#140d18',
      groundTile: 'SANCTUM_FLOOR',
      patchTile: 'SANCTUM_BLOOD',
      courtTile: 'SANCTUM_BLOOD',
      tint: 'rgba(72, 16, 92, 0.09)',
      spawnCounts: { DARK_SHAMAN: 24, DEMON_GUARD: 24, SANCTUM_BOSS: 1 }
    },
    ARENA: {
      key: 'ARENA',
      name: '천하비무대 (무한)',
      recRealm: 5,
      recLabel: '화경 ~ 생사경 권장',
      desc: '끝없는 강호 고수 연전 · 웨이브마다 보스·강화석·은화 보상',
      expMult: 4.5,
      silverMult: 3.5,
      isArena: true,
      bgColor: '#1d1812',
      groundTile: 'ARENA_FLOOR',
      patchTile: 'CANYON_DIRT',
      courtTile: 'ARENA_FLOOR',
      tint: 'rgba(180, 130, 30, 0.06)',
      spawnCounts: {}
    }
  };

  const EVENT_QUESTS = [
    {
      id: 'ev_canyon_entry',
      targetZone: 'CANYON',
      reqRealm: 2,
      title: '[이벤트] 혈풍 협곡의 부름',
      desc: '일류 경지 도달! 동쪽 이동 신석 [G]으로 [혈풍 협곡]에 진입하십시오.',
      rewardSilver: 150,
      rewardStones: 2,
      rewardPotions: 2
    },
    {
      id: 'ev_sanctum_entry',
      targetZone: 'SANCTUM',
      reqRealm: 5,
      title: '[이벤트] 비경 만마혈굴 개방',
      desc: '화경 경지 도달! 이동 신석 [G]으로 비경 [만마혈굴]에 도전하십시오.',
      rewardSilver: 350,
      rewardStones: 4,
      rewardPotions: 3
    }
  ];

  const TRIAL_QUESTS = [
    { title: '시련 ①: 적풍의 그림자', desc: '연무장 외곽의 미니보스 [적풍]을 토벌하십시오.', reqBoss: 1, reqKills: 0, rewardExp: 260, rewardPotions: 2 },
    { title: '시련 ②: 혈풍 협곡 원정', desc: '이동 신석(G) 또는 지도(M)로 [혈풍 협곡] 보스를 토벌하십시오.', reqBoss: 2, reqKills: 30, rewardExp: 480, rewardPotions: 3 },
    { title: '시련 ③: 만마혈굴의 문턱', desc: '비경 [만마혈굴]의 수호자들과 보스에게 도전하십시오.', reqBoss: 3, reqKills: 55, rewardExp: 850, rewardPotions: 4 },
    { title: '시련 ④: 강호 지존의 증표', desc: '수많은 보스를 격파해 천하제일인의 칭호를 얻으십시오.', reqBoss: 5, reqKills: 90, rewardExp: 1500, rewardPotions: 5 }
  ];

  const CONFIG = {
    ARENA_RADIUS: 3450,
    SAFE_ZONE: { x: 0, y: -70, radius: 340 },
    MINI_BOSS_SPAWN: { x: 1850, y: 1250 },
    ISO_SCALE_Y: 0.66,
    PLAYER: {
      SPEED: 192, BASE_MAX_HP: 130, MAX_STAMINA: 100, STAMINA_REGEN: 3.5,
      MEDITATE_STAMINA_REGEN: 14, MEDITATE_HP_REGEN_PCT: 0.04,
      DASH_COST: 30, DASH_SPEED: 580, DASH_DURATION: 0.18, DASH_COOLDOWN: 0.75, INVULN_DASH: 0.24,
      COMBO_RESET_TIME: 0.95,
      ATTACKS: [
        { step: 1, dmg: 24, range: 120, arc: Math.PI * 0.78, cd: 0.24, lunge: 110, shake: 4, hitstop: 0.025, color: '#f8f9fa' },
        { step: 2, dmg: 32, range: 130, arc: Math.PI * 0.88, cd: 0.26, lunge: 140, shake: 6, hitstop: 0.032, color: '#ffd43b' },
        { step: 3, dmg: 58, range: 158, arc: Math.PI * 1.35, cd: 0.42, lunge: 230, shake: 12, hitstop: 0.055, color: '#ff6b6b' }
      ],
      SKILLS: {
        WHIRLWIND: { COST: 34, COOLDOWN: 8.5, DURATION: 0.28, TICK_INTERVAL: 0.28, RADIUS: 220, PULL_RADIUS: 0, PULL_FORCE: 0, DMG_PER_TICK: 112, MOVE_MULT: 1.0 },
        RIFT_SLAM: { COST: 40, COOLDOWN: 12.0, CAST_DELAY: 0.20, LEAP_DIST: 52, RADIUS: 115, DMG: 105, STUN_DURATION: 1.1 },
        SWORD_WAVE: { COST: 34, COOLDOWN: 8.0, SPEED: 620, LIFE: 0.75, RADIUS: 26, DMG: 52 },
        SWORD_DOMAIN: { COST: 65, COOLDOWN: 24.0, DURATION: 3.0, TICK_INTERVAL: 0.38, RADIUS: 245, DMG_PER_TICK: 32, HEAL_PER_TICK: 8 }
      }
    },
    // 정사대전 기획안(1-2): 삼류->생사경 구간별 필요 수련도 (인덱스 0=삼류->이류 ... 6=현경->생사경)
    REALM_EXP_TABLE: [22000, 52000, 256000, 437000, 545000, 2183000, 2919000],
    // 정사대전 3단계 정식 규칙 설정 (문파당 24명 = 총 72명, 저사양 16명 = 총 48명)
    JEONGSA: {
      TRIAL_PER_FACTION: 8,
      LOW_SPEC_PER_FACTION: 16,
      FULL_PER_FACTION: 24,
      ARENA_RADIUS: 920,
      SHRINK_START_SEC: 240,
      MIN_ARENA_RADIUS: 240,
      MAX_NORMAL_DMG_PCT: 0.05,
      MAX_SKILL_DMG_PCT: 0.12,
      MERIT_BREAKTHROUGH: 100,
      HOLD_PENALTY_SEC: 75,
      MATCH_MAX_SEC: 300,
      FACTION_ORDER: ['JEONGPA', 'SAPA', 'CHEONMA'],
      COOLDOWN_SEC: 600,
      MATERIAL_DROPS: {
        SCROLL_MIN_TIER: 3, SCROLL_CHANCE: 0.02,
        SEAL_BOSS_CHANCE: 1.0,
        BLOOD_JADE_SANCTUM_CHANCE: 0.20
      },
      WAR_GRADES: {
        MINOR: { key: 'MINOR', name: '소전', minRealm: 1, minRealmLabel: '이류', cost: { scrolls: 10, seals: 1, stones: 0, bloodJade: 0 }, rewardLabel: '중급 이상 1개', rewardMinRar: 2, bonusExp: 1200, color: '#74c0fc' },
        MAJOR: { key: 'MAJOR', name: '대전', minRealm: 3, minRealmLabel: '절정', cost: { scrolls: 20, seals: 3, stones: 10, bloodJade: 0 }, rewardLabel: '상급 이상 1개', rewardMinRar: 3, bonusExp: 3200, color: '#ffa94d' },
        GRAND: { key: 'GRAND', name: '천하대전', minRealm: 5, minRealmLabel: '화경', cost: { scrolls: 40, seals: 6, stones: 0, bloodJade: 1 }, rewardLabel: '절세 1개', rewardMinRar: 4, bonusExp: 7200, color: '#ffd43b' }
      },
      MASTERS: {
        JEONGPA: [
          { name: '한서윤', title: '맞수',     skill: '육합검법',       realm: '성장형', style: '협공',     tier: 0, aura: 0 },
          { name: '백서진', title: '청운검',   skill: '이십사수매화검', realm: '절정',   style: '연속공격', tier: 1, aura: 1 },
          { name: '유설하', title: '빙심선자', skill: '태극혜검',       realm: '초절정', style: '보호반격', tier: 1, aura: 1 },
          { name: '현허',   title: '태청도인', skill: '금강항마도',     realm: '화경',   style: '선두유지', tier: 1, aura: 2 },
          { name: '남궁백', title: '창천검성', skill: '만검귀종',       realm: '현경',   style: '합공지휘', tier: 2, aura: 2 },
          { name: '천무휘', title: '무림맹주', skill: '개천벽지도',     realm: '생사경', style: '아군구원', tier: 2, aura: 2 }
        ],
        SAPA: [
          { name: '강무결', title: '맞수',     skill: '흑사검법',       realm: '성장형', style: '후방기습', tier: 0, aura: 0 },
          { name: '마진패', title: '혈랑',     skill: '혈풍아비도',     realm: '절정',   style: '부상추격', tier: 1, aura: 1 },
          { name: '당소추', title: '독수랑',   skill: '구음백골검',     realm: '초절정', style: '내공고갈', tier: 1, aura: 1 },
          { name: '사마린', title: '흑야객',   skill: '멸혼무영검',     realm: '화경',   style: '암습이탈', tier: 1, aura: 2 },
          { name: '염강',   title: '패왕',     skill: '패왕멸세도',     realm: '현경',   style: '광폭역전', tier: 2, aura: 2 },
          { name: '곽천악', title: '사흑련주', skill: '수라역혈도',     realm: '생사경', style: '이간질',   tier: 2, aura: 2 }
        ],
        CHEONMA: [
          { name: '적월',   title: '맞수',     skill: '혈마검법',       realm: '성장형', style: '주인공집중', tier: 0, aura: 0 },
          { name: '묵야',   title: '귀영',     skill: '혈해무변도',     realm: '절정',   style: '중앙돌파',   tier: 1, aura: 1 },
          { name: '적유란', title: '혈화',     skill: '만마흡성검',     realm: '초절정', style: '내공흡수',   tier: 1, aura: 1 },
          { name: '단리혼', title: '마검',     skill: '뇌전파왕도',     realm: '화경',   style: '방어파괴',   tier: 1, aura: 2 },
          { name: '혁련무', title: '부교주',   skill: '천마강림검',     realm: '현경',   style: '속박제압',   tier: 2, aura: 2 },
          { name: '천위강', title: '교주',     skill: '천마멸세검',     realm: '생사경', style: '결투신청',   tier: 2, aura: 2 }
        ]
      },
      NAMES: {
        JEONGPA: ['한서윤', '백서진', '유설하', '현허', '남궁백', '천무휘', '이도현', '청운객', '송무진', '서하연', '윤청풍', '제갈현'],
        SAPA: ['강무결', '마진패', '당소추', '사마린', '염강', '곽천악', '흑랑객', '진무사', '야행랑', '독수인', '철혈랑', '음영객'],
        CHEONMA: ['적월', '묵야', '적유란', '단리혼', '혁련무', '천위강', '혈영객', '무영마', '파천도', '혈화랑', '흑천마', '수라객']
      }
    }
  };
