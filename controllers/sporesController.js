const db = require('../db');

// ---------------------------------------------------------------------------
// 1. findSpore — GET /api/spores/:scientificName
//    Returns: scientificName, commonName, taxonomy, sporeType, safetyLevel
// ---------------------------------------------------------------------------
async function findSpore(req, res) {
    const { scientificName } = req.params;

    if (!scientificName || typeof scientificName !== 'string') {
        return res.status(400).json({ error: 'Invalid input.' });
    }

    try {
        const result = await db.query(
            `SELECT scientific_name, common_name, taxonomy, spore_type, safety_level
             FROM spores
             WHERE LOWER(scientific_name) = LOWER($1)`,
            [scientificName]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Spore not found in database.' });
        }

        const row = result.rows[0];
        return res.json({
            scientificName: row.scientific_name,
            commonName:     row.common_name,
            taxonomy:       row.taxonomy,
            sporeType:      row.spore_type,
            safetyLevel:    row.safety_level
        });
    } catch (err) {
        console.error('findSpore error:', err);
        return res.status(500).json({ error: 'Internal server error.' });
    }
}

// ---------------------------------------------------------------------------
// 2. addSpore — POST /api/spores
//    Body: { scientificName, commonName, taxonomy, sporeType, safetyLevel }
// ---------------------------------------------------------------------------
async function addSpore(req, res) {
    const { scientificName, commonName, taxonomy, sporeType, safetyLevel } = req.body;

    if (!scientificName || !commonName || !safetyLevel) {
        return res.status(400).json({ error: 'Missing required fields: scientificName, commonName, safetyLevel.' });
    }

    const validSafetyLevels = ['Edible', 'Inedible', 'Toxic', 'Lethal'];
    if (!validSafetyLevels.includes(safetyLevel)) {
        return res.status(400).json({ error: `safetyLevel must be one of: ${validSafetyLevels.join(', ')}.` });
    }

    const client = await db.pool.connect();
    try {
        await client.query('BEGIN');

        const sporeRes = await client.query(
            `INSERT INTO spores (scientific_name, common_name, taxonomy, spore_type, safety_level)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id`,
            [scientificName, commonName, taxonomy || null, sporeType || null, safetyLevel]
        );

        const sporeId = sporeRes.rows[0].id;

        await client.query(
            `INSERT INTO spore_details (spore_id) VALUES ($1)`,
            [sporeId]
        );

        await client.query('COMMIT');
        return res.status(201).json({ message: 'Success: Entry added completely.' });
    } catch (err) {
        await client.query('ROLLBACK');
        if (err.code === '23505') {
            return res.status(409).json({ error: 'Spore already exists.' });
        }
        console.error('addSpore error:', err);
        return res.status(500).json({ error: 'Internal server error.' });
    } finally {
        client.release();
    }
}

// ---------------------------------------------------------------------------
// 3. removeSpore — DELETE /api/spores/:scientificName
// ---------------------------------------------------------------------------
async function removeSpore(req, res) {
    const { scientificName } = req.params;

    try {
        const result = await db.query(
            `DELETE FROM spores WHERE LOWER(scientific_name) = LOWER($1)`,
            [scientificName]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Spore not found, could not remove.' });
        }

        return res.json({ message: 'Success: Entry removed completely.' });
    } catch (err) {
        console.error('removeSpore error:', err);
        return res.status(500).json({ error: 'Internal server error.' });
    }
}

