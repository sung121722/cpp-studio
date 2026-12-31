"use strict";

const STORAGE_KEY = "cpp-studio.v1";
const STAGES = {
  planned: "기획",
  ready: "에셋 준비",
  generating: "생성 중",
  review: "검수 중",
  approved: "사용 확정",
  retry: "재생성"
};
const RESULT_TYPES = { approved: "채택", review: "검수·테스트", retry: "실패·재시도" };
const TOOLS = ["CapCut", "Dreamina", "Muse", "ComfyUI", "기타"];
const PAGES = { overview: "대시보드", shots: "컷 관리", credits: "크레딧", submission: "제출 준비" };
const CHECKLIST = [
  ["rules", "공모 공고 확인", "공식 공고에서 마감, 응모 자격, 규격과 제출 방식을 확인합니다."],
  ["rights", "사용 권리 확인", "참고 이미지, 에셋, 음원, 글꼴의 사용 조건과 필요한 표기를 확인합니다."],
  ["review", "전체 영상 검수", "연결이 어색한 컷, 깨진 프레임, 자막, 음량을 처음부터 끝까지 확인합니다."],
  ["export", "최종 렌더 확인", "출품용 파일을 다시 열어 길이, 화면비, 해상도, 재생 상태를 확인합니다."],
  ["materials", "제출 자료 준비", "공고에서 요구하는 작품 소개, 썸네일, 링크와 제작 정보를 정리합니다."],
  ["submitted", "제출 접수 확인", "공식 제출 화면에서 접수 결과를 확인한 뒤 체크합니다."]
];
const ICONS = {
  clapper: '<path d="m3 9 18-4-1-4L2 5l1 4Zm0 0v12h18V9H3Zm4-5 4 4m3-5 4 4"/><path d="m10 13 5 2.5-5 2.5z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  grid: '<rect x="3.5" y="3.5" width="6" height="6" rx="1"/><rect x="14.5" y="3.5" width="6" height="6" rx="1"/><rect x="3.5" y="14.5" width="6" height="6" rx="1"/><rect x="14.5" y="14.5" width="6" height="6" rx="1"/>',
  film: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 4v16m8-16v16M4 9h4m8 0h4M4 15h4m8 0h4"/>',
  coins: '<ellipse cx="10" cy="7" rx="6" ry="3"/><path d="M4 7v8c0 1.7 2.7 3 6 3m-6-7c0 1.7 2.7 3 6 3m6-7v4"/><circle cx="16" cy="16" r="4"/>',
  clipboard: '<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="8" y="3" width="8" height="4" rx="1"/><path d="m9 14 2 2 4-4"/>',
  archive: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v12h14V8m-9 4h4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m10 3-.5 2.5-2 .9L5 5.5 3 9l2 1.6v2.8L3 15l2 3.5 2.5-.9 2 .9.5 2.5h4l.5-2.5 2-.9 2.5.9 2-3.5-2-1.6v-2.8L21 9l-2-3.5-2.5.9-2-.9L14 3z"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  chevrons: '<path d="m8 9 4-4 4 4m-8 6 4 4 4-4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  check: '<circle cx="12" cy="12" r="8.5"/><path d="m8 12 2.5 2.5 5-5"/>',
  calendar: '<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 4v4m8-4v4M4 10h16"/>',
  edit: '<path d="m5 16-1 4 4-1L20 7l-3-3L5 16Zm10-10 3 3"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  link: '<path d="M13 5h6v6m0-6-9 9m7 0v5H5V7h5"/>'
};

const main = document.querySelector("#main");
const modal = document.querySelector("#modal");
const modalContent = document.querySelector("#modal-content");
const projectSelect = document.querySelector("#project-select");
const saveState = document.querySelector("#save-state");
const toast = document.querySelector("#toast");
const importFile = document.querySelector("#import-file");
const numberFormat = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 });
let toastTimer;
let activeProjectForDialog;
let filters = { query: "", status: "" };
let storageAvailable = true;
let invalidStoredData = false;
let state = loadState();

function owns(object, key) {
  return Object.hasOwn(object, key);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function icon(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>';
}

function showToast(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4200);
}

function readableNumber(value) {
  return numberFormat.format(value);
}

function duration(value) {
  const rounded = Math.round(value * 100) / 100;
  const minutes = Math.floor(rounded / 60);
  const seconds = rounded - minutes * 60;
  return minutes ? minutes + "분 " + readableNumber(seconds) + "초" : readableNumber(seconds) + "초";
}

function newId() {
  return crypto.randomUUID?.() || "record-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
}

function dateValue(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => index ? String(part).padStart(2, "0") : part).join("-");
}

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

function deadlineText(project) {
  if (!project.deadline) return "마감 미설정";
  const remaining = (Date.parse(project.deadline) - Date.parse(dateValue())) / 86400000;
  if (remaining === 0) return "오늘 마감";
  return remaining > 0 ? "D−" + remaining + " · " + project.deadline : "마감 경과 · " + project.deadline;
}

