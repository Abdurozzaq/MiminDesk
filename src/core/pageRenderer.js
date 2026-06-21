/**
 * Render a page view with layout and shared locals.
 */
function renderPage(res, view, options = {}) {
    const {
        layout = 'layouts/workspace',
        title = 'MiminDesk',
        ...locals
    } = options;

    res.render(`pages/${view}`, {
        ...locals,
        title,
        layout
    });
}

module.exports = { renderPage };