// ---------------------------------------------------------------------------
// 4. calculateSpread — POST /api/spores/calculate/spread
//    Body: { timeInterval, baseGrowthRate, carryingCapacity, envMultiplier, initialPopulation }
//    Uses logistic growth: P(t) = (K * P0 * e^(rt)) / (K + P0 * (e^(rt) - 1))
// ---------------------------------------------------------------------------
function calculateSpread(req, res) {
    const { timeInterval, baseGrowthRate, carryingCapacity, envMultiplier, initialPopulation } = req.body;

    if (
        timeInterval === undefined || baseGrowthRate === undefined ||
        carryingCapacity === undefined || envMultiplier === undefined ||
        initialPopulation === undefined
    ) {
        return res.status(400).json({ error: 'Missing required fields: timeInterval, baseGrowthRate, carryingCapacity, envMultiplier, initialPopulation.' });
    }

    if (timeInterval < 0 || initialPopulation < 0 || carryingCapacity <= 0) {
        return res.status(400).json({ error: 'Invalid input: timeInterval and initialPopulation must be >= 0; carryingCapacity must be > 0.' });
    }

    const r = baseGrowthRate * envMultiplier;
    const t = timeInterval;
    const K = carryingCapacity;
    const P0 = initialPopulation;
    const ert = Math.pow(Math.E, r * t);

    const numerator   = K * P0 * ert;
    const denominator = K + P0 * (ert - 1);

    if (denominator === 0) {
        return res.json({ finalPopulation: 0 });
    }

    const finalPopulation = Math.floor(numerator / denominator);
    return res.json({ finalPopulation });
}

// ---------------------------------------------------------------------------
// 5. getSporeDetails — GET /api/spores/:scientificName/details
//    Returns: dispersalMethod, germinationRequirements, growthRate
// ---------------------------------------------------------------------------
async function getSporeDetails(req, res) {
    const { scientificName } = req.params;

    try {
        const result = await db.query(
            `SELECT sd.dispersal_method, sd.germination_requirements, sd.growth_rate
             FROM spores s
             JOIN spore_details sd ON sd.spore_id = s.id
             WHERE LOWER(s.scientific_name) = LOWER($1)`,
            [scientificName]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Details not found for this species.' });
        }

        const row = result.rows[0];
        return res.json({
            dispersalMethod:         row.dispersal_method,
            germinationRequirements: row.germination_requirements,
            growthRate:              parseFloat(row.growth_rate)
        });
    } catch (err) {
        console.error('getSporeDetails error:', err);
        return res.status(500).json({ error: 'Internal server error.' });
    }
}

// ---------------------------------------------------------------------------
// 6. getAllSpores — GET /api/spores
//    Returns all spore entries (paginated: ?page=1&limit=20)
// ---------------------------------------------------------------------------
async function getAllSpores(req, res) {
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const offset = (page - 1) * limit;

    try {
        const countRes = await db.query('SELECT COUNT(*) FROM spores');
        const total    = parseInt(countRes.rows[0].count);

        const result = await db.query(
            `SELECT scientific_name, common_name, taxonomy, spore_type, safety_level
             FROM spores
             ORDER BY scientific_name
             LIMIT $1 OFFSET $2`,
            [limit, offset]
        );

        return res.json({
            total,
            page,
            limit,
            spores: result.rows.map(row => ({
                scientificName: row.scientific_name,
                commonName:     row.common_name,
                taxonomy:       row.taxonomy,
                sporeType:      row.spore_type,
                safetyLevel:    row.safety_level
            }))
        });
    } catch (err) {
        console.error('getAllSpores error:', err);
        return res.status(500).json({ error: 'Internal server error.' });
    }
}

// ---------------------------------------------------------------------------
// 7. searchSpores — GET /api/spores/search?q=<query>
//    Searches by scientific name or common name (case-insensitive)
// ---------------------------------------------------------------------------
async function searchSpores(req, res) {
    const q = req.query.q;

    if (!q || q.trim() === '') {
        return res.status(400).json({ error: 'Query parameter "q" is required.' });
    }

    try {
        const result = await db.query(
            `SELECT scientific_name, common_name, taxonomy, spore_type, safety_level
             FROM spores
             WHERE scientific_name ILIKE $1 OR common_name ILIKE $1
             ORDER BY scientific_name`,
            [`%${q}%`]
        );

        return res.json({
            results: result.rows.map(row => ({
                scientificName: row.scientific_name,
                commonName:     row.common_name,
                taxonomy:       row.taxonomy,
                sporeType:      row.spore_type,
                safetyLevel:    row.safety_level
            }))
        });
    } catch (err) {
        console.error('searchSpores error:', err);
        return res.status(500).json({ error: 'Internal server error.' });
    }
}

