const { Router } = require('express');
const repo = require('../repositories/catalogos.repo');

const router = Router();

router.get('/nacionalidades', async (_req, res) => res.json(await repo.nacionalidades()));
router.get('/profesiones', async (_req, res) => res.json(await repo.profesiones()));

module.exports = router;
