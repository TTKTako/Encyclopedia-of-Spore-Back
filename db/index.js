require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
    host:     process.env.DB_HOST     || 'localhost',
    port:     process.env.DB_PORT     || 5432,
    database: process.env.DB_NAME     || 'spore_encyclopedia',
    user:     process.env.DB_USER     || 'postgres',
    password: process.env.DB_PASSWORD || '',
});

pool.on('error', (err) => {
    console.error('Unexpected error on idle DB client:', err);
});

const query = (text, params) => pool.query(text, params);

module.exports = { query, pool };
