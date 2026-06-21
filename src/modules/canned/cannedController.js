const { dbState, Op } = require('../../config/database');

const listTemplates = async (req, res) => {
    try {
        const CannedResponse = dbState.models.CannedResponse;
        const { page, limit = 10, search = '', sortBy = 'title', sortOrder = 'ASC' } = req.query;

        if (page) {
            const parsedPage = parseInt(page);
            const parsedLimit = parseInt(limit);
            const offset = (parsedPage - 1) * parsedLimit;

            const where = {};
            if (search) {
                where[Op.or] = [
                    { title: { [Op.iLike]: `%${search}%` } },
                    { content: { [Op.iLike]: `%${search}%` } }
                ];
            }

            const allowedSortFields = ['title', 'content'];
            const finalSortField = allowedSortFields.includes(sortBy) ? sortBy : 'title';
            const finalSortOrder = sortOrder.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

            const { count, rows } = await CannedResponse.findAndCountAll({
                where,
                order: [[finalSortField, finalSortOrder]],
                limit: parsedLimit,
                offset
            });

            return res.json({
                data: rows,
                total: count,
                page: parsedPage,
                limit: parsedLimit
            });
        }

        const templates = await CannedResponse.findAll({ order: [['title', 'ASC']] });
        res.json(templates);
    } catch (err) {
        console.error('[CANNED ERROR] Fetch failed:', err);
        res.status(500).json({ error: 'Failed to retrieve canned responses.' });
    }
};

const createTemplate = async (req, res) => {
    const { title, content } = req.body;
    if (!title || !content) {
        return res.status(400).json({ error: 'Title and content are required.' });
    }

    try {
        const CannedResponse = dbState.models.CannedResponse;
        const template = await CannedResponse.create({ title, content });
        res.json({ success: true, template });
    } catch (err) {
        console.error('[CANNED ERROR] Create failed:', err);
        res.status(500).json({ error: 'Failed to create canned response. (Title must be unique).' });
    }
};

const deleteTemplate = async (req, res) => {
    try {
        const CannedResponse = dbState.models.CannedResponse;
        const template = await CannedResponse.findByPk(req.params.id);
        if (!template) return res.status(404).json({ error: 'Template not found.' });

        await template.destroy();
        res.json({ success: true, message: 'Template deleted.' });
    } catch (err) {
        console.error('[CANNED ERROR] Delete failed:', err);
        res.status(500).json({ error: 'Failed to delete template.' });
    }
};

module.exports = {
    listTemplates,
    createTemplate,
    deleteTemplate
};
