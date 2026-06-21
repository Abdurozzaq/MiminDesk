const { dbState } = require('../../config/database');

const getAllProducts = async () => {
    const IssueCategory = dbState.models.IssueCategory;
    return await IssueCategory.findAll({ order: [['name', 'ASC']] });
};

const createProduct = async (name) => {
    const IssueCategory = dbState.models.IssueCategory;
    return await IssueCategory.create({ name });
};

module.exports = {
    getAllProducts,
    createProduct
};
