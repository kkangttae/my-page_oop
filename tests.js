function runVerificationTests() {
  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, passed: true, message: "통과 (PASS)" });
    } catch (err) {
      results.push({ name, passed: false, message: `실패 (FAIL): ${err.message}` });
    }
  }

  function assert(condition, msg) {
    if (!condition) throw new Error(msg);
  }

  // [사례 1: 정상 동작] 항목 추가 및 검색/필터/정렬
  test("1. 정상 동작: 항목 등록, 태그 필터 및 최신순 정렬", () => {
    const repo = new PortfolioRepository();
    repo.addItem(new PortfolioItem({ id: "t1", title: "과거 프로젝트", category: "project", startDate: "2025-01", endDate: "2025-06", tags: ["Python"] }));
    repo.addItem(new PortfolioItem({ id: "t2", title: "최신 프로젝트", category: "project", startDate: "2026-05", endDate: "present", tags: ["Python", "AI"] }));

    const c = new FilterCriteria();
    c.setTag("Python");
    c.setSortOrder("newest");
    const queried = repo.query(c);

    assert(queried.length === 2, "필터 결과 개수가 2여야 합니다.");
    assert(queried[0].id === "t2", "최신순 정렬 시 t2가 먼저 와야 합니다.");
  });

  // [사례 2: 경계/예외 상황] 빈 제목 및 잘못된 날짜 등록 거부
  test("2. 예외 처리: 빈 제목 및 종료일 < 시작일 등록 거부", () => {
    let emptyTitleBlocked = false;
    try {
      new PortfolioItem({ id: "e1", title: "   ", category: "project", startDate: "2026-01", endDate: "2026-05" });
    } catch { emptyTitleBlocked = true; }
    assert(emptyTitleBlocked, "빈 제목은 예외가 발생해야 합니다.");

    let invalidDateBlocked = false;
    try {
      new PortfolioItem({ id: "e2", title: "날짜 오류", category: "project", startDate: "2026-08", endDate: "2026-03" });
    } catch { invalidDateBlocked = true; }
    assert(invalidDateBlocked, "종료일이 시작일보다 빠르면 예외가 발생해야 합니다.");
  });

  // [사례 3: 예외 처리 및 상태 유지] 중복 ID 등록 거부 시 기존 목록 유지
  test("3. 상태 유지: 중복 ID 등록 거부 및 원본 목록 보존", () => {
    const repo = new PortfolioRepository();
    repo.addItem(new PortfolioItem({ id: "dup", title: "원본", category: "activity", startDate: "2026-01", endDate: "2026-02" }));

    let duplicateBlocked = false;
    try {
      repo.addItem(new PortfolioItem({ id: "dup", title: "중복", category: "activity", startDate: "2026-03", endDate: "2026-04" }));
    } catch { duplicateBlocked = true; }

    assert(duplicateBlocked, "중복 ID는 거부되어야 합니다.");
    assert(repo.getAllItems().length === 1 && repo.findById("dup").title === "원본", "기존 상태가 유지되어야 합니다.");
  });

  // [사례 4: 상태 유지] 한 항목의 펼침 상태 변경이 다른 항목에 영향 없음
  test("4. 상태 독립성: A 항목 펼침 시 B 항목 상태 불변", () => {
    const itemA = new PortfolioItem({ id: "a", title: "A", category: "project", startDate: "2026-01", endDate: "2026-02" });
    const itemB = new PortfolioItem({ id: "b", title: "B", category: "project", startDate: "2026-03", endDate: "2026-04" });

    itemA.toggleExpand();
    assert(itemA.isExpanded === true, "A는 펼침 상태여야 합니다.");
    assert(itemB.isExpanded === false, "B는 접힘 상태를 유지해야 합니다.");
  });

  // [사례 5: 경계 상황 및 상태 복원] 검색 결과 0건 및 조건 초기화 후 원본 복원
  test("5. 경계 상황 & 복원: 검색 결과 0건 처리 및 초기화 후 전체 복원", () => {
    const repo = new PortfolioRepository();
    repo.addItem(new PortfolioItem({ id: "r1", title: "Alpha", category: "project", startDate: "2026-01", endDate: "2026-02" }));
    repo.addItem(new PortfolioItem({ id: "r2", title: "Beta", category: "activity", startDate: "2026-03", endDate: "2026-04" }));

    const c = new FilterCriteria();
    c.setKeyword("존재하지않는검색어");
    assert(repo.query(c).length === 0, "검색 결과가 0건이어야 합니다.");

    c.reset();
    assert(repo.query(c).length === 2, "조건 초기화 후 원본 2개가 모두 복원되어야 합니다.");
  });

  // [사례 6: 예외 시 기존 유효 상태 유지] 잘못된 정렬 기준 요청 거부
  test("6. 규칙 유지: 잘못된 정렬 기준 요청 시 기존 정렬 상태 유지", () => {
    const c = new FilterCriteria();
    c.setSortOrder("oldest");
    let blocked = false;
    try {
      c.setSortOrder("random-invalid");
    } catch { blocked = true; }

    assert(blocked, "허용되지 않은 정렬 기준은 거부되어야 합니다.");
    assert(c.sortOrder === "oldest", "기존 유효 상태(oldest)가 유지되어야 합니다.");
  });

  const container = document.getElementById("test-results");
  container.classList.remove("hidden");
  container.innerHTML = `
    <h3>자동 검증 테스트 결과 (${results.filter((r) => r.passed).length}/${results.length} 통과)</h3>
    <ul>
      ${results.map((r) => `<li class="${r.passed ? "test-pass" : "test-fail"}"><strong>${r.name}</strong> — ${r.message}</li>`).join("")}
    </ul>
  `;
}

document.getElementById("run-tests-btn").addEventListener("click", runVerificationTests);

