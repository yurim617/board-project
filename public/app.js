// public/app.js - 모든 기능 구현

document.addEventListener('DOMContentLoaded', () => {
    // URL 경로를 기반으로 현재 페이지를 파악합니다.
    const path = window.location.pathname;
    const postIdMatch = path.match(/\/posts\/(\d+)/);
    const params = new URLSearchParams(window.location.search);
    const editId = params.get('id');

    // 라우팅 로직
    if (path === '/') {
        loadIndexPage();
    } else if (path === '/write' || editId) {
        loadWritePage(editId); // id가 있으면 수정 모드로 진입
    } else if (postIdMatch) {
        const postId = postIdMatch[1];
        loadDetailPage(postId);
    }
});

// --- 1. 목록 화면 (검색 및 페이지네이션) ---
async function loadIndexPage() {
    const page = new URLSearchParams(window.location.search).get('page') || 1;
    const search = new URLSearchParams(window.location.search).get('search') || '';
    const API_URL = `/api/posts?page=${page}&limit=10&search=${search}`;
    const tableBody = document.getElementById('posts-table-body');
    const paginationControls = document.getElementById('pagination-controls');
    
    if (!tableBody) return;

    try {
        const response = await fetch(API_URL);
        // 서버 응답이 OK가 아니면 에러 처리 (DB 연결 실패 등)
        if (!response.ok) {
            const errorText = await response.json().then(data => data.message).catch(() => '서버 접속 불가');
            tableBody.innerHTML = `<tr><td colspan="5">데이터 로드 오류: ${errorText}</td></tr>`;
            console.error('API 응답 오류:', errorText);
            return;
        }
        
        const data = await response.json();
        
        tableBody.innerHTML = '';
        if (data.posts.length === 0) {
            tableBody.innerHTML = `<tr><td colspan="5">${search ? '검색 결과가 없습니다.' : '등록된 게시물이 없습니다.'}</td></tr>`;
            // 빈 목록일 때 페이지네이션 초기화
            renderPagination(0, 1, search);
            return;
        }

        data.posts.forEach(post => {
            const row = tableBody.insertRow();
            row.insertCell().textContent = post.id;
            
            const titleCell = row.insertCell();
            const link = document.createElement('a');
            link.href = `/posts/${post.id}`; // 상세 페이지 링크
            link.textContent = post.title;
            titleCell.appendChild(link);
            
            row.insertCell().textContent = post.writer;
            row.insertCell().textContent = post.views;
            row.insertCell().textContent = new Date(post.created_at).toLocaleDateString('ko-KR');
        });
        
        // 페이지 네비게이션 생성
        renderPagination(data.totalPages, parseInt(page), search);

    } catch (error) {
        console.error('목록 로드 오류 (Fetch 실패):', error);
        tableBody.innerHTML = `<tr><td colspan="5">목록 로드 오류. DB 연결 및 서버 상태를 확인하세요.</td></tr>`;
    }
    
    // 검색 폼 이벤트 연결
    const searchForm = document.getElementById('search-form');
    if (searchForm) {
        searchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const keyword = document.getElementById('search-input').value;
            window.location.href = `/?search=${keyword}`;
        });
    }
}

// 페이지 네비게이션 HTML 생성 함수
function renderPagination(totalPages, currentPage, search) {
    const controls = document.getElementById('pagination-controls');
    if (!controls) return;
    controls.innerHTML = '';

    for (let i = 1; i <= totalPages; i++) {
        const pageLink = document.createElement('a');
        pageLink.href = `/?page=${i}${search ? '&search=' + search : ''}`;
        pageLink.textContent = i;
        pageLink.style.margin = '0 5px';
        
        if (i === currentPage) {
            pageLink.style.fontWeight = 'bold';
            pageLink.style.color = 'red';
        }
        controls.appendChild(pageLink);
    }
}

