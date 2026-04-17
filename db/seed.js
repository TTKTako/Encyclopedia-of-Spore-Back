/**
 * seed.js — Creates tables and populates the database with mock mushroom data.
 * Run with: npm run seed
 */

require('dotenv').config();
const { pool } = require('./index');

const CREATE_SPORES_TABLE = `
CREATE TABLE IF NOT EXISTS spores (
    id              SERIAL PRIMARY KEY,
    scientific_name VARCHAR(255) UNIQUE NOT NULL,
    common_name     VARCHAR(255) NOT NULL,
    taxonomy        VARCHAR(255),
    spore_type      VARCHAR(100),
    safety_level    VARCHAR(50) NOT NULL CHECK (safety_level IN ('Edible', 'Inedible', 'Toxic', 'Lethal'))
);`;

const CREATE_SPORE_DETAILS_TABLE = `
CREATE TABLE IF NOT EXISTS spore_details (
    id                       SERIAL PRIMARY KEY,
    spore_id                 INTEGER REFERENCES spores(id) ON DELETE CASCADE UNIQUE,
    dispersal_method         VARCHAR(255) DEFAULT 'Unknown',
    germination_requirements TEXT         DEFAULT 'Unknown',
    growth_rate              DECIMAL(10, 4) DEFAULT 0.0
);`;

// -- Mock Data -----------------------------------------------------------------
const mockSpores = [
    {
        scientificName: 'Amanita phalloides',
        commonName:     'Death Cap',
        taxonomy:       'Amanitaceae',
        sporeType:      'Basidiospore',
        safetyLevel:    'Lethal',
        details: {
            dispersalMethod:         'Wind',
            germinationRequirements: 'Moist soil, 15–25°C, symbiotic with oak/beech roots',
            growthRate:              0.45
        }
    },
    {
        scientificName: 'Agaricus bisporus',
        commonName:     'Button Mushroom',
        taxonomy:       'Agaricaceae',
        sporeType:      'Basidiospore',
        safetyLevel:    'Edible',
        details: {
            dispersalMethod:         'Wind',
            germinationRequirements: 'Compost-rich substrate, 18–22°C, high humidity',
            growthRate:              1.20
        }
    },
    {
        scientificName: 'Cantharellus cibarius',
        commonName:     'Chanterelle',
        taxonomy:       'Cantharellaceae',
        sporeType:      'Basidiospore',
        safetyLevel:    'Edible',
        details: {
            dispersalMethod:         'Wind and animal',
            germinationRequirements: 'Well-drained acidic forest soil, 10–20°C, near conifers',
            growthRate:              0.85
        }
    },
    {
        scientificName: 'Boletus edulis',
        commonName:     'Porcini',
        taxonomy:       'Boletaceae',
        sporeType:      'Basidiospore',
        safetyLevel:    'Edible',
        details: {
            dispersalMethod:         'Wind',
            germinationRequirements: 'Mycorrhizal with spruce/oak, 16–22°C, loamy forest soil',
            growthRate:              0.95
        }
    },
    {
        scientificName: 'Amanita muscaria',
        commonName:     'Fly Agaric',
        taxonomy:       'Amanitaceae',
        sporeType:      'Basidiospore',
        safetyLevel:    'Toxic',
        details: {
            dispersalMethod:         'Wind',
            germinationRequirements: 'Sandy or loamy soil, birch/pine forest, 10–18°C',
            growthRate:              0.60
        }
    },
    {
        scientificName: 'Pleurotus ostreatus',
        commonName:     'Oyster Mushroom',
        taxonomy:       'Pleurotaceae',
        sporeType:      'Basidiospore',
        safetyLevel:    'Edible',
        details: {
            dispersalMethod:         'Wind',
            germinationRequirements: 'Decaying hardwood (oak, beech), 15–21°C, high humidity',
            growthRate:              1.50
        }
    },
    {
        scientificName: 'Morchella esculenta',
        commonName:     'Common Morel',
        taxonomy:       'Morchellaceae',
        sporeType:      'Ascospore',
        safetyLevel:    'Edible',
        details: {
            dispersalMethod:         'Wind',
            germinationRequirements: 'Disturbed or sandy soil, 10–15°C, near ash/elm trees',
            growthRate:              0.70
        }
    },
    {
        scientificName: 'Galerina marginata',
        commonName:     'Funeral Bell',
        taxonomy:       'Hymenogastraceae',
        sporeType:      'Basidiospore',
        safetyLevel:    'Lethal',
        details: {
            dispersalMethod:         'Wind',
            germinationRequirements: 'Decaying conifer wood, 10–20°C, cool damp climate',
            growthRate:              0.55
        }
    },
    {
        scientificName: 'Psilocybe cubensis',
        commonName:     'Golden Teacher',
        taxonomy:       'Hymenogastraceae',
        sporeType:      'Basidiospore',
        safetyLevel:    'Inedible',
        details: {
            dispersalMethod:         'Wind and animal',
            germinationRequirements: 'Manure-based substrate, tropical climate, 24–28°C',
            growthRate:              1.10
        }
    },
    {
        scientificName: 'Clitocybe dealbata',
        commonName:     'Ivory Funnel',
        taxonomy:       'Tricholomataceae',
        sporeType:      'Basidiospore',
        safetyLevel:    'Toxic',
        details: {
            dispersalMethod:         'Wind',
            germinationRequirements: 'Grasslands and lawns, 8–18°C, loamy soil',
            growthRate:              0.40
        }
    },
    {
        scientificName: 'Trametes versicolor',
        commonName:     'Turkey Tail',
        taxonomy:       'Polyporaceae',
        sporeType:      'Basidiospore',
        safetyLevel:    'Edible',
        details: {
            dispersalMethod:         'Wind',
            germinationRequirements: 'Dead hardwood logs, wide temperature range 5–30°C',
            growthRate:              0.80
        }
    },
    {
        scientificName: 'Flammulina velutipes',
        commonName:     'Enokitake',
        taxonomy:       'Physalacriaceae',
        sporeType:      'Basidiospore',
        safetyLevel:    'Edible',
        details: {
            dispersalMethod:         'Wind',
            germinationRequirements: 'Decaying elm/willow stumps, cold climate 5–13°C, high humidity',
            growthRate:              1.00
        }
    }
];

