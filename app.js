/**
 * 1. PortfolioItem: 개별 프로젝트/활동의 정보, 유효성 규칙, 펼침 상태를 책임지는 객체
 */
class PortfolioItem {
  static ALLOWED_CATEGORIES = ["project", "activity"];
  static DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

  #id;
  #title;
  #category;
  #startDate;
  #endDate;
  #tags;
  #summary;
  #details;
  #isExpanded;

  constructor({ id, title, category, startDate, endDate, tags = [], summary = "", details = "" }) {
    if (!id || typeof id !== "string" || !id.trim()) {
      throw new Error("항목 ID는 비어 있을 수 없습니다.");
    }
    if (!title || typeof title !== "string" || !title.trim()) {
      throw new Error("제목은 비어 있을 수 없습니다.");
    }
    if (!PortfolioItem.ALLOWED_CATEGORIES.includes(category)) {
      throw new Error(`허용되지 않은 분류입니다: ${category}`);
    }
    if (!PortfolioItem.DATE_PATTERN.test(startDate)) {
      throw new Error("시작일은 YYYY-MM 형식이어야 합니다.");
    }
    if (endDate !== "present") {
      if (!PortfolioItem.DATE_PATTERN.test(endDate)) {
        throw new Error("종료일은 YYYY-MM 형식 또는 'present'여야 합니다.");
      }
      if (endDate < startDate) {
        throw new Error(`종료일(${endDate})은 시작일(${startDate})보다 빠를 수 없습니다.`);
      }
    }

    this.#id = id.trim();
    this.#title = title.trim();
    this.#category = category;
    this.#startDate = startDate;
    this.#endDate = endDate;
    this.#tags = [...new Set(tags.map((t) => t.trim()).filter(Boolean))];
    this.#summary = summary.trim();
    this.#details = details.trim();
    this.#isExpanded = false;
  }

