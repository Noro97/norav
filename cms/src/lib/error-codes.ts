/**
 * The code a route answers with when the editor read an older version than the
 * one stored. Its own module, without state, so the server's response helpers
 * and the client both read it.
 */
export const STALE_VERSION = 'stale_version'