function safeLink(value) {
  if (!value) return "";
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function demoState() {
  const now = new Date();
  const deadline = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 10);
  const shotRows = [
    ["S01", "파도가 들이치는 방파제", "approved", 5],
    ["S02", "주인공이 불 꺼진 등대를 바라본다", "approved", 5],
    ["S03", "젖은 계단에 발을 올린다", "review", 5],
    ["S04", "빛이 창문을 스친다", "generating", 5],
    ["S05", "등대 문에 손을 뻗는다", "retry", 5],
    ["S06", "벽에 걸린 오래된 사진", "ready", 5],
    ["S07", "지나가는 그림자를 따라간다", "ready", 5],
    ["S08", "등대 꼭대기에서 바다를 내려다본다", "planned", 5],
    ["S09", "회전하는 렌즈 클로즈업", "generating", 6],
    ["S10", "파도 소리와 함께 암전", "planned", 4],
    ["S11", "해안 위로 번지는 불빛", "approved", 5],
    ["S12", "바람에 흔들리는 코트 자락", "review", 5]
  ];
  const shots = shotRows.map(([code, title, status, seconds]) => ({
    id: "shot-" + code, code, title, status, seconds, tool: "CapCut", link: "",
    prompt: code === "S01" ? "Wide establishing shot, midnight harbor, waves crash against a wet concrete breakwater. Locked camera, cool blue moonlight." : "",
    notes: code === "S05" ? "손이 문고리를 통과함. 손과 문고리 접점 다시 확인." : ""
  }));
  const ledgerRows = [
    ["S01", "approved", 250, "첫 결과 채택"],
    ["S02", "approved", 270, "시선 방향이 맞는 버전 채택"],
    ["S03", "review", 750, "라이팅 3안 비교"],
    ["S04", "review", 500, "빛의 이동 방향 테스트"],
    ["S05", "retry", 1250, "손 동작 재생성 5회"],
    ["S09", "review", 500, "카메라 움직임 테스트"],
    ["S11", "approved", 250, "최종 사용 확정"],
    ["S12", "review", 500, "바람 강도 비교"]
  ];
  const ledger = ledgerRows.map(([code, result, amount, notes], index) => ({
    id: "credit-" + index, shotId: "shot-" + code, shotCode: code, result, amount, notes,
    date: dateValue(now), tool: "CapCut"
  }));
  const project = {
    id: "demo-project", name: "푸른 밤의 등대", description: "밤바다의 등대에서 사라진 빛을 좇는 단편 영화.",
    deadline: dateValue(deadline), tool: "CapCut", budget: 24000, unitCost: 250, targetSeconds: 60,
    submissionUrl: "", demo: true, shots, ledger, checked: ["rules", "rights"]
  };
  return { version: 1, currentId: project.id, projects: [project] };
}

function validateBackup(candidate) {
  const string = (value, limit) => typeof value === "string" && value.length <= limit;
  const required = (value, limit) => string(value, limit) && value.trim().length > 0;
  const id = value => typeof value === "string" && /^[a-zA-Z0-9_-]{1,90}$/.test(value);
  const number = (value, max) => Number.isFinite(value) && value >= 0 && value <= max;
  const whole = (value, max) => number(value, max) && Number.isInteger(value);
  const link = value => string(value, 2048) && (!value || !!safeLink(value));
  const unique = values => new Set(values).size === values.length;
  const array = (value, limit) => Array.isArray(value) && value.length <= limit;
  const validShot = shot => shot && id(shot.id) && required(shot.code, 24) && required(shot.title, 100) &&
    owns(STAGES, shot.status) && number(shot.seconds, 86400) && TOOLS.includes(shot.tool) &&
    link(shot.link) && string(shot.prompt, 4000) && string(shot.notes, 4000);
  const validEntry = entry => entry && id(entry.id) && (entry.shotId === "" || id(entry.shotId)) &&
    string(entry.shotCode, 24) && owns(RESULT_TYPES, entry.result) && whole(entry.amount, 1e9) &&
    entry.amount > 0 && validDate(entry.date) && TOOLS.includes(entry.tool) && string(entry.notes, 4000);
  const validProject = project => project && id(project.id) && required(project.name, 80) &&
    string(project.description, 250) && (project.deadline === "" || validDate(project.deadline)) &&
    TOOLS.includes(project.tool) && whole(project.budget, 1e9) && whole(project.unitCost, 1e9) &&
    number(project.targetSeconds, 86400) && link(project.submissionUrl) && typeof project.demo === "boolean" &&
    array(project.shots, 5000) && project.shots.every(validShot) &&
    unique(project.shots.map(shot => shot.id)) && unique(project.shots.map(shot => shot.code.toLowerCase())) &&
    array(project.ledger, 10000) && project.ledger.every(validEntry) && unique(project.ledger.map(entry => entry.id)) &&
    array(project.checked, CHECKLIST.length) && unique(project.checked) &&
    project.checked.every(key => CHECKLIST.some(([check]) => check === key));

  if (!candidate || candidate.version !== 1 || !array(candidate.projects, 100) || !candidate.projects.length ||
      !candidate.projects.every(validProject) || !unique(candidate.projects.map(project => project.id)) ||
      !candidate.projects.some(project => project.id === candidate.currentId)) {
    throw new Error("CPP Studio 백업 형식이 올바르지 않습니다.");
  }
  return candidate;
}