// ---------------------------------------------------------------------------
// 8. getSporesBySafety — GET /api/spores/filter/safety/:safetyLevel
//    Returns all spores matching a given safety level
// ---------------------------------------------------------------------------
async function getSporesBySafety(req, res) {
    const { safetyLevel } = req.params;

    const validSafetyLevels = ['Edible', 'Inedible', 'Toxic', 'Lethal'];
    if (!validSafetyLevels.includes(safetyLevel)) {
        return res.status(400).json({ error: `safetyLevel must be one of: ${validSafetyLevels.join(', ')}.` });
    }

    try {
        const result = await db.query(
            `SELECT scientific_name, common_name, taxonomy, spore_type, safety_level
             FROM spores
             WHERE safety_level = $1
             ORDER BY scientific_name`,
            [safetyLevel]
        );

        return res.json({
            safetyLevel,
            count: result.rows.length,
            spores: result.rows.map(row => ({
                scientificName: row.scientific_name,
                commonName:     row.common_name,
                taxonomy:       row.taxonomy,
                sporeType:      row.spore_type,
                safetyLevel:    row.safety_level
            }))
        });
    } catch (err) {
        console.error('getSporesBySafety error:', err);
        return res.status(500).json({ error: 'Internal server error.' });
    }
}

// ---------------------------------------------------------------------------
// 9. updateSpore — PUT /api/spores/:scientificName
//    Updates spore fields and/or its details
// ---------------------------------------------------------------------------
async function updateSpore(req, res) {
    const { scientificName } = req.params;
    const { commonName, taxonomy, sporeType, safetyLevel, dispersalMethod, germinationRequirements, growthRate } = req.body;

    const validSafetyLevels = ['Edible', 'Inedible', 'Toxic', 'Lethal'];
    if (safetyLevel && !validSafetyLevels.includes(safetyLevel)) {
        return res.status(400).json({ error: `safetyLevel must be one of: ${validSafetyLevels.join(', ')}.` });
    }

    const client = await db.pool.connect();
    try {
        await client.query('BEGIN');

        // Update main spore record if relevant fields provided
        if (commonName || taxonomy || sporeType || safetyLevel) {
            const sporeResult = await client.query(
                `UPDATE spores
                 SET common_name  = COALESCE($1, common_name),
                     taxonomy     = COALESCE($2, taxonomy),
                     spore_type   = COALESCE($3, spore_type),
                     safety_level = COALESCE($4, safety_level)
                 WHERE LOWER(scientific_name) = LOWER($5)
                 RETURNING id`,
                [commonName, taxonomy, sporeType, safetyLevel, scientificName]
            );

            if (sporeResult.rowCount === 0) {
                await client.query('ROLLBACK');
                return res.status(404).json({ error: 'Spore not found.' });
            }
        }

        // Update detail record if relevant fields provided
        if (dispersalMethod || germinationRequirements || growthRate !== undefined) {
            await client.query(
                `UPDATE spore_details
                 SET dispersal_method         = COALESCE($1, dispersal_method),
                     germination_requirements = COALESCE($2, germination_requirements),
                     growth_rate              = COALESCE($3, growth_rate)
                 FROM spores
                 WHERE spore_details.spore_id = spores.id
                   AND LOWER(spores.scientific_name) = LOWER($4)`,
                [dispersalMethod, germinationRequirements, growthRate, scientificName]
            );
        }

        await client.query('COMMIT');
        return res.json({ message: 'Success: Entry updated.' });
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('updateSpore error:', err);
        return res.status(500).json({ error: 'Internal server error.' });
    } finally {
        client.release();
    }
}

module.exports = {
    findSpore,
    addSpore,
    removeSpore,
    calculateSpread,
    getSporeDetails,
    getAllSpores,
    searchSpores,
    getSporesBySafety,
    updateSpore
};
