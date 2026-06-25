const { getCompanyName } = require('./brandService');

module.exports = async (req, res, next) => {
    if (
        req.path.startsWith('/api/') ||
        req.path.startsWith('/js/') ||
        req.path.startsWith('/dist/') ||
        req.path.startsWith('/favicon.ico')
    ) {
        return next();
    }
    try {
        res.locals.companyName = await getCompanyName();
    } catch {
        res.locals.companyName = 'MiminDesk';
    }
    next();
};
