// server.js
const express = require('express');
const bodyParser = require('body-parser');
const methodOverride = require('method-override');
const path = require('path');
const db = require('./db'); // db.js에서 MySQL pool 불러오기

const app = express();
const PORT = 3000;

// EJS 템플릿 엔진 설정
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// 미들웨어 설정
app.use(express.static(path.join(__dirname, 'public'))); // public 폴더 정적 파일 서비스
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
// POST 요청을 PUT, DELETE로 오버라이드하기 위해 _method 쿼리 사용
app.use(methodOverride('_method')); 

// --- 1, 2, 5. 목록 표시, 페이지 네비게이션, 제목 검색 기능 ---
app.get('/', async (req, res) => {
    const page = parseInt(req.query.page) || 1; // 현재 페이지 (기본값 1)
    const limit = 10; // 페이지당 게시물 수
    const offset = (page - 1) * limit; 
    const search = req.query.search || ''; // 검색어
    
    try {
        let countSql = 'SELECT COUNT(*) AS total FROM posts';
        let listSql = 'SELECT id, title, author, views, DATE_FORMAT(created_at, "%Y-%m-%d") AS created_at FROM posts';
        let params = [];
        
        // 검색어 처리
        if (search) {
            countSql += ' WHERE title LIKE ?';
            listSql += ' WHERE title LIKE ?';
            params.push(`%${search}%`);
        }
        
        listSql += ' ORDER BY id DESC LIMIT ? OFFSET ?';
        
        // 전체 게시물 수
        const [countRows] = await db.query(countSql, search ? [`%${search}%`] : []);
        const totalPosts = countRows[0].total;
        const totalPages = Math.ceil(totalPosts / limit);

        // 목록 데이터
        const [posts] = await db.query(listSql, [...params, limit, offset]);

        // index.ejs 렌더링 (목록 표시, 페이지 네비게이션)
        res.render('index', { 
            posts, 
            currentPage: page, 
            totalPages, 
            search // 검색어 유지
        });

    } catch (error) {
        console.error('Error fetching posts:', error);
        res.status(500).send('게시물 목록을 불러오는 중 오류가 발생했습니다.');
    }
});

// --- 3. 목록 클릭 시 본문 표시 & 4. 게시물 조회시 조회수 증가 ---
app.get('/post/:id', async (req, res) => {
    const postId = req.params.id;

    try {
        // 트랜잭션 시작 (조회와 조회수 증가를 안전하게 처리)
        await db.query('START TRANSACTION');

        // 게시물 조회
        const [postRows] = await db.query('SELECT * FROM posts WHERE id = ?', [postId]);
        if (postRows.length === 0) {
            await db.query('ROLLBACK');
            return res.status(404).send('존재하지 않는 게시물입니다.');
        }
        const post = postRows[0];
        
        // 조회수 증가
        await db.query('UPDATE posts SET views = views + 1 WHERE id = ?', [postId]);
        
        await db.query('COMMIT');
        
        // detail.ejs (또는 detail.html을 EJS로 변환) 렌더링
        res.render('detail', { post });

    } catch (error) {
        await db.query('ROLLBACK');
        console.error('Error fetching post detail or updating views:', error);
        res.status(500).send('게시물 상세 정보를 불러오는 중 오류가 발생했습니다.');
    }
});

// --- 4. 게시물 추가 (폼 표시) ---
app.get('/write', (req, res) => {
    // write.ejs (또는 write.html을 EJS로 변환) 렌더링
    res.render('write', { post: null, action: '/post' });
});

// --- 4. 게시물 추가 (데이터 처리) ---
app.post('/post', async (req, res) => {
    const { title, content, author } = req.body;
    
    try {
        const sql = 'INSERT INTO posts (title, content, author) VALUES (?, ?, ?)';
        await db.query(sql, [title, content, author || '익명']);
        
        // 추가 후 메인화면으로 이동
        res.redirect('/'); 
    } catch (error) {
        console.error('Error creating post:', error);
        res.status(500).send('게시물 추가 중 오류가 발생했습니다.');
    }
});

// --- 4. 게시물 수정 (폼 표시) ---
app.get('/post/:id/edit', async (req, res) => {
    const postId = req.params.id;
    try {
        const [postRows] = await db.query('SELECT * FROM posts WHERE id = ?', [postId]);
        if (postRows.length === 0) {
            return res.status(404).send('존재하지 않는 게시물입니다.');
        }
        // write.ejs를 수정 폼으로 재사용
        res.render('write', { post: postRows[0], action: `/post/${postId}?_method=PUT` });
    } catch (error) {
        console.error('Error fetching post for edit:', error);
        res.status(500).send('수정 페이지를 불러오는 중 오류가 발생했습니다.');
    }
});

// --- 4. 게시물 수정 (데이터 처리) ---
app.put('/post/:id', async (req, res) => {
    const postId = req.params.id;
    const { title, content, author } = req.body; // author는 수정 불가 가정
    
    try {
        const sql = 'UPDATE posts SET title = ?, content = ? WHERE id = ?';
        const [result] = await db.query(sql, [title, content, postId]);

        if (result.affectedRows === 0) {
            return res.status(404).send('수정할 게시물이 없습니다.');
        }
        
        // 수정 후 메인화면으로 이동
        res.redirect('/'); 
    } catch (error) {
        console.error('Error updating post:', error);
        res.status(500).send('게시물 수정 중 오류가 발생했습니다.');
    }
});

// --- 4. 게시물 삭제 (데이터 처리) ---
app.delete('/post/:id', async (req, res) => {
    const postId = req.params.id;
    
    try {
        const sql = 'DELETE FROM posts WHERE id = ?';
        const [result] = await db.query(sql, [postId]);
        
        if (result.affectedRows === 0) {
            return res.status(404).send('삭제할 게시물이 없습니다.');
        }
        
        // 삭제 후 메인화면으로 이동
        res.redirect('/'); 
    } catch (error) {
        console.error('Error deleting post:', error);
        res.status(500).send('게시물 삭제 중 오류가 발생했습니다.');
    }
});


// 서버 리스닝
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});