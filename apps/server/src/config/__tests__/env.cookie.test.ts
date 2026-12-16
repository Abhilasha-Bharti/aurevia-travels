import { describe, it, expect } from 'vitest';
import {
  isDisallowedCookieDomain,
  validateCookieConfig,
  parseTrustProxy,
  env,
} from '../env.js';

describe('Cookie & Domain Configuration Validation', () => {
  describe('isDisallowedCookieDomain', () => {
    it('disallows onrender.com and .onrender.com', () => {
      expect(isDisallowedCookieDomain('onrender.com')).toBe(true);
      expect(isDisallowedCookieDomain('.onrender.com')).toBe(true);
      expect(isDisallowedCookieDomain('ONRENDER.COM')).toBe(true);
    });

    it('disallows other known public suffixes and platform hosting domains', () => {
      expect(isDisallowedCookieDomain('vercel.app')).toBe(true);
      expect(isDisallowedCookieDomain('.vercel.app')).toBe(true);
      expect(isDisallowedCookieDomain('netlify.app')).toBe(true);
      expect(isDisallowedCookieDomain('github.io')).toBe(true);
      expect(isDisallowedCookieDomain('herokuapp.com')).toBe(true);
      expect(isDisallowedCookieDomain('pages.dev')).toBe(true);
      expect(isDisallowedCookieDomain('azurewebsites.net')).toBe(true);
      expect(isDisallowedCookieDomain('cloudfront.net')).toBe(true);
      expect(isDisallowedCookieDomain('com')).toBe(true);
      expect(isDisallowedCookieDomain('org')).toBe(true);
    });

    it('does NOT reject legitimate domains using simplistic substring matching', () => {
      expect(isDisallowedCookieDomain('notonrender.com')).toBe(false);
      expect(isDisallowedCookieDomain('myonrender.org')).toBe(false);
      expect(isDisallowedCookieDomain('render-services.com')).toBe(false);
      expect(isDisallowedCookieDomain('aurevia.com')).toBe(false);
      expect(isDisallowedCookieDomain('.aurevia.com')).toBe(false);
      expect(isDisallowedCookieDomain('api.aurevia.com')).toBe(false);
      expect(isDisallowedCookieDomain('travel.aurevia.co')).toBe(false);
    });

    it('disallows unqualified or single-label domains like localhost', () => {
      expect(isDisallowedCookieDomain('localhost')).toBe(true);
      expect(isDisallowedCookieDomain('')).toBe(true);
      expect(isDisallowedCookieDomain('   ')).toBe(true);
    });

    it('disallows domains with protocols, ports, or paths', () => {
      expect(isDisallowedCookieDomain('https://aurevia.com')).toBe(true);
      expect(isDisallowedCookieDomain('http://localhost:5000')).toBe(true);
      expect(isDisallowedCookieDomain('aurevia.com:5000')).toBe(true);
      expect(isDisallowedCookieDomain('aurevia.com/api')).toBe(true);
    });
  });

  describe('validateCookieConfig', () => {
    it('accepts valid default configuration', () => {
      expect(() =>
        validateCookieConfig({
          sameSite: 'lax',
          secure: false,
          domain: undefined,
          gracePeriodMs: 2000,
        }),
      ).not.toThrow();
    });

    it('accepts valid production configuration with SameSite=strict', () => {
      expect(() =>
        validateCookieConfig({
          sameSite: 'strict',
          secure: true,
          domain: 'aurevia.com',
          gracePeriodMs: 2000,
        }),
      ).not.toThrow();
    });

    it('accepts SameSite=none when Secure=true', () => {
      expect(() =>
        validateCookieConfig({
          sameSite: 'none',
          secure: true,
          domain: undefined,
          gracePeriodMs: 2000,
        }),
      ).not.toThrow();
    });

    it('rejects SameSite=none when Secure=false', () => {
      expect(() =>
        validateCookieConfig({
          sameSite: 'none',
          secure: false,
          domain: undefined,
          gracePeriodMs: 2000,
        }),
      ).toThrow(/SameSite=None requires Secure=true/);
    });

    it('rejects invalid SameSite value', () => {
      expect(() =>
        validateCookieConfig({
          sameSite: 'invalid_samesite',
          secure: true,
          domain: undefined,
          gracePeriodMs: 2000,
        }),
      ).toThrow(/Invalid REFRESH_COOKIE_SAMESITE/);
    });

    it('rejects onrender.com as cookie domain', () => {
      expect(() =>
        validateCookieConfig({
          sameSite: 'lax',
          secure: true,
          domain: 'onrender.com',
          gracePeriodMs: 2000,
        }),
      ).toThrow(/Public suffixes, unqualified domains, and malformed hosts are not allowed/);
    });

    it('rejects public suffix .vercel.app as cookie domain', () => {
      expect(() =>
        validateCookieConfig({
          sameSite: 'lax',
          secure: true,
          domain: '.vercel.app',
          gracePeriodMs: 2000,
        }),
      ).toThrow(/Invalid REFRESH_COOKIE_DOMAIN/);
    });

    it('rejects negative gracePeriodMs', () => {
      expect(() =>
        validateCookieConfig({
          sameSite: 'lax',
          secure: true,
          domain: undefined,
          gracePeriodMs: -100,
        }),
      ).toThrow(/Invalid REFRESH_GRACE_PERIOD_MS/);
    });

    it('keeps cookie host-only by default (refreshCookieDomain is undefined)', () => {
      // In default test/dev env, refreshCookieDomain is host-only (undefined)
      expect(env.refreshCookieDomain).toBeUndefined();
    });
  });

  describe('parseTrustProxy', () => {
    it('defaults to 1 hop in production and 0 in development/test', () => {
      expect(parseTrustProxy(undefined, 'production')).toBe(1);
      expect(parseTrustProxy(undefined, 'development')).toBe(0);
      expect(parseTrustProxy('', 'test')).toBe(0);
    });

    it('accepts explicit non-negative integers and false', () => {
      expect(parseTrustProxy('1', 'development')).toBe(1);
      expect(parseTrustProxy('2', 'production')).toBe(2);
      expect(parseTrustProxy('0', 'production')).toBe(0);
      expect(parseTrustProxy('false', 'production')).toBe(0);
    });

    it('rejects permissive true or invalid hop counts', () => {
      expect(() => parseTrustProxy('true', 'production')).toThrow(/Invalid TRUST_PROXY/);
      expect(() => parseTrustProxy('-1', 'production')).toThrow(/Invalid TRUST_PROXY/);
      expect(() => parseTrustProxy('loopback', 'production')).toThrow(/Invalid TRUST_PROXY/);
    });
  });
});
