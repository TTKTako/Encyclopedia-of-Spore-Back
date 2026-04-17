require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const swaggerUi = require('swagger-ui-express');
const YAML      = require('js-yaml');
const fs        = require('fs');
const path      = require('path');
const sporeRoutes = require('./routes/spores');

const swaggerDocument = YAML.load(
    fs.readFileSync(path.join(__dirname, 'docs', 'openapi.yaml'), 'utf8')
);

const app = express();
const PORT = process.env.PORT || 3001;

const allowedOrigins = process.env.CORS_ALLOWED_ORIGINS
    ? process.env.CORS_ALLOWED_ORIGINS.split(',').map(o => o.trim())
    : [];

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (e.g. curl, Postman, server-to-server)
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) return callback(null, true);
        callback(new Error(`CORS: origin "${origin}" not allowed`));
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true
}));
app.use(express.json());

// Swagger UI — serves interactive API docs at /
app.use('/', swaggerUi.serve, swaggerUi.setup(swaggerDocument, {
    customSiteTitle: "Spore Encyclopedia API Docs"
}));

// Serve raw OpenAPI spec
app.get('/api/docs/openapi.yaml', (req, res) => {
    res.setHeader('Content-Type', 'application/yaml');
    res.sendFile(path.join(__dirname, 'docs', 'openapi.yaml'));
});

// Mount spore routes
app.use('/api/spores', sporeRoutes);

app.listen(PORT, () => {
    console.log(`Spore Encyclopedia API running on http://localhost:${PORT}`);
});

module.exports = app;