function loadState() {
  let raw;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    storageAvailable = false;
    return demoState();
  }
  if (raw) {
    try {
      return validateBackup(JSON.parse(raw));
    } catch {
      invalidStoredData = true;
    }
  }
  return demoState();
}

function updateSaveIndicator() {
  saveState.classList.toggle("warning", !storageAvailable || invalidStoredData);
  const label = invalidStoredData ? "저장 데이터 확인 필요" : storageAvailable ? "이 브라우저에 저장됨" : "자동 저장 불가";
  saveState.innerHTML = "<i></i> " + label;
}

function persist({ replaceInvalid = false } = {}) {
  if (invalidStoredData && !replaceInvalid) {
    updateSaveIndicator();
    showToast("기존 데이터를 읽을 수 없어 자동 저장이 멈췄습니다. 데이터 백업에서 복원할 수 있습니다.");
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    storageAvailable = true;
    invalidStoredData = false;
  } catch {
    storageAvailable = false;
    showToast("자동 저장에 실패했습니다. 데이터 백업에서 JSON을 내려받아 주세요.");
  }
  updateSaveIndicator();
}

function currentProject() {
  return state.projects.find(project => project.id === state.currentId);
}

function activeView() {
  const hash = location.hash.slice(1);
  return owns(PAGES, hash) ? hash : "overview";
}

function summarize(project) {
  const counts = Object.fromEntries(Object.keys(STAGES).map(key => [key, 0]));
  const amounts = Object.fromEntries(Object.keys(RESULT_TYPES).map(key => [key, 0]));
  let approvedSeconds = 0;
  for (const shot of project.shots) {
    counts[shot.status] += 1;
    if (shot.status === "approved") approvedSeconds += shot.seconds;
  }
  for (const entry of project.ledger) amounts[entry.result] += entry.amount;
  const spent = Object.values(amounts).reduce((total, amount) => total + amount, 0);
  return { counts, amounts, approvedSeconds, spent, balance: project.budget - spent };
}

function actionButton(action, label, iconName, style = "primary") {
  return '<button type="button" class="button ' + style + '" data-action="' + action + '">' +
    (iconName ? icon(iconName) : "") + label + '</button>';
}

function viewLink(view, text, style = "ghost") {
  return '<a class="button ' + style + '" href="#' + view + '">' + text + (style === "ghost" ? icon("arrow") : "") + "</a>";
}

function heading(title, detail, action = "") {
  return '<div class="page-heading"><div><h1>' + title + '</h1><p>' + detail + '</p></div>' + action + '</div>';
}

function panelHeading(title, aside = "", detail = "") {
  return '<div class="section-heading"><div><h2>' + title + '</h2>' +
    (detail ? '<p>' + detail + '</p>' : "") + '</div>' + aside + '</div>';
}

function stat(label, iconName, color, value, unit, sub) {
  return '<article class="metric"><div class="metric-top"><span class="metric-icon ' + color + '">' + icon(iconName) +
    '</span>' + label + '</div><strong>' + value +
    (unit ? ' <span class="unit">' + unit + '</span>' : "") + '</strong><p>' + sub + '</p></article>';
}

function statusChip(type, labels = STAGES) {
  return '<span class="status ' + type + '"><i></i>' + labels[type] + '</span>';
}

function progress(value, max) {
  return max > 0 ? Math.min(100, Math.max(0, 100 * value / max)) : 0;
}

function creditPanel(project, summary, link = "") {
  const { spent, amounts, balance } = summary;
  const estimate = project.unitCost ? Math.floor(Math.max(0, balance) / project.unitCost) : null;
  const lines = Object.entries(RESULT_TYPES).map(([key, title]) =>
    '<div class="credit-line ' + key + '"><span><i></i>' + title + '</span><strong class="number">' +
    readableNumber(amounts[key]) + '</strong></div>'
  ).join("");
  return '<section class="panel">' + panelHeading("크레딧 지출", link) +
    '<div class="credit-summary"><div class="credit-total"><strong>' + readableNumber(spent) +
    '</strong><span>/ ' + readableNumber(project.budget) + ' 크레딧</span></div>' +
    '<div class="track credit-track" aria-label="예산 대비 사용량 ' + Math.round(progress(spent, project.budget)) +
    '%"><span style="width:' + progress(spent, project.budget) + '%"></span></div>' +
    '<div class="credit-breakdown">' + lines + '</div><p class="credit-caption">' +
    (balance < 0 ? "예산을 " + readableNumber(-balance) + " 크레딧 초과했습니다. " : "") +
    (estimate === null ? "컷당 평균 비용을 설정하면 추가 생성 수를 추정할 수 있습니다." :
      "컷당 " + readableNumber(project.unitCost) + " 크레딧 가정 · 추가 생성 약 " + readableNumber(estimate) + "컷") +
    '</p></div></section>';
}

function pipelinePanel(project, summary) {
  const count = project.shots.length;
  const lines = Object.entries(STAGES).map(([key, label]) =>
    '<div class="pipeline-row ' + key + '"><span>' + label + '</span><div class="track" aria-hidden="true">' +
    '<span style="width:' + progress(summary.counts[key], count) + '%"></span></div>' +
    '<strong>' + readableNumber(summary.counts[key]) + '컷</strong></div>'
  ).join("");
  return '<section class="panel">' + panelHeading("제작 파이프라인", viewLink("shots", "컷 관리")) +
    '<div class="pipeline">' + lines + '</div></section>';
}