  get id() { return this.#id; }
  get title() { return this.#title; }
  get category() { return this.#category; }
  get startDate() { return this.#startDate; }
  get endDate() { return this.#endDate; }
  get tags() { return [...this.#tags]; } // 방어적 복사: 외부에서 원본 배열 수정 차단
  get summary() { return this.#summary; }
  get details() { return this.#details; }
  get isExpanded() { return this.#isExpanded; }

  // 자신의 펼침 상태만 변경 (다른 항목에 영향 없음)
  toggleExpand() {
    this.#isExpanded = !this.#isExpanded;
    return this.#isExpanded;
  }

  // 주어진 탐색 조건에 자신이 부합하는지 스스로 판단
  matches(criteria) {
    if (criteria.category !== "all" && this.#category !== criteria.category) {
      return false;
    }
    if (criteria.tag !== "all" && !this.#tags.includes(criteria.tag)) {
      return false;
    }
    if (criteria.keyword) {
      const q = criteria.keyword.toLowerCase();
      const targetText = `${this.#title} ${this.#summary} ${this.#details} ${this.#tags.join(" ")}`.toLowerCase();
      return targetText.includes(q);
    }
    return true;
  }

  compareByDate(other, sortOrder) {
    if (this.#startDate === other.startDate) return 0;
    const asc = this.#startDate < other.startDate ? -1 : 1;
    return sortOrder === "newest" ? -asc : asc;
  }
}

/**
 * 2. FilterCriteria: 검색·필터·정렬 조건을 관리하고 잘못된 요청 시 기존 상태를 유지하는 객체
 */
class FilterCriteria {
  static ALLOWED_CATEGORIES = ["all", "project", "activity"];
  static ALLOWED_SORTS = ["newest", "oldest"];

  #keyword = "";
  #category = "all";
  #tag = "all";
  #sortOrder = "newest";

  get keyword() { return this.#keyword; }
  get category() { return this.#category; }
  get tag() { return this.#tag; }
  get sortOrder() { return this.#sortOrder; }

  setKeyword(value) {
    this.#keyword = typeof value === "string" ? value.trim() : "";
  }

  setCategory(value) {
    if (!FilterCriteria.ALLOWED_CATEGORIES.includes(value)) {
      throw new Error(`유효하지 않은 필터 분류입니다: ${value}`);
    }
    this.#category = value;
  }

  setTag(value) {
    this.#tag = value || "all";
  }

  setSortOrder(value) {
    if (!FilterCriteria.ALLOWED_SORTS.includes(value)) {
      throw new Error(`유효하지 않은 정렬 기준입니다: ${value}`);
    }
    this.#sortOrder = value;
  }

  reset() {
    this.#keyword = "";
    this.#category = "all";
    this.#tag = "all";
    this.#sortOrder = "newest";
  }

  hasActiveFilter() {
    return this.#keyword !== "" || this.#category !== "all" || this.#tag !== "all";
  }
}

/**
 * 3. PortfolioRepository: 원본 항목 목록 관리, 중복 방지, 조건 기반 조회를 책임지는 객체
 */
class PortfolioRepository {
  #items = [];

  addItem(item) {
    if (!(item instanceof PortfolioItem)) {
      throw new Error("PortfolioItem 인스턴스만 등록할 수 있습니다.");
    }
    if (this.#items.some((existing) => existing.id === item.id)) {
      throw new Error(`이미 존재하는 ID입니다: ${item.id}`);
    }
    this.#items.push(item);
  }

  getAllItems() {
    return [...this.#items]; // 원본 배열 보호
  }

  findById(id) {
    return this.#items.find((item) => item.id === id) || null;
  }

  getAllTags() {
    const tagSet = new Set();
    this.#items.forEach((item) => item.tags.forEach((tag) => tagSet.add(tag)));
    return [...tagSet].sort();
  }

  // 원본 목록을 변경하지 않고 필터링 및 정렬된 새 배열 반환
  query(criteria) {
    return this.#items
      .filter((item) => item.matches(criteria))
      .sort((a, b) => a.compareByDate(b, criteria.sortOrder));
  }
}

/**
 * 4. PortfolioView: DOM 렌더링과 사용자 피드백 표시만 전담하는 객체
 */
class PortfolioView {
  constructor() {
    this.itemListEl = document.getElementById("item-list");
    this.tagFiltersEl = document.getElementById("tag-filters");
    this.resultCountEl = document.getElementById("result-count");
    this.feedbackEl = document.getElementById("feedback-message");
  }

  escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  renderTagFilters(tags, activeTag) {
    const allBtn = `<button type="button" class="tag-btn ${activeTag === "all" ? "active" : ""}" data-tag="all">#전체</button>`;
    const tagBtns = tags
      .map((tag) => `<button type="button" class="tag-btn ${activeTag === tag ? "active" : ""}" data-tag="${this.escapeHtml(tag)}">#${this.escapeHtml(tag)}</button>`)
      .join("");
    this.tagFiltersEl.innerHTML = allBtn + tagBtns;
  }

  renderItems(items, totalCount, hasActiveFilter) {
    this.resultCountEl.textContent = `표시 항목: ${items.length} / 전체 ${totalCount}개`;

    if (items.length === 0) {
      this.itemListEl.innerHTML = `
        <div class="empty-state">
          <p>${hasActiveFilter ? "조건에 맞는 항목이 없습니다." : "등록된 포트폴리오 항목이 없습니다."}</p>
        </div>
      `;
      return;
    }

    this.itemListEl.innerHTML = items.map((item) => {
      const badgeLabel = item.category === "project" ? "Project" : "Activity";
      const periodText = `${item.startDate} ~ ${item.endDate === "present" ? "현재" : item.endDate}`;
      const tagsHtml = item.tags.map((t) => `<span class="card-tag">#${this.escapeHtml(t)}</span>`).join("");

      return `
        <article class="card" data-id="${this.escapeHtml(item.id)}">
          <div class="card-header">
            <div>
              <span class="badge ${item.category}">${badgeLabel}</span>
              <span class="period">${this.escapeHtml(periodText)}</span>
              <h3 class="card-title">${this.escapeHtml(item.title)}</h3>
            </div>
            <button type="button" class="btn-outline toggle-btn" data-id="${this.escapeHtml(item.id)}">
              ${item.isExpanded ? "접기 ▲" : "상세 보기 ▼"}
            </button>
          </div>
          <p class="card-summary">${this.escapeHtml(item.summary)}</p>
          <div class="card-tags">${tagsHtml}</div>
          ${item.isExpanded ? `<div class="card-details">${this.escapeHtml(item.details || "추가 상세 설명이 없습니다.")}</div>` : ""}
        </article>
      `;
    }).join("");
  }

  showFeedback(message, isError = false) {
    this.feedbackEl.textContent = message;
    this.feedbackEl.className = `feedback ${isError ? "error" : "success"}`;
  }
}

/**
 * 5. PortfolioController: 사용자 요청을 받아 객체 간 협력을 조율하는 객체
 */
class PortfolioController {
  constructor(repository, criteria, view) {
    this.repository = repository;
    this.criteria = criteria;
    this.view = view;
    this.bindEvents();
    this.render();
  }

  bindEvents() {
    const searchInput = document.getElementById("search-input");
    const categorySelect = document.getElementById("category-select");
    const sortSelect = document.getElementById("sort-select");
    const resetBtn = document.getElementById("reset-btn");
    const addForm = document.getElementById("add-item-form");

    searchInput.addEventListener("input", (e) => {
      this.criteria.setKeyword(e.target.value);
      this.render();
    });

    categorySelect.addEventListener("change", (e) => {
      this.criteria.setCategory(e.target.value);
      this.render();
    });

    sortSelect.addEventListener("change", (e) => {
      this.criteria.setSortOrder(e.target.value);
      this.render();
    });

    this.view.tagFiltersEl.addEventListener("click", (e) => {
      const btn = e.target.closest(".tag-btn");
      if (!btn) return;
      this.criteria.setTag(btn.dataset.tag);
      this.render();
    });

    this.view.itemListEl.addEventListener("click", (e) => {
      const btn = e.target.closest(".toggle-btn");
      if (!btn) return;
      const item = this.repository.findById(btn.dataset.id);
      if (item) {
        item.toggleExpand();
        this.render();
      }
    });

    resetBtn.addEventListener("click", () => {
      this.criteria.reset();
      searchInput.value = "";
      categorySelect.value = "all";
      sortSelect.value = "newest";
      this.render();
    });

    addForm.addEventListener("submit", (e) => {
      e.preventDefault();
      try {
        const newItem = new PortfolioItem({
          id: document.getElementById("input-id").value,
          title: document.getElementById("input-title").value,
          category: document.getElementById("input-category").value,
          startDate: document.getElementById("input-start").value,
          endDate: document.getElementById("input-end").value,
          tags: document.getElementById("input-tags").value.split(","),
          summary: document.getElementById("input-summary").value,
          details: document.getElementById("input-details").value
        });
        this.repository.addItem(newItem);
        this.view.showFeedback(`'${newItem.title}' 항목이 정상적으로 등록되었습니다.`, false);
        addForm.reset();
        this.render();
      } catch (err) {
        this.view.showFeedback(`등록 거부: ${err.message}`, true);
      }
    });
  }

  render() {
    const filteredItems = this.repository.query(this.criteria);
    const allTags = this.repository.getAllTags();
    this.view.renderTagFilters(allTags, this.criteria.tag);
    this.view.renderItems(filteredItems, this.repository.getAllItems().length, this.criteria.hasActiveFilter());
  }
}

// 초기 포트폴리오 데이터 (실제 본인 포트폴리오 내용에 맞게 자유롭게 수정 가능)
const INITIAL_DATA = [
  {
    id: "proj-01",
    title: "자율주행 차량 궤적 예측 연구 (Style-Aware Neighbor Relevance)",
    category: "project",
    startDate: "2026-11",
    endDate: "present",
    tags: ["Python", "PyTorch", "Autonomous Driving"],
    summary: "Argoverse 1 데이터셋을 활용해 주변 차량의 주행 스타일을 반영한 궤적 예측 모델 개선",
    details: "NeurIPS 2025 Driving-Style-Adaptive 프레임워크를 확장하여 주변 에이전트 간 상호작용 중요도를 동적으로 추정하는 구조를 실험 및 구현했습니다."
  },
  {
    id: "act-01",
    title: "컴퓨터공학부 클러스터 서버 관리 조교",
    category: "activity",
    startDate: "2026-09",
    endDate: "present",
    tags: ["Linux", "Server", "DevOps"],
    summary: "학부 리눅스 클러스터 서버 계정·스토리지 쿼터 및 작업 스케줄링 환경 관리",
    details: "사용자 계정 생성 및 권한 관리, 디스크 용량 할당 정책 유지, GPU/CPU 작업 런타임 설정을 담당하며 안정적인 실습 환경을 운영했습니다."
  },
  {
    id: "proj-02",
    title: "GitHub Pages 기반 개인 포트폴리오 구축 및 OOP 리팩터링",
    category: "project",
    startDate: "2026-11",
    endDate: "2026-12",
    tags: ["JavaScript", "HTML/CSS", "OOP"],
    summary: "정적 포트폴리오의 프로젝트·활동 섹션을 객체지향 구조로 재설계하여 탐색·검증 기능 추가",
    details: "도메인 객체, 필터 상태 객체, 저장소, 뷰, 컨트롤러로 책임을 분리하여 데이터 무결성 검증과 독립적 상태 관리를 구현했습니다."
  },
  {
    id: "act-02",
    title: "외대부고 캠프 생활멘토 1팀",
    category: "activity",
    startDate: "2026-07",
    endDate: "2026-08",
    tags: ["Mentoring", "Leadership"],
    summary: "캠프 참가 학생들의 학습·생활 지도 및 팀 커뮤니케이션 조율",
    details: "일정 관리와 학생 상담을 수행하며 협업과 문제 해결 역량을 길렀습니다."
  }
];

// 앱 초기화
const repository = new PortfolioRepository();
INITIAL_DATA.forEach((raw) => repository.addItem(new PortfolioItem(raw)));
const criteria = new FilterCriteria();
const view = new PortfolioView();
const controller = new PortfolioController(repository, criteria, view);
