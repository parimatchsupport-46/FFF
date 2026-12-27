/*
 * Shared Comaplin + Startk Bet admin PIN configuration.
 *
 * Leave pin empty for first-time in-browser setup, or set a six-digit PIN:
 *   window.CRB_ADMIN_PIN_CONFIG = { pin: '123456' };
 * The old placeholder 000000 is intentionally not accepted.
 *
 * Client-side PIN is only a local lock, not secure authentication.
 */
window.CRB_ADMIN_PIN_CONFIG = {
    pin: ''
};
