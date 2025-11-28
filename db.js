// db.js
const mysql = require('mysql2/promise');

// TODO: 본인의 MySQL 설정으로 변경해주세요!
const pool = mysql.createPool({
    host: 'localhost',
    user: 'root', // 예시 사용자명
    password: 'rootroot', // 실제 비밀번호
    database: 'board_db', // 실제 데이터베이스 이름
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

module.exports = pool;