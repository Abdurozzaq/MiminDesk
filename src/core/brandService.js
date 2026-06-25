const { dbState } = require('../config/database');

const DEFAULT_BRAND = 'MiminDesk';

async function getCompanyName() {
    if (!dbState.isConnected) return DEFAULT_BRAND;
    try {
        const SystemConfig = dbState.models.SystemConfig;
        const row = await SystemConfig.findOne({ where: { key: 'company_name' } });
        return row?.value || DEFAULT_BRAND;
    } catch {
        return DEFAULT_BRAND;
    }
}

function buildPageTitle(companyName, suffix) {
    return suffix ? `${companyName} | ${suffix}` : companyName;
}

module.exports = { getCompanyName, buildPageTitle, DEFAULT_BRAND };