function orderedShots(shots) {
  return [...shots].sort((a, b) => a.code.localeCompare(b.code, "ko-KR", { numeric: true }));
}

function shotTable(shots, compact = false) {
  const rows = shots.map(shot => {
    const source = safeLink(shot.link);
    return '<tr><td class="number">' + escapeHTML(shot.code) + '</td><td class="title-cell">' + escapeHTML(shot.title) +
      '</td><td>' + statusChip(shot.status) + '</td><td class="number">' + duration(shot.seconds) +
      '</td><td>' + escapeHTML(shot.tool) + '</td>' +
      (compact ? "" : '<td class="notes-cell">' +
        (source ? '<a class="button ghost" href="' + escapeHTML(source) +
          '" target="_blank" rel="noopener noreferrer">에셋·영상 ' + icon("link") + '</a>' : "—") + '</td>') +
      '<td class="row-actions"><button class="icon-button" type="button" data-action="edit-shot" data-id="' +
      escapeHTML(shot.id) + '" aria-label="' + escapeHTML(shot.code) + ' 수정">' + icon("edit") + '</button></td></tr>';
  }).join("");
  return '<div class="table-wrap" tabindex="0" role="region" aria-label="컷 목록"><table><thead><tr>' +
    '<th scope="col">컷</th><th scope="col">장면</th><th scope="col">상태</th><th scope="col">길이</th><th scope="col">도구</th>' +
    (compact ? "" : '<th scope="col">링크</th>') + '<th scope="col">수정</th></tr></thead><tbody>' +
    (rows || '<tr><td colspan="' + (compact ? 6 : 7) + '" class="empty">표시할 컷이 없습니다.</td></tr>') +
    '</tbody></table></div>';
}

function overviewView(project, summary) {
  const reviewed = project.checked.length;
  const displayShots = orderedShots(project.shots).slice(0, 5);
  return heading("제작 대시보드", "컷 진행률과 크레딧 지출, 출품 준비 상태를 확인하세요.") +
    '<section class="hero"><div class="hero-inner"><div class="hero-meta">' +
    (project.demo ? '<span class="hero-tag">샘플 프로젝트</span>' : "") +
    '<span class="hero-tag">' + icon("calendar") + escapeHTML(deadlineText(project)) + '</span></div>' +
    '<h2>' + escapeHTML(project.name) + '</h2>' +
    (project.description ? '<p>' + escapeHTML(project.description) + '</p>' : "") +
    '<div class="hero-actions">' + actionButton("new-shot", "컷 추가", "plus") +
    viewLink("submission", "제출 준비", "secondary") + '</div></div></section>' +
    '<div class="metrics">' +
    stat("전체 컷", "film", "", readableNumber(project.shots.length), "컷",
      "사용 확정 " + readableNumber(summary.counts.approved) + "컷") +
    stat("확정 분량", "clock", "blue", duration(summary.approvedSeconds), "",
      project.targetSeconds ? "목표 " + duration(project.targetSeconds) : "목표 분량 미설정") +
    stat("남은 크레딧", "coins", "amber", readableNumber(summary.balance), "CR",
      "예산 " + readableNumber(project.budget) + " CR") +
    stat("제출 준비", "clipboard", "mint", reviewed + " / " + CHECKLIST.length, "",
      reviewed === CHECKLIST.length ? "모든 항목 확인 완료" : (CHECKLIST.length - reviewed) + "개 항목 남음") +
    '</div><div class="detail-grid">' + pipelinePanel(project, summary) +
    creditPanel(project, summary, viewLink("credits", "사용 기록")) +
    '</div><section class="panel table-panel">' + panelHeading("컷 미리보기", viewLink("shots", "전체 보기")) +
    shotTable(displayShots, true) + '</section>';
}

function options(items, selected) {
  return items.map(([value, label]) =>
    '<option value="' + escapeHTML(value) + '"' + (value === selected ? " selected" : "") + '>' +
    escapeHTML(label) + '</option>'
  ).join("");
}

function shotsView() {
  return heading("컷 관리", "컷별 생성 도구, 프롬프트, 검수 결과를 기록합니다.", actionButton("new-shot", "컷 추가", "plus")) +
    '<section class="panel table-panel"><div class="filter-bar">' +
    '<input type="search" class="control" id="shot-query" aria-label="컷 검색" placeholder="컷 번호 또는 장면 검색" value="' + escapeHTML(filters.query) + '">' +
    '<select class="control" id="shot-filter" aria-label="컷 상태 필터">' +
    options([["", "모든 상태"], ...Object.entries(STAGES)], filters.status) + '</select>' +
    '<span class="list-meta" id="shot-match-count" aria-live="polite"></span></div><div id="shot-list"></div></section>';
}

function renderFilteredShots(project) {
  const query = filters.query.normalize("NFKC").toLowerCase().trim();
  const matches = orderedShots(project.shots.filter(shot =>
    (!filters.status || shot.status === filters.status) &&
    (!query || [shot.code, shot.title, shot.prompt, shot.notes].some(value => value.normalize("NFKC").toLowerCase().includes(query)))
  ));
  document.querySelector("#shot-match-count").textContent = matches.length + " / " + project.shots.length + "컷";
  document.querySelector("#shot-list").innerHTML = shotTable(matches);
}

