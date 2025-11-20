/**********************
 Part 1 — Helpers & Selectors
**********************/

/* ---------- storage keys ---------- */
const LS_BOOKS   = "lms_books_v1";
const LS_MEMBERS = "lms_members_v1";
const LS_LOANS   = "lms_loans_v1";

/* ---------- tiny helpers ---------- */
function load(key){ try{ return JSON.parse(localStorage.getItem(key) || "[]"); } catch(e){ return []; } }
function save(key, data){ localStorage.setItem(key, JSON.stringify(data)); }
function genId(pref="id"){ return pref + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2,8); }
function formatDateISO(d){ const dt = new Date(d); return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,"0")}-${String(dt.getDate()).padStart(2,"0")}`; }
function daysFromNow(n){ const d = new Date(); d.setDate(d.getDate()+n); return formatDateISO(d); }
function escapeHtml(s){ if (s===undefined || s===null) return ""; return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

/* safe event attach (no errors if element missing) */
function safeAddEvent(el, ev, fn){
  try{
    if(!el) return;
    if(typeof el.addEventListener === "function") el.addEventListener(ev, fn);
  }catch(e){}
}

/* ---------- in-memory data (load from localStorage) ---------- */
let books   = load(LS_BOOKS);
let members = load(LS_MEMBERS);
let loans   = load(LS_LOANS);

/* ---------- DOM elements (exact IDs from your HTML) ---------- */
/* top-level */
const navButtons = document.querySelectorAll(".nav-btn");
const pageTitle  = document.getElementById("page-title");
const content    = document.getElementById("content");
const chartsArea = document.getElementById("charts-area");
const searchInput = document.getElementById("search");

/* book modal */
const addBookBtn = document.getElementById("add-book");
const modalBG = document.getElementById("modal-bg");
const saveBookBtn = document.getElementById("save-book");
const cancelBookBtn = document.getElementById("cancel-book");
const bookTitle = document.getElementById("book-title");
const bookAuthor = document.getElementById("book-author");
const bookIsbn = document.getElementById("book-isbn");
const bookCover = document.getElementById("book-cover");
const bookCoverPreview = document.getElementById("book-cover-preview");

/* member modal */
const addMemberBtn = document.getElementById("add-member");
const memberModal = document.getElementById("member-modal-bg");
const saveMemberBtn = document.getElementById("save-member");
const cancelMemberBtn = document.getElementById("cancel-member");
const memberName = document.getElementById("member-name");
const memberEmail = document.getElementById("member-email");
const memberIdnum = document.getElementById("member-idnum");
const memberAddress = document.getElementById("member-address");
const memberPhoto = document.getElementById("member-photo");
const memberPhotoPreview = document.getElementById("member-photo-preview");

/* loan modal */
const addLoanBtn = document.getElementById("add-loan");
const loanModal = document.getElementById("loan-modal-bg");
const loanMember = document.getElementById("loan-member");
const loanBook = document.getElementById("loan-book");
const loanIssueDate = document.getElementById("loan-issue-date");
const loanDueDate = document.getElementById("loan-due-date");
const saveLoanBtn = document.getElementById("save-loan");
const cancelLoanBtn = document.getElementById("cancel-loan");

/* receipt modal */
const receiptModal = document.getElementById("receipt-modal-bg");
const receiptContent = document.getElementById("receipt-content");
const printReceiptBtn = document.getElementById("print-receipt");
const closeReceiptBtn = document.getElementById("close-receipt");

/* popup & stats */
const successPopup = document.getElementById("success-popup");
const popupText = document.getElementById("popup-text");
const statBooksNum = document.getElementById("stat-books-number");
const statMembersNum = document.getElementById("stat-members-number");
const statLoansNum = document.getElementById("stat-loans-number");
/**********************
 Part 2 — UI helpers, popup, charts, stats
**********************/

/* show a short success popup at bottom center (uses your #success-popup) */
let popupTimer = null;
function showPopup(msg){
  if(!successPopup) return;
  popupText.textContent = msg || "Done";
  successPopup.classList.remove("hidden");
  if(popupTimer) clearTimeout(popupTimer);
  popupTimer = setTimeout(()=> successPopup.classList.add("hidden"), 2000);
}

/* safe init icons (lucide) */
function initIcons(){
  try{ if(window.lucide && typeof lucide.createIcons === "function") lucide.createIcons(); }catch(e){}
}

/* Charts: create and update (only if canvases exist). Uses Chart.js if available */
let _booksChart = null, _loansChart = null, _membersChart = null;
function createCharts(){
  try{
    const labels = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const bc = document.getElementById('booksChart');
    const lc = document.getElementById('loansChart');
    const mc = document.getElementById('membersChart');
    if(window.Chart && bc && ! _booksChart){
      _booksChart = new Chart(bc.getContext('2d'), { type:'line', data:{ labels, datasets:[{ label:'Books', data: new Array(12).fill(0), backgroundColor:'rgba(123,65,255,0.08)', borderColor:'#7b41ff', tension:0.3 }]}, options:{responsive:true, plugins:{legend:{display:false}}}});
    }
    if(window.Chart && lc && ! _loansChart){
      _loansChart = new Chart(lc.getContext('2d'), { type:'doughnut', data:{ labels:['Issued','Returned'], datasets:[{ data:[0,0], backgroundColor:['#ffb86b','#4ade80'] }]}, options:{responsive:true} });
    }
    if(window.Chart && mc && ! _membersChart){
      _membersChart = new Chart(mc.getContext('2d'), { type:'bar', data:{ labels, datasets:[{ label:'Members', data: new Array(12).fill(0), backgroundColor:'#a78bfa' }]}, options:{responsive:true, plugins:{legend:{display:false}}}});
    }
  }catch(e){ console.warn("charts init:", e); }
}

function updateChartsFromData(){
  try{
    if(!_booksChart && !_loansChart && !_membersChart) return;
    const booksPerMonth = new Array(12).fill(0);
    const membersPerMonth = new Array(12).fill(0);
    let issuedCount = 0, returnedCount = 0;
    books.forEach(b => { if(b.createdAt){ const d = new Date(b.createdAt); booksPerMonth[d.getMonth()]++; }});
    members.forEach(m => { if(m.createdAt){ const d = new Date(m.createdAt); membersPerMonth[d.getMonth()]++; }});
    loans.forEach(l => { if(l.status === "Issued") issuedCount++; else returnedCount++; });
    if(_booksChart){ _booksChart.data.datasets[0].data = booksPerMonth; _booksChart.update(); }
    if(_membersChart){ _membersChart.data.datasets[0].data = membersPerMonth; _membersChart.update(); }
    if(_loansChart){ _loansChart.data.datasets[0].data = [issuedCount, returnedCount]; _loansChart.update(); }
  }catch(e){ console.warn("charts update:", e); }
}

/* refresh simple stat numbers */
function refreshStats(){
  if(statBooksNum) statBooksNum.textContent = books.length;
  if(statMembersNum) statMembersNum.textContent = members.length;
  if(statLoansNum) statLoansNum.textContent = loans.filter(l=>l.status==='Issued').length;
  updateChartsFromData();
}
/**********************
 Part 3 — Navigation & Search
**********************/

/* default view mode */
window.viewMode = localStorage.getItem("lms_view_mode") || "table";

/* Navigation: when clicking sidebar buttons */
navButtons.forEach(btn => {
  safeAddEvent(btn, "click", () => {
    navButtons.forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    const page = btn.dataset.page;
    pageTitle.textContent = btn.textContent;
    // show/hide charts area based on dashboard
    if(page === "dashboard"){
      if(chartsArea) chartsArea.style.display = "grid";
      addBookBtn?.classList.add("hidden");
      addMemberBtn?.classList.add("hidden");
      addLoanBtn?.classList.add("hidden");
      content.innerHTML = `<div style="color:#7b6fb6;padding:18px"><h2>Welcome to Smart Library</h2><p>Use the left menu to manage Books, Members and Loans.</p></div>`;
      refreshStats();
    } else {
      if(chartsArea) chartsArea.style.display = "none";
      if(page === "books"){ addBookBtn?.classList.remove("hidden"); addMemberBtn?.classList.add("hidden"); addLoanBtn?.classList.add("hidden"); renderBooks(); }
      if(page === "members"){ addMemberBtn?.classList.remove("hidden"); addBookBtn?.classList.add("hidden"); addLoanBtn?.classList.add("hidden"); renderMembers(); }
      if(page === "loans"){ addLoanBtn?.classList.remove("hidden"); addBookBtn?.classList.add("hidden"); addMemberBtn?.classList.add("hidden"); renderLoans(); }
    }
    initIcons();
  });
});

/* search: live filter depending on current page */
safeAddEvent(searchInput, "input", () => {
  const q = (searchInput.value || "").toLowerCase();
  const current = pageTitle.textContent;
  if(current === "Books"){
    const filtered = books.filter(b => (b.title||"").toLowerCase().includes(q) || (b.author||"").toLowerCase().includes(q) || (b.isbn||"").toLowerCase().includes(q));
    renderBooksFiltered(filtered);
  } else if(current === "Members"){
    const filtered = members.filter(m => (m.name||"").toLowerCase().includes(q) || (m.email||"").toLowerCase().includes(q) || (m.idNumber||"").toLowerCase().includes(q));
    renderMembersFiltered(filtered);
  } else if(current === "Loans"){
    const filtered = loans.filter(l => {
      const mem = members.find(m => m.id === l.memberId) || {};
      const bk  = books.find(b => b.id === l.bookId) || {};
      return (mem.name||"").toLowerCase().includes(q) || (bk.title||"").toLowerCase().includes(q);
    });
    renderLoansFiltered(filtered);
  }
});
/**********************
 Part 4 — Render functions (books, members, loans)
**********************/

/* ---------- BOOKS ---------- */
function renderBooks(){
  window.viewMode = window.viewMode || localStorage.getItem("lms_view_mode") || "table";
  localStorage.setItem("lms_view_mode", window.viewMode);
  if(!books || books.length === 0){
    content.innerHTML = `<h2>Books</h2><p style="padding:10px">No books added yet.</p>`;
    initIcons(); return;
  }
  if(window.viewMode === "card"){
    renderBookCards(books);
  } else {
    renderBooksTable(books);
  }
  initIcons();
}
function renderBooksTable(list){
  let html = `<h2>Books</h2><table class="book-table"><tr><th>Title</th><th>Author</th><th>ISBN</th><th>Available</th><th>Action</th></tr>`;
  list.forEach(b => {
    html += `<tr>
      <td>${escapeHtml(b.title)}</td>
      <td>${escapeHtml(b.author||"")}</td>
      <td>${escapeHtml(b.isbn||"")}</td>
      <td>${b.available ? "Yes" : "No"}</td>
      <td>
        <button class="edit-book" data-id="${b.id}">Edit</button>
        <button class="delete-book" data-id="${b.id}">Delete</button>
        <button class="issue-book" data-id="${b.id}" ${b.available ? "" : "disabled"}>Issue</button>
      </td>
    </tr>`;
  });
  html += `</table>`;
  content.innerHTML = html;

  /* attach handlers */
  content.querySelectorAll(".delete-book").forEach(btn => safeAddEvent(btn, "click", () => {
    const id = btn.dataset.id;
    loans = loans.filter(l => l.bookId !== id); // remove related loans
    books = books.filter(b => b.id !== id);
    save(LS_BOOKS, books); save(LS_LOANS, loans);
    showPopup("Book deleted");
    renderBooks(); refreshStats();
  }));
  content.querySelectorAll(".edit-book").forEach(btn => safeAddEvent(btn, "click", () => {
    const id = btn.dataset.id;
    const bk = books.find(b => b.id === id);
    if(!bk) return;
    bookTitle.value = bk.title || "";
    bookAuthor.value = bk.author || "";
    bookIsbn.value = bk.isbn || "";
    if(bk.cover){ bookCoverPreview.src = bk.cover; bookCoverPreview.style.display = "block"; } else bookCoverPreview.style.display = "none";
    modalBG.classList.remove("hidden");
    modalBG.dataset.editing = id;
  }));
  content.querySelectorAll(".issue-book").forEach(btn => safeAddEvent(btn, "click", () => {
    const id = btn.dataset.id;
    populateLoanDropdowns();
    if(loanBook) loanBook.value = id;
    loanIssueDate.value = formatDateISO(new Date());
    loanDueDate.value = daysFromNow(14);
    loanModal.classList.remove("hidden");
  }));
}

function renderBookCards(list){
  let html = `<h2>Books</h2><div class="book-cards">`;
  list.forEach(b => {
    const cover = b.cover || '';
    html += `<div class="book-card" data-id="${b.id}">
      <div class="card-front">
        ${cover ? `<img src="${cover}" class="book-cover" />` : `<div class="book-empty-cover"></div>`}
        <h3>${escapeHtml(b.title)}</h3>
        <small>${escapeHtml(b.author||"")}</small>
        <div class="card-actions">
          <button class="edit-book" data-id="${b.id}">Edit</button>
          <button class="delete-book" data-id="${b.id}">Delete</button>
          <button class="issue-book" data-id="${b.id}" ${b.available ? "" : "disabled"}>Issue</button>
        </div>
      </div>
    </div>`;
  });
  html += `</div>`;
  content.innerHTML = html;

  // attach handlers (similar to table)
  content.querySelectorAll(".delete-book").forEach(btn => safeAddEvent(btn, "click", (ev) => {
    ev.stopPropagation();
    const id = btn.dataset.id;
    loans = loans.filter(l => l.bookId !== id);
    books = books.filter(b => b.id !== id);
    save(LS_BOOKS, books); save(LS_LOANS, loans);
    showPopup("Book deleted");
    renderBooks(); refreshStats();
  }));
  content.querySelectorAll(".edit-book").forEach(btn => safeAddEvent(btn, "click", (ev) => {
    ev.stopPropagation();
    const bk = books.find(b => b.id === btn.dataset.id);
    if(!bk) return;
    bookTitle.value = bk.title || "";
    bookAuthor.value = bk.author || "";
    bookIsbn.value = bk.isbn || "";
    if(bk.cover){ bookCoverPreview.src = bk.cover; bookCoverPreview.style.display = "block"; } else bookCoverPreview.style.display = "none";
    modalBG.classList.remove("hidden");
    modalBG.dataset.editing = bk.id;
  }));
  content.querySelectorAll(".issue-book").forEach(btn => safeAddEvent(btn, "click", (ev) => {
    ev.stopPropagation();
    populateLoanDropdowns();
    if(loanBook) loanBook.value = btn.dataset.id;
    loanIssueDate.value = formatDateISO(new Date());
    loanDueDate.value = daysFromNow(14);
    loanModal.classList.remove("hidden");
  }));
}

/* filtered renderers used by search */
function renderBooksFiltered(list){
  if(window.viewMode === "card") renderBookCards(list);
  else renderBooksTable(list);
}

/* ---------- MEMBERS ---------- */
function renderMembers(){
  if(!members || members.length === 0){
    content.innerHTML = `<h2>Members</h2><p style="padding:10px">No members added yet.</p>`;
    return;
  }
  let html = `<h2>Members</h2><table class="member-table"><tr><th>Name</th><th>Email</th><th>ID</th><th>Address</th><th>Action</th></tr>`;
  members.forEach((m, idx) => {
    html += `<tr>
      <td>${escapeHtml(m.name)}</td>
      <td>${escapeHtml(m.email||"")}</td>
      <td>${escapeHtml(m.idNumber||"")}</td>
      <td>${escapeHtml(m.address||"")}</td>
      <td><button class="delete-member" data-index="${idx}">Delete</button></td>
    </tr>`;
  });
  html += `</table>`;
  content.innerHTML = html;

  content.querySelectorAll(".delete-member").forEach(btn => safeAddEvent(btn, "click", () => {
    const idx = Number(btn.dataset.index);
    const member = members[idx];
    if(!member) return;
    loans = loans.filter(l => l.memberId !== member.id);
    members.splice(idx, 1);
    save(LS_MEMBERS, members); save(LS_LOANS, loans);
    showPopup("Member deleted");
    renderMembers(); refreshStats(); initIcons();
  }));
}

function renderMembersFiltered(list){
  if(!list || list.length === 0) { content.innerHTML = "<h2>Members</h2><p>No matching members.</p>"; return; }
  let html = `<h2>Members</h2><table class="member-table"><tr><th>Name</th><th>Email</th><th>ID</th><th>Address</th><th>Action</th></tr>`;
  list.forEach((m, idx) => {
    html += `<tr>
      <td>${escapeHtml(m.name)}</td><td>${escapeHtml(m.email||"")}</td><td>${escapeHtml(m.idNumber||"")}</td><td>${escapeHtml(m.address||"")}</td>
      <td><button class="delete-member" data-index="${idx}">Delete</button></td>
    </tr>`;
  });
  html += `</table>`; content.innerHTML = html;
  content.querySelectorAll(".delete-member").forEach(btn => safeAddEvent(btn, "click", () => {
    const index = Number(btn.dataset.index);
    // find the actual index in members array by name match to avoid confusion
    const name = btn.parentElement.parentElement.children[0].textContent;
    const idxGlobal = members.findIndex(m => m.name === name);
    if(idxGlobal >= 0){ loans = loans.filter(l => l.memberId !== members[idxGlobal].id); members.splice(idxGlobal, 1); save(LS_MEMBERS, members); save(LS_LOANS, loans); renderMembers(); refreshStats(); }
  }));
}

/* ---------- LOANS ---------- */
function renderLoans(){
  if(!loans || loans.length === 0){
    content.innerHTML = `<h2>Loans</h2><p style="padding:10px">No loans recorded yet.</p>`;
    return;
  }
  let html = `<h2>Loans</h2><table class="loan-table"><tr><th>Member</th><th>Book</th><th>Issue</th><th>Due</th><th>Status</th><th>Action</th></tr>`;
  loans.forEach((l, idx) => {
    const mem = members.find(m => m.id === l.memberId) || { name: "Unknown" };
    const bk  = books.find(b => b.id === l.bookId) || { title: "Unknown" };
    html += `<tr>
      <td>${escapeHtml(mem.name)}</td>
      <td>${escapeHtml(bk.title)}</td>
      <td>${escapeHtml(l.issueDate)}</td>
      <td>${escapeHtml(l.dueDate)}</td>
      <td>${escapeHtml(l.status)}</td>
      <td>
        ${l.status === "Issued" ? `<button class="return-loan" data-index="${idx}">Return</button>` : ""}
        <button class="delete-loan" data-index="${idx}">Delete</button>
      </td>
    </tr>`;
  });
  html += `</table>`; content.innerHTML = html;

  content.querySelectorAll(".return-loan").forEach(btn => safeAddEvent(btn, "click", () => {
    const idx = Number(btn.dataset.index);
    if(!loans[idx]) return;
    loans[idx].status = "Returned";
    loans[idx].returnDate = formatDateISO(new Date());
    const b = books.find(x => x.id === loans[idx].bookId);
    if(b) b.available = true;
    save(LS_LOANS, loans); save(LS_BOOKS, books);
    showPopup("Loan returned");
    renderLoans(); refreshStats();
  }));
  content.querySelectorAll(".delete-loan").forEach(btn => safeAddEvent(btn, "click", () => {
    const idx = Number(btn.dataset.index);
    const loan = loans[idx];
    if(!loan) return;
    if(loan.status === "Issued"){
      const b = books.find(x => x.id === loan.bookId);
      if(b) b.available = true;
    }
    loans.splice(idx, 1);
    save(LS_LOANS, loans); save(LS_BOOKS, books);
    showPopup("Loan deleted");
    renderLoans(); refreshStats();
  }));
}

/* filtered renders for search use simplified logic above */
function renderLoansFiltered(list){
  if(!list || list.length === 0){ content.innerHTML = `<h2>Loans</h2><p>No matching loans.</p>`; return; }
  let html = `<h2>Loans</h2><table class="loan-table"><tr><th>Member</th><th>Book</th><th>Issue</th><th>Due</th><th>Status</th><th>Action</th></tr>`;
  list.forEach((l, idx) => {
    const mem = members.find(m => m.id === l.memberId) || { name: "Unknown" };
    const bk  = books.find(b => b.id === l.bookId) || { title: "Unknown" };
    html += `<tr>
      <td>${escapeHtml(mem.name)}</td><td>${escapeHtml(bk.title)}</td><td>${escapeHtml(l.issueDate)}</td><td>${escapeHtml(l.dueDate)}</td><td>${escapeHtml(l.status)}</td>
      <td>${l.status === "Issued" ? `<button class="return-loan" data-index="${idx}">Return</button>` : ""} <button class="delete-loan" data-index="${idx}">Delete</button></td>
    </tr>`;
  });
  html += `</table>`;
  content.innerHTML = html;
  initIcons();
}
/**********************
 Part 5 — Modal logic & Save handlers
**********************/

/* ---------- Book modal open/close & cover preview ---------- */
safeAddEvent(addBookBtn, "click", () => {
  modalBG.classList.remove("hidden");
  modalBG.dataset.editing = ""; // clear editing flag
  bookTitle.value = ""; bookAuthor.value = ""; bookIsbn.value = "";
  bookCover.value = ""; bookCoverPreview.style.display = "none";
});
safeAddEvent(cancelBookBtn, "click", () => { modalBG.classList.add("hidden"); modalBG.dataset.editing = ""; });

safeAddEvent(bookCover, "change", (e) => {
  const f = e.target.files && e.target.files[0];
  if(!f) return;
  const r = new FileReader();
  r.onload = () => { bookCoverPreview.src = r.result; bookCoverPreview.style.display = "block"; };
  r.readAsDataURL(f);
});

/* ---------- Save book (add or edit) ---------- */
safeAddEvent(saveBookBtn, "click", () => {
  const title = (bookTitle.value || "").trim();
  const author = (bookAuthor.value || "").trim();
  const isbn = (bookIsbn.value || "").trim();
  if(!title){ alert("Book title is required"); return; }

  // cover from preview if present
  const coverData = (bookCoverPreview && bookCoverPreview.src && !bookCoverPreview.src.includes("undefined")) ? bookCoverPreview.src : null;

  const editingId = modalBG.dataset.editing;
  if(editingId){
    const bk = books.find(b => b.id === editingId);
    if(bk){ bk.title = title; bk.author = author; bk.isbn = isbn; if(coverData) bk.cover = coverData; bk.updatedAt = new Date().toISOString(); showPopup("Book updated"); }
  } else {
    const id = genId("book");
    books.push({ id, title, author, isbn, available: true, createdAt: new Date().toISOString(), cover: coverData || null });
    showPopup("Book added successfully");
  }
  save(LS_BOOKS, books);
  modalBG.classList.add("hidden");
  renderBooks(); refreshStats(); initIcons();
});

/* ---------- Member modal open/close & preview ---------- */
safeAddEvent(addMemberBtn, "click", () => {
  memberModal.classList.remove("hidden");
  memberName.value = ""; memberEmail.value = ""; memberIdnum.value = ""; memberAddress.value = "";
  memberPhoto.value = ""; memberPhotoPreview.style.display = "none";
});
safeAddEvent(cancelMemberBtn, "click", () => memberModal.classList.add("hidden"));

safeAddEvent(memberPhoto, "change", (e) => {
  const f = e.target.files && e.target.files[0];
  if(!f) return;
  const r = new FileReader();
  r.onload = () => { memberPhotoPreview.src = r.result; memberPhotoPreview.style.display = "block"; };
  r.readAsDataURL(f);
});

/* ---------- Save member ---------- */
safeAddEvent(saveMemberBtn, "click", () => {
  const name = (memberName.value || "").trim();
  const email = (memberEmail.value || "").trim();
  const idnum = (memberIdnum.value || "").trim();
  const address = (memberAddress.value || "").trim();
  if(!name){ alert("Member name is required"); return; }
  const photo = (memberPhotoPreview && memberPhotoPreview.src) ? memberPhotoPreview.src : null;
  const id = genId("member");
  members.push({ id, name, email, idNumber: idnum, address, photo, createdAt: new Date().toISOString() });
  save(LS_MEMBERS, members);
  memberModal.classList.add("hidden");
  showPopup("Member added successfully");
  if(pageTitle.textContent === "Members") renderMembers();
  refreshStats(); initIcons();
});

/* ---------- Loan modal open/close ---------- */
safeAddEvent(addLoanBtn, "click", () => {
  populateLoanDropdowns();
  loanIssueDate.value = formatDateISO(new Date());
  loanDueDate.value = daysFromNow(14);
  loanModal.classList.remove("hidden");
});
safeAddEvent(cancelLoanBtn, "click", () => loanModal.classList.add("hidden"));

/* populate dropdowns for loan modal */
function populateLoanDropdowns(){
  if(!loanMember || !loanBook) return;
  loanMember.innerHTML = `<option value="">Select Member</option>`;
  members.forEach(m => {
    const opt = document.createElement("option"); opt.value = m.id; opt.textContent = `${m.name}${m.idNumber ? ` (${m.idNumber})` : ""}`; loanMember.appendChild(opt);
  });
  loanBook.innerHTML = `<option value="">Select Book</option>`;
  books.forEach(b => {
    const opt = document.createElement("option"); opt.value = b.id; opt.textContent = `${b.title}${b.available ? "" : " (Not available)"}`; loanBook.appendChild(opt);
  });
}

/* ---------- Save loan (issue) ---------- */
safeAddEvent(saveLoanBtn, "click", () => {
  const memberIdVal = loanMember.value;
  const bookIdVal = loanBook.value;
  const issue = loanIssueDate.value || formatDateISO(new Date());
  const due = loanDueDate.value || daysFromNow(14);
  if(!memberIdVal){ alert("Select a member"); return; }
  if(!bookIdVal){ alert("Select a book"); return; }
  const id = genId("loan");
  loans.push({ id, memberId: memberIdVal, bookId: bookIdVal, issueDate: issue, dueDate: due, status: "Issued" });
  const b = books.find(x => x.id === bookIdVal); if(b) b.available = false;
  save(LS_LOANS, loans); save(LS_BOOKS, books);
  loanModal.classList.add("hidden");
  showPopup("Loan issued successfully");
  if(pageTitle.textContent === "Loans") renderLoans();
  refreshStats(); initIcons();
});

/* ---------- Receipt / Print (simple) ---------- */
safeAddEvent(printReceiptBtn, "click", () => {
  // print the receipt content if any
  if(!receiptContent) return;
  const w = window.open("", "_blank");
  w.document.write(`<pre>${receiptContent.innerHTML}</pre>`);
  w.print();
  w.close();
});
safeAddEvent(closeReceiptBtn, "click", () => receiptModal.classList.add("hidden"));
/**********************
 Part 6 — View toggle, FAB, darkmode, init
**********************/

/* Toggle view (table <-> card). The toggle button in your HTML: id="toggle-view" */
const toggleViewBtn = document.getElementById("toggle-view");
safeAddEvent(toggleViewBtn, "click", () => {
  window.viewMode = (window.viewMode === "card") ? "table" : "card";
  localStorage.setItem("lms_view_mode", window.viewMode);
  if(pageTitle.textContent === "Books") renderBooks();
});

/* Dark mode button */
const darkModeBtn = document.getElementById("dark-mode-btn");
safeAddEvent(darkModeBtn, "click", () => {
  document.body.classList.toggle("dark");
  localStorage.setItem("lms_dark_mode", document.body.classList.contains("dark") ? "1" : "0");
});
if(localStorage.getItem("lms_dark_mode") === "1") document.body.classList.add("dark");

/* FAB */
const fabMain = document.getElementById("fab-main");
const fabActions = document.getElementById("fab-actions");
safeAddEvent(fabMain, "click", () => fabActions && fabActions.classList.toggle("hidden"));
safeAddEvent(document.getElementById("fab-add-book"), "click", () => addBookBtn && addBookBtn.click());
safeAddEvent(document.getElementById("fab-add-member"), "click", () => addMemberBtn && addMemberBtn.click());
safeAddEvent(document.getElementById("fab-issue"), "click", () => addLoanBtn && addLoanBtn.click());

/* File input keyboard: prevent Enter from submitting forms unexpectedly in modals (optional) */
safeAddEvent(document, "keydown", (e) => {
  if(e.key === "Escape"){
    if(!modalBG.classList.contains("hidden")) modalBG.classList.add("hidden");
    if(!memberModal.classList.contains("hidden")) memberModal.classList.add("hidden");
    if(!loanModal.classList.contains("hidden")) loanModal.classList.add("hidden");
  }
});

/* Hide loading overlay if present, and initialize charts + icons + initial view */
function hideLoader(){
  const overlay = document.getElementById("loading-overlay");
  if(!overlay) return;
  overlay.classList.add("hide");
  setTimeout(()=> { try{ if(overlay.parentNode) overlay.parentNode.removeChild(overlay); }catch(e){} }, 350);
}

/* run initialization once DOM and scripts ready */
(function init(){
  hideLoader();
  initIcons();
  createCharts();
  refreshStats();
  // ensure initial nav state - click active nav button to render its page
  const active = document.querySelector(".nav-btn.active") || document.querySelector(".nav-btn");
  if(active) safeAddEvent(active, "click", () => {}), active.click();
})();
