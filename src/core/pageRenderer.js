const { buildPageTitle, DEFAULT_BRAND } = require('./brandService');

/**
 * Render a page view with layout and shared locals.
 */
function renderPage(res, view, options = {}) {
    const {
        layout = 'layouts/workspace',
        title,
        titleSuffix,
        ...locals
    } = options;

    const companyName = res.locals.companyName || DEFAULT_BRAND;
    const pageTitle = title || buildPageTitle(companyName, titleSuffix);

    res.render(`pages/${view}`, {
        ...locals,
        companyName,
        title: pageTitle,
        titleSuffix: titleSuffix || null,
        layout
    });
}

module.exports = { renderPage };