function creditsView(project, summary) {
  const rows = [...project.ledger].reverse().sort((a, b) => b.date.localeCompare(a.date)).map(entry => {
    const shot = project.shots.find(item => item.id === entry.shotId);
    const code = shot?.code || (entry.shotCode ? entry.shotCode + " · 삭제된 컷" : "—");
    return '<tr><td class="number">' + entry.date + '</td><td>' + escapeHTML(code) + '</td><td>' +
      escapeHTML(entry.tool) + '</td><td>' + statusChip(entry.result, RESULT_TYPES) +
      '</td><td class="number">' + readableNumber(entry.amount) + '</td><td class="notes-cell">' +
      escapeHTML(entry.notes) + '</td><td class="row-actions">' +
      '<button type="button" class="icon-button" data-action="edit-credit" data-id="' + escapeHTML(entry.id) +
      '" aria-label="크레딧 기록 수정">' + icon("edit") + '</button></td></tr>';
  }).join("");
  return heading("크레딧", "채택한 결과와 실패·재시도에 쓴 크레딧을 함께 기록합니다.", actionButton("new-credit", "사용 기록 추가", "plus")) +
    '<div class="detail-grid">' + creditPanel(project, summary) +
    '<section class="panel">' + panelHeading("예산", actionButton("edit-project", "설정", "settings", "ghost")) +
    '<div class="credit-summary"><div class="credit-total"><strong>' + readableNumber(summary.balance) +
    '</strong><span>남은 크레딧</span></div><p class="credit-caption">' +
    '총 제작 예산 ' + readableNumber(project.budget) + ' CR · 컷당 예상 ' + readableNumber(project.unitCost) +
    ' CR</p><p class="credit-caption">기록된 지출 기준입니다. 여러 도구에서 기록할 때는 같은 단위의 크레딧을 입력하세요.</p></div></section></div>' +
    '<section class="panel table-panel">' + panelHeading("사용 기록", '<span class="subtle">' + project.ledger.length + '건</span>') +
    '<div class="table-wrap" tabindex="0" role="region" aria-label="크레딧 사용 기록"><table><thead><tr>' +
    ['날짜', '컷', '도구', '결과', '사용량', '메모', '수정'].map(label => '<th scope="col">' + label + '</th>').join("") +
    '</tr></thead><tbody>' + (rows || '<tr><td colspan="7" class="empty">등록된 사용 기록이 없습니다.</td></tr>') +
    '</tbody></table></div></section>';
}

function submissionView(project) {
  const url = safeLink(project.submissionUrl);
  const rows = CHECKLIST.map(([key, title, detail]) =>
    '<label class="checkline"><input type="checkbox" data-check="' + key + '"' +
    (project.checked.includes(key) ? ' checked' : '') + '><span><strong>' + title + '</strong><small>' + detail + '</small></span></label>'
  ).join("");
  const headAction = url ? '<a href="' + escapeHTML(url) +
    '" class="button secondary" target="_blank" rel="noopener noreferrer">' + icon("link") + '공식 제출 링크</a>' :
    actionButton("edit-project", "마감·링크 설정", "settings", "secondary");
  return heading("제출 준비", escapeHTML(deadlineText(project)), headAction) +
    '<section class="panel"><div class="submission-summary">' +
    panelHeading("출품 체크리스트", '<span id="checklist-count" class="subtle" aria-live="polite"></span>') +
    '<div class="track" id="checklist-track" role="progressbar" aria-label="체크리스트 진행률" aria-valuemin="0" aria-valuemax="' +
    CHECKLIST.length + '"><span></span></div></div><div class="checklist">' + rows + '</div></section>';
}

function updateChecklist(project) {
  const count = project.checked.length;
  const track = document.querySelector("#checklist-track");
  document.querySelector("#checklist-count").textContent = count + " / " + CHECKLIST.length + " 완료";
  track.setAttribute("aria-valuenow", String(count));
  track.firstElementChild.style.width = progress(count, CHECKLIST.length) + "%";
}