// --- 2. 상세 보기 및 삭제 ---
async function loadDetailPage(postId) {
    const API_URL = `/api/posts/${postId}`;
    
    try {
        const response = await fetch(API_URL);
        if (!response.ok) {
            document.body.innerHTML = '<h1>404 게시물을 찾을 수 없습니다.</h1><p><a href="/">목록으로</a></p>';
            return;
        }
        const post = await response.json();

        // detail.html의 요소에 데이터 채우기
        document.getElementById('detail-title').textContent = post.title;
        document.getElementById('post-title').textContent = post.title;
        document.getElementById('post-content').textContent = post.content;
        document.getElementById('post-writer').textContent = post.writer;
        document.getElementById('post-views').textContent = post.views;
        
        // --- 버튼 기능 연결 ---
        const editButton = document.getElementById('edit-button');
        const deleteButton = document.getElementById('delete-button');
        const listButton = document.getElementById('list-button'); // 🚨 목록 이동 버튼 추가 확인

        // 수정 버튼 이벤트 연결
        if (editButton) {
             editButton.addEventListener('click', () => {
                window.location.href = `/write?id=${postId}`; // 수정 모드로 이동
            });
        }
       
        // 삭제 버튼 이벤트: 삭제 후 목록으로 이동
        if (deleteButton) {
            deleteButton.addEventListener('click', async () => {
                // 경고창 대신 커스텀 모달을 사용해야 하지만, 일단 confirm()으로 빠르게 기능 구현
                if (confirm(`게시물 #${postId}를 정말로 삭제하시겠습니까?`)) { 
                    const deleteResponse = await fetch(API_URL, { method: 'DELETE' });
                    if (deleteResponse.ok) {
                        // alert('삭제되었습니다. 목록으로 돌아갑니다.'); // alert 대신 커스텀 메시지 사용 권장
                        window.location.href = '/'; // ✅ 삭제 후 목록 페이지로 이동
                    } else {
                        const errorText = await deleteResponse.json().then(data => data.message).catch(() => '서버 오류');
                        alert(`삭제 실패! (${errorText})`);
                        console.error('삭제 API 응답 오류:', errorText);
                    }
                }
            });
        }
        
        // 목록 이동 버튼 이벤트 연결
        if (listButton) {
             listButton.addEventListener('click', () => {
                window.location.href = '/'; // 목록 페이지로 이동
            });
        }
        // --- 버튼 기능 연결 끝 ---

    } catch (error) {
        console.error('상세 정보 로드 오류:', error);
    }
}

// --- 3. 글 작성 및 수정 ---
async function loadWritePage(postId) {
    const isEditMode = !!postId;
    const formHeading = document.getElementById('write-form-heading');
    const submitButton = document.getElementById('submit-button');
    const writerInput = document.getElementById('writer');
    const postForm = document.getElementById('post-form');
    const cancelButton = document.getElementById('cancel-button'); // 🚨 취소 버튼 요소

    if (!formHeading || !submitButton || !writerInput || !postForm) return;


    // 수정 모드일 때 폼 내용 미리 채우기
    if (isEditMode) {
        formHeading.textContent = '게시물 수정';
        document.getElementById('write-page-title').textContent = '게시물 수정';
        submitButton.textContent = '수정 완료';
        
        try {
            const response = await fetch(`/api/posts/${postId}`); 
            const post = await response.json();
            
            document.getElementById('title').value = post.title;
            document.getElementById('content').value = post.content;
            writerInput.value = post.writer;
            writerInput.disabled = true; // 수정 시 작성자 변경 불가
        } catch (error) {
            alert('수정할 게시물 정보를 불러올 수 없습니다.');
            console.error(error);
            return;
        }
    } else {
         document.getElementById('write-page-title').textContent = '새 글 작성';
         writerInput.disabled = false;
    }

    // 💡 취소 버튼 이벤트 리스너: 모드에 따라 이동 경로 결정
    if (cancelButton) {
        cancelButton.addEventListener('click', () => {
            if (isEditMode) {
                // 수정 취소 시: 상세 보기 페이지로 이동
                window.location.href = `/posts/${postId}`;
            } else {
                // 작성 취소 시: 목록 페이지로 이동
                window.location.href = '/';
            }
        });
    }


    // 💡 폼 제출(등록/수정) 이벤트 리스너
    postForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const title = document.getElementById('title').value.trim();
        const content = document.getElementById('content').value.trim();
        const writer = writerInput.value.trim(); 

        // ✅ 클라이언트 측 필수 입력값 검증
        if (!title || !content || !writer) {
            alert('제목, 내용, 작성자는 필수로 입력해야 합니다.');
            return;
        }

        const method = isEditMode ? 'PUT' : 'POST';
        const url = isEditMode ? `/api/posts/${postId}` : '/api/posts';

        try {
            const response = await fetch(url, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title, content, writer }) 
            });

            if (response.ok) {
                const result = await response.json();
                // alert(isEditMode ? '수정이 완료되었습니다.' : '글이 성공적으로 등록되었습니다.');
                
                if (isEditMode) {
                    // ✅ 수정 후 해당 게시물 상세 페이지로 이동
                    window.location.href = `/posts/${postId}`; 
                } else {
                    // ✅ 새 글 작성 후 목록 페이지로 이동
                    window.location.href = '/'; 
                }
            } else {
                const errorText = await response.json().then(data => data.message).catch(() => '알 수 없는 서버 오류');
                alert(isEditMode ? `수정 실패! (${errorText})` : `등록 실패! (${errorText})`);
                console.error('API 응답 오류:', errorText);
            }
        } catch (error) {
            // 네트워크 오류 또는 서버 응답이 전혀 없을 때
             alert(`API 요청 실패! 서버가 실행 중인지, DB 연결은 정상인지 확인하세요. (오류: ${error.message})`);
             console.error('API 요청 실패:', error);
        }
    });
}