async function seed() {
    const client = await pool.connect();
    try {
        console.log('Creating tables...');
        await client.query(CREATE_SPORES_TABLE);
        await client.query(CREATE_SPORE_DETAILS_TABLE);
        console.log('Tables ready.');

        console.log('Seeding mock data...');
        for (const spore of mockSpores) {
            // Upsert spore record
            const sporeRes = await client.query(
                `INSERT INTO spores (scientific_name, common_name, taxonomy, spore_type, safety_level)
                 VALUES ($1, $2, $3, $4, $5)
                 ON CONFLICT (scientific_name) DO UPDATE SET
                     common_name  = EXCLUDED.common_name,
                     taxonomy     = EXCLUDED.taxonomy,
                     spore_type   = EXCLUDED.spore_type,
                     safety_level = EXCLUDED.safety_level
                 RETURNING id`,
                [spore.scientificName, spore.commonName, spore.taxonomy, spore.sporeType, spore.safetyLevel]
            );

            const sporeId = sporeRes.rows[0].id;

            // Upsert spore details
            await client.query(
                `INSERT INTO spore_details (spore_id, dispersal_method, germination_requirements, growth_rate)
                 VALUES ($1, $2, $3, $4)
                 ON CONFLICT (spore_id) DO UPDATE SET
                     dispersal_method         = EXCLUDED.dispersal_method,
                     germination_requirements = EXCLUDED.germination_requirements,
                     growth_rate              = EXCLUDED.growth_rate`,
                [sporeId, spore.details.dispersalMethod, spore.details.germinationRequirements, spore.details.growthRate]
            );
        }

        console.log(`Seeded ${mockSpores.length} spore entries successfully.`);
    } catch (err) {
        console.error('Seeding failed:', err);
    } finally {
        client.release();
        await pool.end();
    }
}

seed();