function render() {
  const project = currentProject();
  const view = activeView();
  projectSelect.innerHTML = options(state.projects.map(item => [item.id, item.name]), state.currentId);
  document.querySelector("#breadcrumb-page").textContent = PAGES[view];
  document.title = PAGES[view] + " · CPP Studio";
  for (const link of document.querySelectorAll(".navigation a")) {
    if (link.dataset.view === view) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const summary = summarize(project);
  switch (view) {
    case "shots":
      main.innerHTML = shotsView();
      renderFilteredShots(project);
      break;
    case "credits":
      main.innerHTML = creditsView(project, summary);
      break;
    case "submission":
      main.innerHTML = submissionView(project);
      updateChecklist(project);
      break;
    default:
      main.innerHTML = overviewView(project, summary);
  }
  updateSaveIndicator();
}

function inputField(label, name, value, attributes = "", full = false) {
  return '<label class="field' + (full ? ' full' : '') + '">' + label + '<input class="control" name="' +
    name + '" value="' + escapeHTML(value) + '" ' + attributes + '></label>';
}

function selectField(label, name, items, value, full = false) {
  return '<label class="field' + (full ? ' full' : '') + '">' + label + '<select class="control" name="' +
    name + '">' + options(items, value) + '</select></label>';
}

function textField(label, name, value, limit) {
  return '<label class="field full">' + label + '<textarea class="control" name="' + name + '" maxlength="' +
    limit + '">' + escapeHTML(value) + '</textarea></label>';
}

function dialogContent(title, body) {
  activeProjectForDialog = state.currentId;
  modalContent.innerHTML = '<div class="modal-body"><div class="modal-head"><h2 id="modal-title">' + title +
    '</h2><button type="button" class="icon-button" aria-label="닫기" data-close>' + icon("close") +
    '</button></div>' + body + '</div>';
  modalContent.querySelector("[data-close]").addEventListener("click", () => modal.close());
  if (!modal.open) modal.showModal();
  (modalContent.querySelector("form .control") || modalContent.querySelector("[data-close]")).focus();
}

function formDialog(title, fields, onSubmit, { onDelete, onCopy } = {}) {
  dialogContent(title, '<form><div class="modal-fields">' + fields +
    '</div><p class="error" role="alert" hidden></p><div class="modal-foot">' +
    (onDelete ? '<button type="button" class="button danger left" data-remove>삭제</button>' : "") +
    (onCopy ? '<button type="button" class="button secondary" data-copy>프롬프트 복사</button>' : "") +
    '<button type="button" class="button secondary" data-cancel>취소</button>' +
    '<button type="submit" class="button primary">저장</button></div></form>');
  const form = modalContent.querySelector("form");
  form.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
  form.querySelector("[data-remove]")?.addEventListener("click", onDelete);
  form.querySelector("[data-copy]")?.addEventListener("click", event => onCopy(form, event.currentTarget));
  form.addEventListener("submit", event => {
    event.preventDefault();
    try {
      if (activeProjectForDialog !== state.currentId) throw new Error("프로젝트가 바뀌었습니다. 입력창을 다시 열어 주세요.");
      const message = onSubmit(new FormData(form));
      modal.close();
      persist();
      render();
      main.focus();
      if (storageAvailable && !invalidStoredData) showToast(message);
    } catch (error) {
      const feedback = form.querySelector(".error");
      feedback.hidden = false;
      feedback.textContent = error.message;
    }
  });
}

function confirmAction(title, message, label, confirm, style = "danger") {
  dialogContent(title, '<p>' + escapeHTML(message) + '</p><div class="modal-foot">' +
    '<button type="button" class="button secondary" data-cancel>취소</button>' +
    '<button type="button" class="button ' + style + '" data-confirm>' + label + '</button></div>');
  modalContent.querySelector("[data-cancel]").addEventListener("click", () => modal.close());
  modalContent.querySelector("[data-confirm]").addEventListener("click", confirm);
  modalContent.querySelector("[data-cancel]").focus();
}

function removeEntity(title, note, callback) {
  confirmAction(title, note, "삭제", () => {
    callback();
    modal.close();
    persist();
    render();
    main.focus();
    if (storageAvailable && !invalidStoredData) showToast("삭제했습니다.");
  });
}

function requiredText(data, key, label) {
  const value = data.get(key).trim();
  if (!value) throw new Error(label + " 입력해 주세요.");
  return value;
}

function legalLink(data, key) {
  const value = data.get(key).trim();
  if (value && !safeLink(value)) throw new Error("링크를 https:// 또는 http:// 주소로 입력해 주세요.");
  return value;
}

function projectDialog(project) {
  const defaults = {
    name: "", description: "", deadline: "", tool: "CapCut",
    budget: "", unitCost: "", targetSeconds: "", submissionUrl: ""
  };
  const values = project || defaults;
  const fields =
    inputField("프로젝트 이름", "name", values.name, 'required maxlength="80"', true) +
    inputField("한 줄 소개", "description", values.description, 'maxlength="250"', true) +
    selectField("기본 제작 도구", "tool", TOOLS.map(tool => [tool, tool]), values.tool) +
    inputField("목표 분량(초)", "targetSeconds", values.targetSeconds, 'type="number" min="0" max="86400" step=".01"') +
    inputField("제작 예산(크레딧)", "budget", values.budget, 'type="number" min="0" max="1000000000" step="1"') +
    inputField("컷당 예상 크레딧", "unitCost", values.unitCost, 'type="number" min="0" max="1000000000" step="1"') +
    inputField("제출 마감일", "deadline", values.deadline, 'type="date" min="0001-01-01" max="9999-12-31"', true) +
    inputField("공식 제출 링크", "submissionUrl", values.submissionUrl, 'type="url" maxlength="2048" placeholder="https://"', true);
  formDialog(project ? "프로젝트 설정" : "새 프로젝트", fields, data => {
    const deadline = data.get("deadline");
    if (deadline && !validDate(deadline)) throw new Error("마감일을 확인해 주세요.");
    const next = {
      name: requiredText(data, "name", "프로젝트 이름을"),
      description: data.get("description").trim(), deadline, tool: data.get("tool"),
      budget: Number(data.get("budget")), unitCost: Number(data.get("unitCost")),
      targetSeconds: Number(data.get("targetSeconds")), submissionUrl: legalLink(data, "submissionUrl")
    };
    if (project) {
      Object.assign(project, next);
      return "프로젝트 설정을 저장했습니다.";
    }
    if (state.projects.length >= 100) throw new Error("프로젝트를 100개까지 저장할 수 있습니다.");
    const record = { ...next, id: newId(), demo: false, shots: [], ledger: [], checked: [] };
    state.projects.push(record);
    switchProject(record.id);
    location.hash = "overview";
    return "새 프로젝트를 만들었습니다.";
  }, {
    onDelete: project && state.projects.length > 1 ?
      () => removeEntity("프로젝트 삭제", "이 프로젝트의 컷, 크레딧 기록, 체크리스트를 모두 삭제합니다.", () => {
        state.projects = state.projects.filter(item => item.id !== project.id);
        switchProject(state.projects[0].id);
      }) : null
  });
}

function nextShotCode(project) {
  const used = new Set(project.shots.map(shot => shot.code.toLowerCase()));
  let sequence = project.shots.length + 1;
  const code = () => "S" + String(sequence).padStart(2, "0");
  while (used.has(code().toLowerCase())) sequence += 1;
  return code();
}

function shotDialog(project, shot) {
  const values = shot || {
    code: nextShotCode(project), title: "", status: "planned", seconds: 5,
    tool: project.tool, link: "", prompt: "", notes: ""
  };
  const fields =
    inputField("컷 번호", "code", values.code, 'required maxlength="24" placeholder="S01"') +
    inputField("컷 길이(초)", "seconds", values.seconds, 'type="number" min="0" max="86400" step=".01" required') +
    inputField("장면 이름", "title", values.title, 'required maxlength="100"', true) +
    selectField("제작 상태", "status", Object.entries(STAGES), values.status) +
    selectField("생성 도구", "tool", TOOLS.map(tool => [tool, tool]), values.tool) +
    inputField("에셋·영상 링크", "link", values.link, 'type="url" maxlength="2048" placeholder="https://"', true) +
    textField("생성 프롬프트", "prompt", values.prompt, 4000) +
    textField("검수·재생성 메모", "notes", values.notes, 4000);
  formDialog(shot ? "컷 수정" : "컷 추가", fields, data => {
    const code = requiredText(data, "code", "컷 번호를");
    if (project.shots.some(item => item.id !== shot?.id && item.code.toLowerCase() === code.toLowerCase())) {
      throw new Error("이미 사용 중인 컷 번호입니다.");
    }
    const entry = {
      code, title: requiredText(data, "title", "장면 이름을"), seconds: Number(data.get("seconds")),
      status: data.get("status"), tool: data.get("tool"), link: legalLink(data, "link"),
      prompt: data.get("prompt").trim(), notes: data.get("notes").trim()
    };
    if (shot) {
      Object.assign(shot, entry);
    } else {
      if (project.shots.length >= 5000) throw new Error("프로젝트당 컷을 5,000개까지 저장할 수 있습니다.");
      project.shots.push({ ...entry, id: newId() });
    }
    return "컷을 저장했습니다.";
  }, {
    onCopy: async (form, button) => {
      const field = form.elements.prompt;
      if (!field.value.trim()) {
        button.textContent = "프롬프트 입력 필요";
        field.focus();
        return;
      }
      try {
        await navigator.clipboard.writeText(field.value);
        button.textContent = "복사 완료";
      } catch {
        field.select();
        button.textContent = "선택됨 · 복사 단축키 사용";
      }
    },
    onDelete: shot ? () => removeEntity("컷 삭제", shot.code + " 컷을 삭제합니다. 이 컷에 기록한 크레딧 지출은 남습니다.", () => {
      for (const entry of project.ledger) {
        if (entry.shotId === shot.id) entry.shotCode = shot.code;
      }
      project.shots = project.shots.filter(item => item.id !== shot.id);
    }) : null
  });
}

function creditDialog(project, entry) {
  const values = entry || { amount: project.unitCost || "", tool: project.tool, shotId: "", result: "review", date: dateValue(), notes: "" };
  const shotOptions = [["", "연결할 컷 없음"], ...orderedShots(project.shots).map(shot => [shot.id, shot.code + " · " + shot.title])];
  if (values.shotId && !shotOptions.some(([id]) => id === values.shotId)) {
    shotOptions.push([values.shotId, values.shotCode + " · 삭제된 컷"]);
  }
  const fields =
    inputField("사용량(크레딧)", "amount", values.amount, 'type="number" min="1" max="1000000000" step="1" required') +
    inputField("사용일", "date", values.date, 'type="date" min="0001-01-01" max="9999-12-31" required') +
    selectField("제작 도구", "tool", TOOLS.map(tool => [tool, tool]), values.tool) +
    selectField("결과", "result", Object.entries(RESULT_TYPES), values.result) +
    selectField("관련 컷", "shotId", shotOptions, values.shotId, true) +
    textField("사용 메모", "notes", values.notes, 4000);
  formDialog(entry ? "사용 기록 수정" : "사용 기록 추가", fields, data => {
    const date = data.get("date");
    if (!validDate(date)) throw new Error("사용일을 확인해 주세요.");
    const shotId = data.get("shotId");
    const shotCode = project.shots.find(shot => shot.id === shotId)?.code || (shotId ? values.shotCode : "");
    const record = {
      amount: Number(data.get("amount")), date, tool: data.get("tool"), result: data.get("result"),
      shotId, shotCode, notes: data.get("notes").trim()
    };
    if (entry) {
      Object.assign(entry, record);
    } else {
      if (project.ledger.length >= 10000) throw new Error("프로젝트당 사용 기록을 10,000건까지 저장할 수 있습니다.");
      project.ledger.push({ ...record, id: newId() });
    }
    return "크레딧 사용 기록을 저장했습니다.";
  }, {
    onDelete: entry ? () => removeEntity("사용 기록 삭제", "선택한 지출 기록을 삭제하고 예산과 잔액을 다시 계산합니다.", () => {
      project.ledger = project.ledger.filter(item => item.id !== entry.id);
    }) : null
  });
}

function exportBackup() {
  const backup = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(backup);
  const link = document.createElement("a");
  link.href = url;
  link.download = "cpp-studio-backup-" + dateValue() + ".json";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  modal.close();
  showToast("JSON 백업을 내려받았습니다.");
}

function backupDialog() {
  dialogContent("데이터 백업", '<p>프로젝트와 컷, 프롬프트, 크레딧 기록을 JSON 파일로 내려받거나 다른 브라우저에서 복원할 수 있습니다.</p>' +
    '<div class="modal-foot"><button type="button" class="button secondary" data-import>JSON 가져오기</button>' +
    '<button type="button" class="button primary" data-export>JSON 내려받기</button></div>');
  modalContent.querySelector("[data-import]").addEventListener("click", () => importFile.click());
  modalContent.querySelector("[data-export]").addEventListener("click", exportBackup);
}

importFile.addEventListener("change", async () => {
  const [file] = importFile.files;
  importFile.value = "";
  if (!file) return;
  try {
    if (file.size > 20 * 1024 * 1024) throw new Error("백업 파일은 20MB 이하여야 합니다.");
    const imported = validateBackup(JSON.parse(await file.text()));
    confirmAction("백업 복원", "현재 브라우저의 모든 프로젝트를 선택한 백업의 프로젝트 " +
      imported.projects.length + "개로 교체할까요?", "복원", () => {
      state = imported;
      filters = { query: "", status: "" };
      modal.close();
      persist({ replaceInvalid: true });
      render();
      main.focus();
      if (storageAvailable) showToast("백업을 복원했습니다.");
    }, "primary");
  } catch (error) {
    dialogContent("백업을 읽을 수 없습니다", "<p>" +
      escapeHTML(error instanceof SyntaxError ? "유효한 JSON 파일을 선택해 주세요." : error.message) + "</p>");
  }
});

function switchProject(id) {
  state.currentId = id;
  filters = { query: "", status: "" };
}

projectSelect.addEventListener("change", () => {
  switchProject(projectSelect.value);
  persist();
  render();
});

main.addEventListener("input", event => {
  if (event.target.id !== "shot-query") return;
  filters.query = event.target.value;
  renderFilteredShots(currentProject());
});

main.addEventListener("change", event => {
  const project = currentProject();
  if (event.target.id === "shot-filter") {
    filters.status = event.target.value;
    renderFilteredShots(project);
  }
  if (event.target.dataset.check) {
    const key = event.target.dataset.check;
    project.checked = project.checked.filter(item => item !== key);
    if (event.target.checked) project.checked.push(key);
    persist();
    updateChecklist(project);
  }
});

main.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const project = currentProject();
  const { action, id } = button.dataset;
  switch (action) {
    case "new-shot":
      shotDialog(project);
      break;
    case "edit-shot":
      shotDialog(project, project.shots.find(shot => shot.id === id));
      break;
    case "new-credit":
      creditDialog(project);
      break;
    case "edit-credit":
      creditDialog(project, project.ledger.find(entry => entry.id === id));
      break;
    case "edit-project":
      projectDialog(project);
      break;
  }
});

document.querySelector("#new-project").addEventListener("click", () => projectDialog());
document.querySelector("#edit-project").addEventListener("click", () => projectDialog(currentProject()));
document.querySelector("#backup").addEventListener("click", backupDialog);
window.addEventListener("hashchange", () => {
  render();
  main.focus();
  window.scrollTo(0, 0);
});
window.addEventListener("storage", event => {
  if (event.key !== STORAGE_KEY || !event.newValue) return;
  try {
    state = validateBackup(JSON.parse(event.newValue));
    invalidStoredData = false;
    storageAvailable = true;
    if (modal.open) {
      modal.close();
      showToast("다른 탭에서 작업 내용이 저장되어 입력창을 닫았습니다.");
    }
    render();
  } catch {
    invalidStoredData = true;
    updateSaveIndicator();
  }
});

for (const node of document.querySelectorAll("[data-icon]")) node.innerHTML = icon(node.dataset.icon);
render();
if (!invalidStoredData && storageAvailable && !localStorage.getItem(STORAGE_KEY)) persist();
