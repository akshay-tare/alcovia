/**
 * Integration URLs — shared test configuration
 *
 * One URL map feeds browser fixtures and navigation checks so tests do not silently target different app hosts.
 */

export const clientUrl = process.env.INTEGRATION_CLIENT_URL || 'http://localhost:5273';
export const adminUrl = process.env.INTEGRATION_ADMIN_URL || 'http://localhost:5274';
export const mocksUrl = process.env.INTEGRATION_MOCKS_URL || 'http://localhost:5275';
export const apiUrl = process.env.INTEGRATION_API_URL || 'http://localhost:5300';
