// 할부 계산기 — 확인일 2026-12-07
// 카드 할부: 할부수수료 = 할부잔액 × 연 수수료율 × 이용일수 ÷ 365 (신한카드·SC제일은행·현대백화점카드·찾기쉬운생활법령 공통 산식)
//   매달 원금 = 이용금액 ÷ 개월 수(원 미만 버림), 1원 미만 끝수는 1회차에 더함(SC제일은행 안내). 수수료 원 미만 버림(가정: 카드사별 끝수 처리 다를 수 있음)
//   days 없으면 간편식(연율 ÷ 12), free = 수수료 면제 회차(부분 무이자, 앞에서부터)
// 자동차 할부: 원리금균등(캐피탈 일반 방식, 가정), 유예금(만기 일시 상환액) B 지원
//   월 납입 = (P·(1+i)^n − B)·i ÷ ((1+i)^n − 1), 이자 = 잔액 × 연율 ÷ 12 원 미만 버림, 마지막 달에 남은 원금(유예금 포함)을 모두 낸다
function cardSchedule(amount, months, rate, days, free) {
  var part = Math.floor(amount / months), bal = amount, rows = [];
  for (var k = 0; k < months; k++) {
    var t = days ? days[k] / 365 : 1 / 12;
    var fee = k < (free || 0) ? 0 : Math.floor(bal * rate / 100 * t + 1e-6);
    var prin = k === 0 ? amount - part * (months - 1) : part;
    rows.push({ n: k + 1, days: days ? days[k] : null, balance: bal, principal: prin, fee: fee, payment: prin + fee });
    bal -= prin;
  }
  return rows;
}

// 결제일 목록 → 회차별 이용일수(1회차 = 이용일~첫 결제일)
function cardDays(useDate, firstPay, months) {
  var out = [], prev = useDate, y = firstPay.getFullYear(), m = firstPay.getMonth(), d = firstPay.getDate();
  for (var k = 0; k < months; k++) {
    var last = new Date(y, m + k + 1, 0).getDate(), cur = new Date(y, m + k, Math.min(d, last));
    out.push(Math.round((cur - prev) / 864e5)); prev = cur;
  }
  return out;
}

function carSchedule(principal, rate, months, balloon) {
  var i = rate / 100 / 12, B = balloon || 0, bal = principal, rows = [], g = Math.pow(1 + i, months);
  var pay = i === 0 ? Math.ceil((principal - B) / months) : Math.round((principal * g - B) * i / (g - 1));
  for (var k = 1; k <= months; k++) {
    var int = Math.floor(bal * i + 1e-6), prin = k === months ? bal : Math.min(bal, pay - int);
    bal -= prin;
    rows.push({ n: k, principal: prin, interest: int, payment: prin + int, balance: bal });
  }
  return rows;
}

function sum(rows, key) { return rows.reduce(function (s, r) { return s + r[key]; }, 0); }

if (typeof module !== 'undefined') module.exports = { cardSchedule: cardSchedule, cardDays: cardDays, carSchedule: carSchedule, sum: sum };

// 검증: node installment.js (기대값은 python으로 따로 계산)
if (typeof require !== 'undefined' && require.main === module) {
  var a = require('assert');
  // 100만원·3개월·연 13.5% 간편식: 원금 333,334/333,333/333,333, 수수료 11,250 + 7,499 + 3,749 = 22,498
  var r = cardSchedule(1e6, 3, 13.5);
  a.deepStrictEqual(r.map(function (x) { return x.principal; }), [333334, 333333, 333333]);
  a.deepStrictEqual(r.map(function (x) { return x.fee; }), [11250, 7499, 3749]);
  // 같은 조건 일수식: 2026-12-07 이용, 첫 결제 2027-01-14 → 38·31·28일, 수수료 14,054 + 7,643 + 3,452 = 25,149
  var dd = cardDays(new Date(2026, 11, 7), new Date(2027, 0, 14), 3);
  a.deepStrictEqual(dd, [38, 31, 28]);
  a.strictEqual(sum(cardSchedule(1e6, 3, 13.5, dd), 'fee'), 25149);
  // 120만원·12개월·연 19%: 합계 123,496, 3개월 부분 무이자면 71,247
  a.strictEqual(sum(cardSchedule(1200000, 12, 19), 'fee'), 123496);
  a.strictEqual(sum(cardSchedule(1200000, 12, 19, null, 3), 'fee'), 71247);
  // 무이자: 수수료 0, 원금 합 = 이용금액
  r = cardSchedule(999999, 7, 0); a.strictEqual(sum(r, 'fee'), 0); a.strictEqual(sum(r, 'principal'), 999999);
  // 결제일 31일 → 짧은 달은 말일로
  a.deepStrictEqual(cardDays(new Date(2027, 0, 1), new Date(2027, 0, 31), 3), [30, 28, 31]);
  // 자동차: 4,000만원 − 선수금 1,000만원 = 3,000만원·연 5.9%·60개월 → 월 578,590원(공식값 578,590.1)
  var c = carSchedule(3e7, 5.9, 60);
  a.strictEqual(c[0].payment, 578590); a.strictEqual(sum(c, 'principal'), 3e7); a.strictEqual(c[59].balance, 0);
  a.ok(Math.abs(sum(c, 'interest') - (578590.1087 * 60 - 3e7)) < 60, String(sum(c, 'interest')));
  // 유예금 1,200만원·36개월 → 월 605,780원(공식값 605,779.7), 마지막 달에 유예금 포함
  c = carSchedule(3e7, 5.9, 36, 12e6);
  a.strictEqual(c[0].payment, 605780); a.ok(c[35].principal >= 12e6 && c[35].principal < 12e6 + 606000);
  a.strictEqual(sum(c, 'principal'), 3e7);
  // 금리 0%
  a.strictEqual(sum(carSchedule(1200000, 0, 12), 'interest'), 0);
  console.log('ok 할부 계산 검증 통과');
}
